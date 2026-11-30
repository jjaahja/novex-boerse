// NOVEX – Service Worker nur für Systembenachrichtigungen (kein Caching, kein Offline-Modus)
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', ev => ev.waitUntil(self.clients.claim()));
self.addEventListener('notificationclick', ev => {
  ev.notification.close();
  ev.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if ('focus' in c) return c.focus().then(w => { if (w) w.postMessage('nfopen'); });
    return self.clients.openWindow('/');
  }));
});
