self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.focus();
          return client.navigate ? client.navigate('./#/tap').catch(() => {}) : undefined;
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow('./#/tap');
      return undefined;
    }),
  );
});
