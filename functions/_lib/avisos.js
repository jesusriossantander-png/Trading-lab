// Tablas y envío compartidos por /api/push y /api/vigilar.
import { crearClaves, enviar } from './webpush.js';

let listas = null;
export const tablas = (db) => listas || (listas = db.batch([
  'CREATE TABLE IF NOT EXISTS push_subs (endpoint TEXT PRIMARY KEY, p256dh TEXT NOT NULL, auth TEXT NOT NULL, tz TEXT, nombre TEXT, t INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS push_cfg (k TEXT PRIMARY KEY, v TEXT NOT NULL)',
  // armed: la vuelta de la alerta; seen: hasta qué cierre de vela se revisó; bar / fire: último aviso; done: ya avisó (una sola vez)
  'CREATE TABLE IF NOT EXISTS alert_state (id TEXT PRIMARY KEY, armed INTEGER NOT NULL, seen INTEGER NOT NULL, bar INTEGER, fire INTEGER, fires INTEGER NOT NULL DEFAULT 0, done INTEGER NOT NULL DEFAULT 0)',
  'CREATE TABLE IF NOT EXISTS alert_log (n INTEGER PRIMARY KEY AUTOINCREMENT, t INTEGER NOT NULL, tag TEXT NOT NULL UNIQUE, title TEXT NOT NULL, body TEXT NOT NULL)',
  // t: último intento; ok: última revisión que salió bien
  'CREATE TABLE IF NOT EXISTS watch (g TEXT PRIMARY KEY, t INTEGER NOT NULL, ok INTEGER NOT NULL DEFAULT 0, err TEXT)',
].map(q => db.prepare(q))).then(async () => {
  // u: de qué usuario es el dispositivo ('' = el dueño, como los que ya estaban anotados)
  // app: 0 = navegador; 1 = app instalada; 2 = navegador donde se pidió recibirlas igual
  for (const [c, tipo] of [['u', "TEXT NOT NULL DEFAULT ''"], ['app', 'INTEGER NOT NULL DEFAULT 0']]) {
    const hay = () => db.prepare(`SELECT 1 FROM pragma_table_info('push_subs') WHERE name = '${c}'`).first();
    if (!await hay()) try { await db.prepare(`ALTER TABLE push_subs ADD COLUMN ${c} ${tipo}`).run(); } catch (e) { if (!await hay()) throw e; }
  }
}).catch((e) => { listas = null; throw e; }));

export async function claves(db) {
  const leer = () => db.prepare("SELECT v FROM push_cfg WHERE k = 'vapid'").first();
  let r = await leer();
  if (!r) { await db.prepare("INSERT OR IGNORE INTO push_cfg (k, v) VALUES ('vapid', ?1)").bind(JSON.stringify(await crearClaves())).run(); r = await leer(); }
  return JSON.parse(r.v);
}
// Un celular con la app instalada y además otro navegador anotado recibiría todo dos veces: se callan los navegadores de Android.
// No hay forma de saber si son el mismo teléfono, por eso en el navegador se puede pedir recibirlas igual.
export const callados = (subs) => subs.some(s => s.nombre === 'Android' && s.app === 1) ? subs.filter(s => s.nombre === 'Android' && !s.app) : [];
// A todos los dispositivos de un usuario. Si no se pudo entregar a ninguna app instalada, avisan los callados.
export async function repartirAvisos(db, subs, avisos, contacto) {
  const c = callados(subs), r = await mandar(db, subs.filter(s => !c.includes(s)), avisos, contacto);
  const llego = (s) => r.some(x => x.endpoint === s.endpoint && x.estado >= 200 && x.estado < 300);
  return c.length && !subs.some(s => s.nombre === 'Android' && s.app === 1 && llego(s)) ? [...r, ...await mandar(db, c, avisos, contacto)] : r;
}
export async function mandar(db, subs, avisos, contacto) {
  if (!subs.length || !avisos.length) return [];
  const k = await claves(db);
  const estados = await Promise.all(subs.flatMap(s => avisos.map(async (a) => ({ endpoint: s.endpoint, estado: await enviar(s, a, k, contacto) }))));
  // el dispositivo desinstaló la app o sacó el permiso
  const idos = [...new Set(estados.filter(x => x.estado === 404 || x.estado === 410).map(x => x.endpoint))];
  if (idos.length) await db.batch(idos.map(e => db.prepare('DELETE FROM push_subs WHERE endpoint = ?1').bind(e)));
  return estados;
}
