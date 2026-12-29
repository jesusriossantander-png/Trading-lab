// Usuarios: entrar, crear la cuenta con una invitación y administrar quién tiene acceso.
//   GET  /api/cuenta -> { usuario, nombre, admin, personas?, invitaciones? }   (las dos últimas, sólo para el dueño)
//   POST /api/cuenta sin sesión:  { entrar: { usuario, clave } } | { ver: codigo } | { crear: { codigo, usuario, clave } }
//                    con sesión:  { salir } | { cambiar: { actual, nueva } }
//                    dueño:       { propio: { usuario, clave } } | { invitar: nombre } | { renovar: id } | { anular: id } | { quitar: id } | { borrar: id }
// La contraseña nunca llega: el navegador manda una derivada con PBKDF2 (43 caracteres) y acá se guarda sólo su huella.
import { json, quien, esDueno, portador, huella, azar, tablasUsuarios } from '../_lib/usuarios.js';
import { tablas } from '../_lib/avisos.js';
import { setup } from './sync.js';

const VENCE = 7 * 864e5, RATO = 15 * 6e4, POR_USUARIO = 20, POR_IP = 30, MAX_PERSONAS = 30;
const okClave = (c) => typeof c === 'string' && /^[\w-]{43}$/.test(c);
const normal = (s) => String(s || '').trim().normalize('NFC').toLowerCase();
const okUsuario = (s) => /^[\p{L}\d._-]{3,20}$/u.test(s);
const mal = (error, status = 400) => json({ error }, status);
const guardada = (u, clave) => huella('clave:' + u + ':' + clave);

async function sesion(db, u) {
  const token = 's_' + azar();
  await db.prepare('INSERT INTO sesiones (h, u, t) VALUES (?1, ?2, ?3)').bind(await huella(token), u, Date.now()).run();
  return token;
}
// cuenta los intentos fallidos por usuario y por conexión
async function frenado(db, ks, now) {
  const r = await db.batch(ks.map(([k]) => db.prepare('SELECT COUNT(*) AS n FROM intentos WHERE k = ?1 AND t > ?2').bind(k, now - RATO)));
  return r.some((x, i) => x.results[0].n >= ks[i][1]);
}
const fallo = (db, ks, now) => db.batch([db.prepare('DELETE FROM intentos WHERE t < ?1').bind(now - RATO), ...ks.map(([k]) => db.prepare('INSERT INTO intentos (k, t) VALUES (?1, ?2)').bind(k, now))]);

