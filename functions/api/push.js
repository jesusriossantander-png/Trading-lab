// Dispositivos que reciben las alertas con la app cerrada. Cada usuario ve y anota sólo lo suyo.
//   GET  /api/push            -> { clave }   clave pública para suscribirse
//   GET  /api/push?desde=N    -> { hasta, avisos, estados, reloj, fallas }   lo que avisó el servidor
//   POST /api/push { alta, tz, nombre, app } -> { ok, callado } | { baja: endpoint } | { probar: endpoint }
import { json, quien, sinPre, esDe } from '../_lib/usuarios.js';
import { tablas, claves, mandar, callados } from '../_lib/avisos.js';

export async function onRequest({ request, env }) {
  if (!env.DB || !env.LAB_CLAVE || env.LAB_CLAVE.length < 12) return json({ error: 'Falta configurar el guardado en la nube en Cloudflare.' }, 503);
  const db = env.DB, url = new URL(request.url);
  try {
    const yo = await quien(request, env); if (!yo) return json({ error: 'La sesión se cerró. Volvé a entrar.' }, 401);
    await tablas(db);
    // los avisos y estados del dueño no llevan prefijo
    const mios = (c, a, b) => yo.u ? `${c} >= ${a} AND ${c} < ${b}` : `instr(${c}, '|') = 0`, lim = yo.u ? [yo.u + '|', yo.u + '}'] : [];
    if (request.method === 'GET') {
      if (!url.searchParams.has('desde')) return json({ clave: (await claves(db)).pub });
      const desde = Number(url.searchParams.get('desde')) || 0;
      const [avisos, estados, reloj, fallas] = (await db.batch([
        db.prepare('SELECT n, t, tag, title, body FROM alert_log WHERE n > ?1 AND ' + mios('tag', '?2', '?3') + ' ORDER BY n DESC LIMIT 100').bind(desde, ...lim),
        db.prepare('SELECT id, armed, seen, bar, fires, done FROM alert_state WHERE ' + mios('id', '?1', '?2')).bind(...lim),
        db.prepare("SELECT v FROM push_cfg WHERE k = 'reloj'"),
        db.prepare('SELECT g, err FROM watch WHERE err IS NOT NULL AND t > ?1').bind(Date.now() - 6e5),
      ])).map(r => r.results);
      return json({ hasta: avisos.length ? avisos[0].n : desde, avisos: avisos.map(a => ({ ...a, tag: sinPre(yo.u, a.tag) })), estados: estados.map(s => ({ ...s, id: sinPre(yo.u, s.id) })), reloj: reloj.length ? Number(reloj[0].v) : null, fallas: fallas.filter(f => esDe(yo.u, f.g)).map(f => ({ ...f, g: sinPre(yo.u, f.g) })) });
    }
    if (request.method !== 'POST') return json({ error: 'Método no permitido.' }, 405);
    let b; try { b = await request.json(); } catch { b = null; }
    if (b && b.alta) {
      const s = b.alta, k = s.keys || {};
      if (!/^https:\/\/.{1,1000}$/.test(s.endpoint || '') || !/^[\w-]{80,100}$/.test(k.p256dh || '') || !/^[\w-]{16,40}$/.test(k.auth || '')) return json({ error: 'El pedido no es válido.' }, 400);
      let tz = String(b.tz || ''); try { new Intl.DateTimeFormat('es-AR', { timeZone: tz }); } catch { tz = 'America/Argentina/Buenos_Aires'; }
      await db.prepare('INSERT INTO push_subs (endpoint, p256dh, auth, tz, nombre, t, u, app) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8) ON CONFLICT (endpoint) DO UPDATE SET p256dh = ?2, auth = ?3, tz = ?4, nombre = ?5, t = ?6, u = ?7, app = CASE WHEN ?8 = 0 AND u = ?7 THEN app ELSE ?8 END')
        .bind(s.endpoint, k.p256dh, k.auth, tz, String(b.nombre || '').slice(0, 40), Date.now(), yo.u, [1, 2].includes(b.app) ? b.app : 0).run();   // abrir en una pestaña no borra que ahí está la app
      const suyos = (await db.prepare('SELECT endpoint, nombre, app FROM push_subs WHERE u = ?1').bind(yo.u).all()).results;
      return json({ ok: true, callado: callados(suyos).some(x => x.endpoint === s.endpoint) });
    }
    if (b && typeof b.baja === 'string') { await db.prepare('DELETE FROM push_subs WHERE endpoint = ?1 AND u = ?2').bind(b.baja, yo.u).run(); return json({ ok: true }); }
    if (b && typeof b.probar === 'string') {
      const s = await db.prepare('SELECT * FROM push_subs WHERE endpoint = ?1 AND u = ?2').bind(b.probar, yo.u).first();
      if (!s) return json({ error: 'Este dispositivo no está anotado. Activá las notificaciones de nuevo.' }, 404);
      const [r] = await mandar(db, [s], [{ title: '🔔 Prueba de alerta', body: 'Así te van a llegar los avisos, aunque la app esté cerrada.', tag: 'prueba:' + Date.now(), t: Date.now() }], url.origin);
      return json({ ok: r.estado >= 200 && r.estado < 300, estado: r.estado });
    }
    return json({ error: 'El pedido no es válido.' }, 400);
  } catch (e) { console.error(e); return json({ error: 'La base de datos no respondió.' }, 500); }
}
