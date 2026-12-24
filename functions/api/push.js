// Dispositivos que reciben las alertas con la app cerrada. Usa la misma clave y base que /api/sync.
//   GET  /api/push            -> { clave }   clave pública para suscribirse
//   GET  /api/push?desde=N    -> { hasta, avisos, estados, reloj, fallas }   lo que avisó el servidor
//   POST /api/push { alta, tz, nombre } | { baja: endpoint } | { probar: endpoint }
import { json, allowed } from './sync.js';
import { tablas, claves, mandar } from '../_lib/avisos.js';

export async function onRequest({ request, env }) {
  if (!env.DB || !env.LAB_CLAVE || env.LAB_CLAVE.length < 12) return json({ error: 'Falta configurar el guardado en la nube en Cloudflare.' }, 503);
  if (!await allowed(request, env.LAB_CLAVE)) return json({ error: 'La clave no es correcta.' }, 401);
  const db = env.DB, url = new URL(request.url);
  try {
    await tablas(db);
    if (request.method === 'GET') {
      if (!url.searchParams.has('desde')) return json({ clave: (await claves(db)).pub });
      const desde = Number(url.searchParams.get('desde')) || 0;
      const [avisos, estados, reloj, fallas] = (await db.batch([
        db.prepare('SELECT n, t, tag, title, body FROM alert_log WHERE n > ?1 ORDER BY n DESC LIMIT 100').bind(desde),
        db.prepare('SELECT id, armed, seen, bar, fires, done FROM alert_state'),
        db.prepare("SELECT v FROM push_cfg WHERE k = 'reloj'"),
        db.prepare('SELECT g, err FROM watch WHERE err IS NOT NULL AND t > ?1').bind(Date.now() - 6e5),
      ])).map(r => r.results);
      return json({ hasta: avisos.length ? avisos[0].n : desde, avisos, estados, reloj: reloj.length ? Number(reloj[0].v) : null, fallas });
    }
    if (request.method !== 'POST') return json({ error: 'Método no permitido.' }, 405);
    let b; try { b = await request.json(); } catch { b = null; }
    if (b && b.alta) {
      const s = b.alta, k = s.keys || {};
      if (!/^https:\/\/.{1,1000}$/.test(s.endpoint || '') || !/^[\w-]{80,100}$/.test(k.p256dh || '') || !/^[\w-]{16,40}$/.test(k.auth || '')) return json({ error: 'El pedido no es válido.' }, 400);
      let tz = String(b.tz || ''); try { new Intl.DateTimeFormat('es-AR', { timeZone: tz }); } catch { tz = 'America/Argentina/Buenos_Aires'; }
      await db.prepare('INSERT INTO push_subs (endpoint, p256dh, auth, tz, nombre, t) VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT (endpoint) DO UPDATE SET p256dh = ?2, auth = ?3, tz = ?4, nombre = ?5, t = ?6')
        .bind(s.endpoint, k.p256dh, k.auth, tz, String(b.nombre || '').slice(0, 40), Date.now()).run();
      return json({ ok: true });
    }
    if (b && typeof b.baja === 'string') { await db.prepare('DELETE FROM push_subs WHERE endpoint = ?1').bind(b.baja).run(); return json({ ok: true }); }
    if (b && typeof b.probar === 'string') {
      const s = await db.prepare('SELECT * FROM push_subs WHERE endpoint = ?1').bind(b.probar).first();
      if (!s) return json({ error: 'Este dispositivo no está anotado. Activá las notificaciones de nuevo.' }, 404);
      const [r] = await mandar(db, [s], [{ title: '🔔 Prueba de alerta', body: 'Así te van a llegar los avisos, aunque la app esté cerrada.', tag: 'prueba:' + Date.now(), t: Date.now() }], url.origin);
      return json({ ok: r.estado >= 200 && r.estado < 300, estado: r.estado });
    }
    return json({ error: 'El pedido no es válido.' }, 400);
  } catch (e) { console.error(e); return json({ error: 'La base de datos no respondió.' }, 500); }
}
