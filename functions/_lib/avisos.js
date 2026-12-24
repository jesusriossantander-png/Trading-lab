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
  const hay = () => db.prepare("SELECT 1 FROM pragma_table_info('push_subs') WHERE name = 'u'").first();
  if (!await hay()) try { await db.prepare("ALTER TABLE push_subs ADD COLUMN u TEXT NOT NULL DEFAULT ''").run(); } catch (e) { if (!await hay()) throw e; }
}).catch((e) => { listas = null; throw e; }));

export async function claves(db) {
  const leer = () => db.prepare("SELECT v FROM push_cfg WHERE k = 'vapid'").first();
  let r = await leer();
  if (!r) { await db.prepare("INSERT OR IGNORE INTO push_cfg (k, v) VALUES ('vapid', ?1)").bind(JSON.stringify(await crearClaves())).run(); r = await leer(); }
  return JSON.parse(r.v);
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
