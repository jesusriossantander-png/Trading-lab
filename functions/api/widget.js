// Lista de seguimiento para el widget de Android (carpeta android/).
//   POST /api/widget { crear: true }   con la sesión de la app -> { token }
//   GET  /api/widget                   con ese token           -> { listas: [{ id, nombre, simbolos }], simbolos }
//   simbolos es la lista principal, para la primera versión del widget. null = nunca se cambió la de fábrica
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
      const leer = async (k) => { const d = await db.prepare('SELECT v FROM docs WHERE k = ?1').bind(pre(w.u) + k).first(); try { const v = JSON.parse(d.v); return Array.isArray(v) ? v : null; } catch { return null; } };
      const limpia = (l) => l.filter(s => typeof s === 'string').slice(0, 200);
      const favs = await leer('lab:favs'), otras = ((await leer('lab:listas')) || []).filter(x => x && typeof x.id === 'string'), nombre = (x) => String((x && x.n) || 'Lista de seguimiento').slice(0, 60);
      const simbolos = favs && limpia(favs);
      return json({ simbolos, listas: [{ id: 'favs', nombre: nombre(otras.find(x => x.id === 'favs')), simbolos }, ...otras.filter(x => x.id !== 'favs' && Array.isArray(x.s)).slice(0, 50).map(x => ({ id: x.id, nombre: nombre(x), simbolos: limpia(x.s) }))] });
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