export async function onRequest({ request, env }) {
  if (!env.DB || !env.LAB_CLAVE || env.LAB_CLAVE.length < 12) return mal('Falta configurar el guardado en la nube en Cloudflare.', 503);
  const db = env.DB, now = Date.now(), ip = 'ip:' + (request.headers.get('cf-connecting-ip') || '');
  try {
    await tablasUsuarios(db);
    if (request.method === 'GET') {
      const yo = await quien(request, env); if (!yo) return mal('La sesión se cerró. Volvé a entrar.', 401);
      const fila = await db.prepare('SELECT usuario, nombre FROM usuarios WHERE id = ?1').bind(yo.u).first();
      const r = { usuario: fila ? fila.usuario : null, nombre: fila ? fila.nombre : 'Administrador', admin: yo.admin };
      if (yo.admin) {
        const [p, i] = await db.batch([
          db.prepare("SELECT id, usuario, nombre, clave IS NOT NULL AS activo FROM usuarios WHERE id <> '' ORDER BY t"),
          db.prepare('SELECT id, u, nombre, vence FROM invitaciones WHERE vence > ?1 ORDER BY vence').bind(now),
        ]);
        r.personas = p.results; r.invitaciones = i.results;
      }
      return json(r);
    }
    if (request.method !== 'POST') return mal('Método no permitido.', 405);
    let b; try { b = await request.json(); } catch { b = null; }
    if (!b || typeof b !== 'object') return mal('El pedido no es válido.');

    if (b.entrar) {
      const usuario = normal(b.entrar.usuario), clave = b.entrar.clave, ks = [['us:' + usuario.slice(0, 40), POR_USUARIO], [ip, POR_IP]];
      if (!okClave(clave)) return mal('El pedido no es válido.');
      if (await frenado(db, ks, now)) return mal('Hubo demasiados intentos. Probá de nuevo en 15 minutos.', 429);
      const x = await db.prepare('SELECT id, usuario, nombre, clave FROM usuarios WHERE usuario = ?1').bind(usuario).first();
      if (!x || !x.clave || x.clave !== await guardada(x.id, clave)) { await fallo(db, ks, now); return mal('El usuario o la contraseña no son correctos.', 401); }
      return json({ token: await sesion(db, x.id), usuario: x.usuario, nombre: x.nombre, admin: x.id === '' });
    }
    if (b.ver || b.crear) {
      const codigo = String(b.ver || b.crear.codigo || ''), h = await huella(codigo), ks = [[ip, POR_IP]];
      if (await frenado(db, ks, now)) return mal('Hubo demasiados intentos. Probá de nuevo en 15 minutos.', 429);
      const inv = await db.prepare('SELECT i.u, i.nombre, x.usuario FROM invitaciones i LEFT JOIN usuarios x ON x.id = i.u WHERE i.h = ?1 AND i.vence > ?2').bind(h, now).first();
      if (!inv) { await fallo(db, ks, now); return mal('Esta invitación ya se usó o venció. Pedí una nueva.', 404); }
      if (b.ver) return json({ nombre: inv.nombre, usuario: inv.usuario });
      const clave = b.crear.clave; if (!okClave(clave)) return mal('El pedido no es válido.');
      const vale = 'EXISTS (SELECT 1 FROM invitaciones WHERE h = ?1 AND vence > ?2)', usar = db.prepare('DELETE FROM invitaciones WHERE h = ?1').bind(h);
      let u = inv.u, usuario = inv.usuario, r;
      if (u) {
        r = await db.batch([
          db.prepare(`UPDATE usuarios SET clave = ?3 WHERE id = ?4 AND ${vale}`).bind(h, now, await guardada(u, clave), u),
          db.prepare(`DELETE FROM sesiones WHERE u = ?3 AND ${vale}`).bind(h, now, u), usar]);
      } else {
        usuario = normal(b.crear.usuario); if (!okUsuario(usuario)) return mal('El usuario tiene que tener entre 3 y 20 letras o números, sin espacios.');
        if (await db.prepare('SELECT 1 FROM usuarios WHERE usuario = ?1').bind(usuario).first()) return mal('Ese usuario ya existe. Elegí otro.', 409);
        u = 'u' + [...crypto.getRandomValues(new Uint8Array(8))].map(x => x.toString(16).padStart(2, '0')).join('');
        r = await db.batch([db.prepare(`INSERT INTO usuarios (id, usuario, nombre, clave, t) SELECT ?3, ?4, ?5, ?6, ?2 WHERE ${vale}`).bind(h, now, u, usuario, inv.nombre, await guardada(u, clave)), usar]);
      }
      if (!r[0].meta.changes) return mal('Esta invitación ya se usó o venció. Pedí una nueva.', 404);
      return json({ token: await sesion(db, u), usuario, nombre: inv.nombre, admin: false });
    }

    const yo = await quien(request, env); if (!yo) return mal('La sesión se cerró. Volvé a entrar.', 401);
    if (b.salir) { await db.prepare('DELETE FROM sesiones WHERE h = ?1').bind(await huella(portador(request))).run(); return json({ ok: true }); }
    if (b.cambiar) {
      const { actual, nueva } = b.cambiar, ks = [['cambio:' + yo.u, POR_USUARIO]]; if (!okClave(actual) || !okClave(nueva)) return mal('El pedido no es válido.');
      if (await frenado(db, ks, now)) return mal('Hubo demasiados intentos. Probá de nuevo en 15 minutos.', 429);
      const r = await db.prepare('UPDATE usuarios SET clave = ?1 WHERE id = ?2 AND clave = ?3').bind(await guardada(yo.u, nueva), yo.u, await guardada(yo.u, actual)).run();
      if (!r.meta.changes) { await fallo(db, ks, now); return mal('La contraseña actual no es correcta.', 403); }
      await db.prepare('DELETE FROM sesiones WHERE u = ?1 AND h <> ?2').bind(yo.u, await huella(portador(request))).run();
      return json({ ok: true });
    }
    if (!yo.admin) return mal('Sólo el administrador puede hacer eso.', 403);
    if (b.propio) {
      const usuario = normal(b.propio.usuario); if (!okUsuario(usuario)) return mal('El usuario tiene que tener entre 3 y 20 letras o números, sin espacios.');
      if (!okClave(b.propio.clave)) return mal('El pedido no es válido.');
      if (await db.prepare("SELECT 1 FROM usuarios WHERE usuario = ?1 AND id <> ''").bind(usuario).first()) return mal('Ese usuario ya existe. Elegí otro.', 409);
      await db.prepare("INSERT INTO usuarios (id, usuario, nombre, clave, t) VALUES ('', ?1, ?2, ?3, ?4) ON CONFLICT (id) DO UPDATE SET usuario = ?1, nombre = ?2, clave = ?3").bind(usuario, String(b.propio.usuario).trim(), await guardada('', b.propio.clave), now).run();
      await db.prepare("DELETE FROM sesiones WHERE u = '' AND h <> ?1").bind(await huella(portador(request))).run();
      // si estaba con la LAB_CLAVE, sigue con una sesión propia: así cambiar la clave no lo desconecta
      return json({ ok: true, ...(await esDueno(portador(request), env.LAB_CLAVE) ? { token: await sesion(db, '') } : {}) });
    }
    const nuevoCodigo = async (u, nombre) => {
      const codigo = azar(24);
      await db.batch([
        db.prepare('DELETE FROM invitaciones WHERE vence < ?1 OR (u IS NOT NULL AND u = ?2)').bind(now, u),
        db.prepare('INSERT INTO invitaciones (h, id, u, nombre, vence) VALUES (?1, ?2, ?3, ?4, ?5)').bind(await huella(codigo), azar(9), u, nombre, now + VENCE)]);
      return json({ codigo, vence: now + VENCE });
    };
    if (typeof b.invitar === 'string') {
      const nombre = b.invitar.trim().slice(0, 30); if (!nombre) return mal('Falta el nombre.');
      const n = await db.prepare('SELECT (SELECT COUNT(*) FROM usuarios) + (SELECT COUNT(*) FROM invitaciones WHERE u IS NULL AND vence > ?1) AS n').bind(now).first();
      if (n.n >= MAX_PERSONAS) return mal('Llegaste al máximo de personas.', 409);
      return nuevoCodigo(null, nombre);
    }
    if (typeof b.anular === 'string') { await db.prepare('DELETE FROM invitaciones WHERE id = ?1').bind(b.anular).run(); return json({ ok: true }); }
    const id = b.renovar || b.quitar || b.borrar;
    const x = typeof id === 'string' && /^u[0-9a-f]{16}$/.test(id) ? await db.prepare('SELECT id, nombre, clave FROM usuarios WHERE id = ?1').bind(id).first() : null;
    if (!x) return mal('Esa persona ya no está.', 404);
    if (b.renovar) return nuevoCodigo(x.id, x.nombre);
    await tablas(db);
    if (b.quitar) {
      // sin acceso en ningún dispositivo y sin avisos; sus datos quedan por si vuelve
      await db.batch([
        db.prepare('UPDATE usuarios SET clave = NULL WHERE id = ?1').bind(id), db.prepare('DELETE FROM sesiones WHERE u = ?1').bind(id), db.prepare('DELETE FROM widgets WHERE u = ?1').bind(id),
        db.prepare('DELETE FROM invitaciones WHERE u = ?1').bind(id), db.prepare('DELETE FROM push_subs WHERE u = ?1').bind(id)]);
      return json({ ok: true });
    }
    if (x.clave) return mal('Primero quitale el acceso.', 409);
    await setup(db);
    await db.batch([
      ...[['docs', 'k'], ['hist', 'k'], ['alert_state', 'id'], ['alert_log', 'tag'], ['watch', 'g']].map(([t, c]) => db.prepare(`DELETE FROM ${t} WHERE ${c} >= ?1 AND ${c} < ?2`).bind(id + '|', id + '}')),
      db.prepare('DELETE FROM invitaciones WHERE u = ?1').bind(id), db.prepare('DELETE FROM push_subs WHERE u = ?1').bind(id), db.prepare('DELETE FROM usuarios WHERE id = ?1').bind(id)]);
    return json({ ok: true });
  } catch (e) { console.error(e); return mal('La base de datos no respondió.', 500); }
}
