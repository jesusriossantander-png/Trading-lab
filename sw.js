// Service worker: muestra las notificaciones de las alertas, también con la app cerrada, y abre la app al tocarlas.
const ICONOS = { icon: 'iconos/icono-192.png', badge: 'iconos/insignia-96.png' };
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json(); } catch {}
  e.waitUntil((async () => {
    // si la app ya mostró este mismo aviso, se actualiza sin volver a sonar
    const ya = d.tag ? (await self.registration.getNotifications({ tag: d.tag })).length > 0 : false;
    await self.registration.showNotification(d.title || 'Trading Lab', { ...ICONOS, body: d.body || '', tag: d.tag || 'aviso', renotify: !ya, silent: ya, timestamp: d.t || Date.now(), ...(ya ? {} : { vibrate: [120, 60, 120] }) });
  })());
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./');
  }));
});
