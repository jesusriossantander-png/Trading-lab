// Revisa las alertas y manda las notificaciones. Lo llama cada minuto el Worker de reloj/worker.js.
//   GET /api/vigilar       -> { n }  cuántos grupos (par + temporalidad) hay que revisar
//   GET /api/vigilar?g=I   -> revisa un grupo. Uno por pedido, por el límite de CPU del plan gratuito.
// No pide clave porque no devuelve datos ni hace nada que el reloj no fuera a hacer igual: cada grupo se revisa como mucho una vez cada 40 segundos.
import { json, pre, sinPre, tablasUsuarios } from '../_lib/usuarios.js';
import { crearMotor } from '../_lib/motor.js';
import { tablas, repartirAvisos } from '../_lib/avisos.js';

// api-gcp es una de las direcciones oficiales de Binance; las demás rechazan los pedidos que salen de Cloudflare
// (si algún día deja de andar, se cambia con la variable BINANCE_API en Cloudflare)
const API = 'https://api-gcp.binance.com', CADA = 40e3, MAX_GRUPOS = 45;

// las temporalidades que Binance no da (2m, 10m, 45m, 3h, 3M o una personalizada) se arman con velas más chicas, igual que en la app
const DADAS = ['1m', '3m', '5m', '15m', '30m', '1h', '2h', '4h', '6h', '8h', '12h', '1d', '1w', '1M'];
export async function velas(sym, tf, limit, api = API) {
  const base = M.baseDe(tf, DADAS); if (!base) throw new Error('Temporalidad no soportada');
  if (base === tf) return pedir(sym, tf, limit, api);
  let falta = Math.min(5000, (limit + 1) * Math.ceil(M.TFMS[tf] / M.TFMS[base])), fin = 0, B = []; const pedidas = falta;
  while (falta > 0) { const n = Math.min(1000, falta), L = await pedir(sym, base, n, api, fin); B = L.concat(B); falta -= n; if (L.length < n) break; fin = L[0].t - 1; }
  const G = M.agrupar(B, tf); if (G.length > 1 && B.length >= pedidas && B[0].t > G[0].t) G.shift();   // la primera quedó cortada
  return G.slice(-limit);
}
async function pedir(sym, tf, limit, api, fin = 0) {
  const r = await fetch(`${api}/api/v3/klines?symbol=${encodeURIComponent(sym)}&interval=${tf}&limit=${limit}${fin ? '&endTime=' + fin : ''}`, { headers: { 'user-agent': 'price-alerts/1.0', accept: 'application/json' }, signal: AbortSignal.timeout(10e3) });
  if (!r.ok) throw new Error('Binance respondió ' + r.status);
  return (await r.json()).map(k => ({ t: k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5], b: +k[9] }));
}

const M = crearMotor();
const clave = (a) => a.sym + '|' + a.tf;
// la app la disparó hace poco en otro dispositivo: falta avisarle a los que la tienen cerrada
const recien = (a, now) => !a.active && a.status === 'disparada' && a.last && a.last.t > now - 6e5;
export const grupos = (alertas, now) => [...new Set(alertas.filter(a => a && a.src && M.TFMS[a.tf] && M.enServidor(a) && (a.active ? !(a.exp && a.exp < now) : recien(a, now))).map(clave))].sort().slice(0, MAX_GRUPOS);

// Los grupos de todos, [{ u, g }]: uno de cada usuario por vuelta, para que nadie deje afuera a los demás si se llega al máximo.
export function repartir(porUsuario, now) {
  const colas = [...porUsuario].map(([u, alertas]) => grupos(alertas, now).map(g => ({ u, g }))), out = [];
  for (let i = 0; out.length < MAX_GRUPOS && colas.some(c => i < c.length); i++) for (const c of colas) if (c[i] && out.length < MAX_GRUPOS) out.push(c[i]);
  return out;
}

