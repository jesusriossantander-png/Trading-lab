// Usuarios de Trading Lab: quién hace cada pedido y qué datos son suyos.
// El dueño (LAB_CLAVE) es el usuario '' y sus datos no llevan prefijo. Los de los demás se guardan como "id|clave".
export const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const sha = async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
export const huella = async (s) => [...await sha(s)].map(b => b.toString(16).padStart(2, '0')).join('');
export const azar = (n = 32) => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

let listas = null;
export const tablasUsuarios = (db) => listas || (listas = db.batch([
  // clave: huella de lo que manda el navegador, que ya viene derivado con PBKDF2. NULL = sin acceso
  'CREATE TABLE IF NOT EXISTS usuarios (id TEXT PRIMARY KEY, usuario TEXT NOT NULL UNIQUE, nombre TEXT NOT NULL, clave TEXT, t INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS sesiones (h TEXT PRIMARY KEY, u TEXT NOT NULL, t INTEGER NOT NULL)',
  // u: usuario que pone una contraseña nueva; NULL = alguien nuevo
  'CREATE TABLE IF NOT EXISTS invitaciones (h TEXT PRIMARY KEY, id TEXT NOT NULL, u TEXT, nombre TEXT NOT NULL, vence INTEGER NOT NULL)',
  // llaves del widget de Android: sólo sirven para leer la lista de seguimiento (functions/api/widget.js)
  'CREATE TABLE IF NOT EXISTS widgets (h TEXT PRIMARY KEY, u TEXT NOT NULL, t INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS intentos (k TEXT NOT NULL, t INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS intentos_k ON intentos (k, t)',
].map(q => db.prepare(q))).catch((e) => { listas = null; throw e; }));

export function portador(request) {
  const h = request.headers.get('authorization') || '';
  if (!h.startsWith('Bearer ')) return null;
  try { return decodeURIComponent(h.slice(7)); } catch { return null; }
}
export async function esDueno(dada, clave) {
  if (!dada) return false;
  const [a, b] = await Promise.all([sha(dada), sha(clave)]);
  let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}
// { u, admin } o null. La LAB_CLAVE entra como el dueño.
export async function quien(request, env) {
  const dada = portador(request); if (!dada) return null;
  if (await esDueno(dada, env.LAB_CLAVE)) return { u: '', admin: true };
  if (!dada.startsWith('s_')) return null;
  await tablasUsuarios(env.DB);
  const s = await env.DB.prepare('SELECT s.u FROM sesiones s JOIN usuarios x ON x.id = s.u WHERE s.h = ?1 AND x.clave IS NOT NULL').bind(await huella(dada)).first();
  return s ? { u: s.u, admin: s.u === '' } : null;
}

export const pre = (u) => u ? u + '|' : '';
export const sinPre = (u, k) => k.slice(pre(u).length);
export const esDe = (u, k) => u ? k.startsWith(u + '|') : !/^u[0-9a-f]{16}\|/.test(k);
// desde (incluido) y hasta (excluido) de las claves de un usuario que empiezan con p. p termina en ':'
export const rango = (u, p) => [pre(u) + p, pre(u) + p.slice(0, -1) + ';'];
