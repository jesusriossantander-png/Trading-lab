// Lista de seguimiento para el widget de Android (carpeta android/).
//   POST /api/widget { crear: true }   con la sesión de la app -> { token }
//   GET  /api/widget                   con ese token           -> { simbolos: [...] | null }   null = nunca cambió la lista de fábrica
// El token empieza con w_ y sólo sirve para esto: el celular no guarda la sesión ni la clave.
import { json, quien, portador, huella, azar, tablasUsuarios, pre } from '../_lib/usuarios.js';
import { setup } from './sync.js';

const POR_USUARIO = 10;

export async function onRequest({ request, env }) {
  if (!env.DB || !env.LAB_CLAVE || env.LAB_CLAVE.length < 12) return json({ error: 'Falta configurar el guardado en la nube en Cloudflare.' }, 503);
  const db = env.DB;
  try {
    await tablasUsuarios(db);
    if (request.method === 'GET') {
      const t = portador(request) || '';
      const w = t.startsWith('w_') ? await db.prepare("SELECT w.u FROM widgets w LEFT JOIN usuarios x ON x.id = w.u WHERE w.h = ?1 AND (w.u = '' OR x.clave IS NOT NULL)").bind(await huella(t)).first() : null;
      if (!w) return json({ error: 'El widget ya no está conectado.' }, 401);
      await setup(db);
      const d = await db.prepare('SELECT v FROM docs WHERE k = ?1').bind(pre(w.u) + 'lab:favs').first();
      let l = null; try { l = JSON.parse(d.v); } catch {}
      return json({ simbolos: Array.isArray(l) ? l.filter(s => typeof s === 'string').slice(0, 200) : null });
    }
    if (request.method !== 'POST') return json({ error: 'Método no permitido.' }, 405);
    const yo = await quien(request, env);
    if (!yo) return json({ error: 'La sesión se cerró. Volvé a entrar.' }, 401);
    const token = 'w_' + azar();
    await db.batch([
      db.prepare('INSERT INTO widgets (h, u, t) VALUES (?1, ?2, ?3)').bind(await huella(token), yo.u, Date.now()),
      db.prepare('DELETE FROM widgets WHERE u = ?1 AND h NOT IN (SELECT h FROM widgets WHERE u = ?1 ORDER BY t DESC, rowid DESC LIMIT ?2)').bind(yo.u, POR_USUARIO),
    ]);
    return json({ token });
  } catch (e) { console.error(e); return json({ error: 'La base de datos no respondió.' }, 500); }
}