// Decide qué avisar. estados: id -> fila de alert_state. Devuelve los avisos y los estados que cambiaron.
export async function revisar({ alertas, estados, dibujos, tz, g, now, ok, traer = velas }) {
  const [sym, tf] = g.split('|'), tfms = M.TFMS[tf], avisos = [], cambios = new Map();
  const est = (a) => {
    let s = cambios.get(a.id) || estados.get(a.id);
    // primera vez que se ve esta vuelta de la alerta: no revisar el pasado
    if (!s || s.armed !== M.armada(a)) { s = { id: a.id, armed: M.armada(a), seen: Math.max(M.armada(a), now - 12e4), bar: null, fire: null, fires: 0, done: 0 }; cambios.set(a.id, s); }
    return s;
  };
  const marcar = (a, x) => { const s = { ...est(a), ...x }; cambios.set(a.id, s); return s; };
  const lista = alertas.filter(a => clave(a) === g && M.enServidor(a));
  for (const a of lista) if (recien(a, now) && !est(a).done) {
    marcar(a, { done: 1, fire: now, fires: est(a).fires + 1 });
    avisos.push({ tag: M.etiqueta(a, 0, now), title: a.last.title, body: a.last.body, t: a.last.t });
  }
  const act = lista.filter(a => a.active && !(a.exp && a.exp < now) && !est(a).done);
  if (!act.length) return { avisos, cambios };

  const cierre = M.abreVela(now, tf), cierra = (b) => M.cierraVela(b.t, tf);
  const nivel = (a) => a.src === 'price' && (M.isCh(a.op) || M.isMov(a.op) || a.rtype !== 'series');
  // con el cierre de vela sólo hay trabajo cuando cerró una nueva
  const toca = act.filter(a => a.trig !== 'close' || est(a).seen < cierre);
  if (!toca.length) return { avisos, cambios };
  const atras = Math.min(40, Math.ceil((now - Math.min(...toca.map(a => est(a).seen))) / tfms) + 1);
  const largo = toca.every(nivel) ? Math.max(3, atras + 2, ...toca.map(a => M.isMov(a.op) ? atras + (a.bars || 1) + 2 : 0)) : 700;
  const toques = toca.filter(a => nivel(a) && a.trig !== 'close');
  const desde = Math.max(ok || 0, now - 3600e3);
  const [B, m1] = await Promise.all([traer(sym, tf, Math.min(1000, largo)),
    toques.length && tf !== '1m' ? traer(sym, '1m', Math.min(60, Math.ceil((now - desde) / 6e4) + 2)) : null]);
  if (B.length < 3) throw new Error('Binance no devolvió velas');
  M.configurar({ dibujos, tz, decimales: M.priceFormat(B[B.length - 1].c).precision });   // de acá en adelante no hay esperas: otro pedido no puede cambiarlo en el medio
  const ctx = M.ctxFor(B), n = ctx.B.length;

  const disparar = (a, bar, r) => {
    const nota = r.note || '', s = est(a);
    marcar(a, { bar: bar.t, fire: now, fires: s.fires + 1, done: a.trig === 'once' ? 1 : 0 });
    avisos.push({ tag: M.etiqueta(a, bar.t, now), title: `🔔 ${a.name || M.summary(a)}`, body: `${a.sym} ${M.tfLbl(a.tf)} · ${M.fill(a, a.msg || M.defMsg(a), bar, r.v)}${nota}`, t: now });
  };
  const puede = (a, bar) => { const s = est(a); return !s.done && (a.trig === 'once' || (a.trig === 'minute' ? now - (s.fire || 0) >= 5e4 : s.bar !== bar.t)); };

  for (const a of toca) {
    // velas que cerraron desde la última revisión
    let visto = est(a).seen;
    for (let i = Math.max(1, n - 41); i < n; i++) {
      const ct = cierra(ctx.B[i]); if (ct <= est(a).seen || ct > now) continue;
      visto = Math.max(visto, ct);
      if (!puede(a, ctx.B[i])) continue;
      const r = M.evalAt(a, ctx, i); if (r) disparar(a, ctx.B[i], r === true ? {} : r);
    }
    if (visto !== est(a).seen) marcar(a, { seen: visto });
    if (a.trig === 'close') continue;
    // la vela en curso
    const viva = ctx.B[n - 1];
    if (cierra(viva) > now && puede(a, viva)) { const r = M.evalAt(a, ctx, n - 1); if (r) disparar(a, viva, r === true ? {} : r); }
    // si el precio tocó el nivel y volvió entre una revisión y otra: máximo y mínimo de cada minuto
    if (!nivel(a)) continue;
    for (const m of m1 || B.slice(-60)) {
      if (m.t + 6e4 <= desde || m.t < est(a).armed) continue;
      let i = n - 1; while (i > 0 && ctx.B[i].t > m.t) i--;
      if (i < 1 || m.t >= cierra(ctx.B[i])) continue;
      const c0 = ctx.d.c[i];
      for (const p of [m.h, m.l]) {
        if (!puede(a, ctx.B[i])) break;
        ctx.d.c[i] = p; const r = M.evalAt(a, ctx, i); ctx.d.c[i] = c0;
        if (r) disparar(a, { ...ctx.B[i], c: p }, r === true ? {} : r);
      }
    }
  }
  return { avisos, cambios };
}

