// Guardado en la nube de Trading Lab (Cloudflare Pages Functions + D1).
// Necesita en el proyecto de Pages: la base D1 vinculada como "DB" y el secreto "LAB_CLAVE" (12 caracteres o más).
//
//   GET  /api/sync?since=N       -> { rev, docs: [{ k, v, rev }] }   lo que cambió después de la revisión N
//   GET  /api/sync?history=1     -> { items: [{ id, k, t, size }] }  versiones reemplazadas
//   GET  /api/sync?version=ID    -> { k, v, t }
//   POST /api/sync { changes: [{ k, v, base, keep }] } -> { results: [{ k, ok, rev, v }] }
//
// Cada cambio dice sobre qué revisión se hizo (base). Si otro dispositivo guardó antes, no se pisa:
// se devuelve ok:false con el valor actual para que la app los junte.

const MAX_VALUE = 1_500_000, MAX_CHANGES = 20, KEEP = 20, HIST_EVERY = 3600e3;
const NO_HIST = /^lab:(autoSessions|alertList|autoCfg|edDrafts|manualForm)$/;

export const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const sha = async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));

export async function allowed(request, clave) {
  const h = request.headers.get('authorization') || '';
  if (!h.startsWith('Bearer ')) return false;
  let given; try { given = decodeURIComponent(h.slice(7)); } catch { return false; }
  const [a, b] = await Promise.all([sha(given), sha(clave)]);
  let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

let ready = null;
const setup = (db) => ready || (ready = db.batch([
  db.prepare('CREATE TABLE IF NOT EXISTS docs (k TEXT PRIMARY KEY, v TEXT, rev INTEGER NOT NULL, t INTEGER NOT NULL)'),
  db.prepare('CREATE INDEX IF NOT EXISTS docs_rev ON docs (rev)'),
  db.prepare('CREATE TABLE IF NOT EXISTS hist (id INTEGER PRIMARY KEY AUTOINCREMENT, k TEXT NOT NULL, v TEXT, t INTEGER NOT NULL)'),
  db.prepare('CREATE INDEX IF NOT EXISTS hist_k ON hist (k, t)'),
]).catch((e) => { ready = null; throw e; }));

async function put(db, c, now) {
  const { k, v, base } = c, st = [];
  // guardar la versión que se reemplaza: siempre si hubo un conflicto (keep), si no como mucho una por hora
  if (!NO_HIST.test(k)) {
    st.push(db.prepare(`INSERT INTO hist (k, v, t) SELECT k, v, t FROM docs WHERE k = ?1 AND rev = ?2 AND v IS NOT NULL
      AND (?3 = 1 OR NOT EXISTS (SELECT 1 FROM hist WHERE k = ?1 AND t > ?4))`).bind(k, base, c.keep ? 1 : 0, now - HIST_EVERY));
    st.push(db.prepare('DELETE FROM hist WHERE k = ?1 AND id NOT IN (SELECT id FROM hist WHERE k = ?1 ORDER BY id DESC LIMIT ?2)').bind(k, KEEP));
  }
  st.push(db.prepare(`INSERT INTO docs (k, v, rev, t) VALUES (?1, ?2, (SELECT COALESCE(MAX(rev), 0) + 1 FROM docs), ?3)
    ON CONFLICT (k) DO UPDATE SET v = excluded.v, rev = excluded.rev, t = excluded.t WHERE docs.rev = ?4`).bind(k, v, now, base));
  st.push(db.prepare('SELECT v, rev FROM docs WHERE k = ?1').bind(k));
  const r = await db.batch(st), wrote = r[r.length - 2].meta.changes > 0, cur = r[r.length - 1].results[0];
  return wrote || cur.v === v ? { k, ok: true, rev: cur.rev } : { k, ok: false, rev: cur.rev, v: cur.v };
}

export async function onRequest({ request, env }) {
  const missing = [!env.DB && 'la base de datos D1 vinculada como DB', (!env.LAB_CLAVE || env.LAB_CLAVE.length < 12) && 'el secreto LAB_CLAVE, de 12 caracteres o más'].filter(Boolean);
  if (missing.length) return json({ app: 'trading-lab', error: 'Falta configurar en Cloudflare: ' + missing.join(' y ') + '.' }, 503);
  if (!await allowed(request, env.LAB_CLAVE)) return json({ app: 'trading-lab', error: 'La clave no es correcta.' }, 401);
  const db = env.DB, url = new URL(request.url);
  try {
    await setup(db);
    if (request.method === 'GET') {
      if (url.searchParams.has('history')) {
        const r = await db.prepare('SELECT id, k, t, length(v) AS size FROM hist ORDER BY t DESC LIMIT 300').all();
        return json({ items: r.results });
      }
      if (url.searchParams.has('version')) {
        const r = await db.prepare('SELECT k, v, t FROM hist WHERE id = ?1').bind(Number(url.searchParams.get('version')) || 0).first();
        return r ? json(r) : json({ error: 'Esa versión ya no está.' }, 404);
      }
      const since = Number(url.searchParams.get('since')) || 0;
      const r = await db.prepare('SELECT k, v, rev FROM docs WHERE rev > ?1 ORDER BY rev').bind(since).all();
      return json({ app: 'trading-lab', rev: r.results.length ? r.results[r.results.length - 1].rev : since, docs: r.results });
    }
    if (request.method === 'POST') {
      let body; try { body = await request.json(); } catch { return json({ error: 'El pedido no es válido.' }, 400); }
      const ch = body && body.changes;
      const okc = (c) => c && typeof c.k === 'string' && /^lab:.{1,120}$/.test(c.k) && Number.isInteger(c.base) && (c.v === null || (typeof c.v === 'string' && c.v.length <= MAX_VALUE));
      if (!Array.isArray(ch) || ch.length > MAX_CHANGES || !ch.every(okc)) return json({ error: 'El pedido no es válido.' }, 400);
      const results = [], now = Date.now();
      for (const c of ch) results.push(await put(db, c, now));
      return json({ results });
    }
    return json({ error: 'Método no permitido.' }, 405);
  } catch (e) {
    console.error(e);
    return json({ app: 'trading-lab', error: 'La base de datos no respondió. Se reintenta solo.' }, 500);
  }
}