export async function onRequest({ request, env }) {
  if (request.method !== 'GET') return json({ error: 'Método no permitido.' }, 405);
  if (!env.DB) return json({ error: 'Falta la base de datos.' }, 503);
  const db = env.DB, url = new URL(request.url), now = Date.now();
  try {
    await tablas(db);
    await tablasUsuarios(db);
    const us = ['', ...(await db.prepare("SELECT id FROM usuarios WHERE id <> '' ORDER BY t, id").all()).results.map(x => x.id)];
    const docs = (await db.prepare('SELECT k, v FROM docs WHERE k IN (SELECT value FROM json_each(?1))').bind(JSON.stringify(us.map(u => pre(u) + 'lab:alertList'))).all().catch(() => ({ results: [] }))).results;
    const subs = (await db.prepare('SELECT * FROM push_subs').all()).results;
    const de = (u) => { const d = docs.find(x => x.k === pre(u) + 'lab:alertList'); try { return (JSON.parse((d && d.v) || '[]') || []).filter(Boolean); } catch { return []; } };
    const listas = new Map(us.map(u => [u, de(u)])), ids = [...listas].flatMap(([u, l]) => l.map(a => pre(u) + a.id));
    const gs = repartir([...listas].filter(([u]) => subs.some(s => s.u === u)), now);
    if (!url.searchParams.has('g')) {
      await db.batch([
        db.prepare("INSERT INTO push_cfg (k, v) VALUES ('reloj', ?1) ON CONFLICT (k) DO UPDATE SET v = ?1").bind(String(now)),
        ...(ids.length && Math.floor(now / 6e4) % 60 === 0 ? [
          db.prepare('DELETE FROM alert_log WHERE t < ?1').bind(now - 30 * 864e5),
          db.prepare('DELETE FROM watch WHERE t < ?1').bind(now - 864e5),
          db.prepare('DELETE FROM alert_state WHERE id NOT IN (SELECT value FROM json_each(?1))').bind(JSON.stringify(ids)),
        ] : []),
      ]);
      return json({ n: gs.length });
    }
    const cual = gs[Number(url.searchParams.get('g'))]; if (!cual) return json({ ok: false });
    const { u, g } = cual, gu = pre(u) + g, suyos = subs.filter(s => s.u === u);
    // reservar el grupo: si dos pedidos llegan juntos, sólo uno sigue
    const [antes, tomo] = await db.batch([
      db.prepare('SELECT ok FROM watch WHERE g = ?1').bind(gu),
      db.prepare('INSERT INTO watch (g, t) VALUES (?1, ?2) ON CONFLICT (g) DO UPDATE SET t = ?2 WHERE watch.t <= ?3').bind(gu, now, now - CADA),
    ]);
    if (!tomo.meta.changes) return json({ ok: false });
    const ok = antes.results.length ? antes.results[0].ok : 0;
    const mias = listas.get(u).filter(a => clave(a) === g);
    const st = (await db.prepare('SELECT * FROM alert_state WHERE id IN (SELECT value FROM json_each(?1))').bind(JSON.stringify(mias.map(a => pre(u) + a.id))).all()).results.map(s => ({ ...s, id: sinPre(u, s.id) }));
    let lineas = [];
    if (mias.some(a => a.rtype === 'draw')) { const d = await db.prepare('SELECT v FROM docs WHERE k = ?1').bind(pre(u) + 'lab:draw:' + g.split('|')[0]).first(); try { lineas = JSON.parse((d && d.v) || '[]'); } catch {} }
    let r;
    try { r = await revisar({ alertas: mias, estados: new Map(st.map(s => [s.id, s])), dibujos: () => lineas, tz: suyos[0].tz || undefined, g, now, ok, traer: (s, tf, n) => velas(s, tf, n, env.BINANCE_API || API) }); }
    catch (e) { await db.prepare('UPDATE watch SET err = ?2 WHERE g = ?1').bind(gu, String(e.message || e).slice(0, 200)).run(); return json({ ok: false }); }
    // primero se anota y después se manda: si algo falla en el medio, no se repite el aviso
    const res = await db.batch([
      ...r.avisos.map(a => db.prepare('INSERT OR IGNORE INTO alert_log (t, tag, title, body) VALUES (?1, ?2, ?3, ?4)').bind(a.t, pre(u) + a.tag, a.title, a.body)),
      ...[...r.cambios.values()].map(s => db.prepare('INSERT OR REPLACE INTO alert_state (id, armed, seen, bar, fire, fires, done) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)').bind(pre(u) + s.id, s.armed, s.seen, s.bar, s.fire, s.fires, s.done)),
      db.prepare('UPDATE watch SET ok = ?2, err = NULL WHERE g = ?1').bind(gu, now),
    ]);
    await repartirAvisos(db, suyos, r.avisos.filter((_, i) => res[i].meta.changes > 0), url.origin);
    return json({ ok: true });
  } catch (e) { console.error(e); return json({ error: 'No se pudo revisar.' }, 500); }
}
