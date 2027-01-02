const CACHE = 'so-tap-gym';

/** Lưu trang cùng js/css của nó để mở được app khi phòng tập mất mạng, và bỏ js/css của bản cũ. */
async function savePage(response) {
  const html = await response.clone().text();
  const files = [...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map((m) => new URL(m[1], self.registration.scope).href);
  if (!files.length) return;
  const cache = await caches.open(CACHE);
  await Promise.all(files.map(async (url) => { if (!(await cache.match(url, { ignoreVary: true }))) await cache.add(url); }));
  await cache.put(self.registration.scope, response);
  for (const { url } of await cache.keys()) {
    if (/\/assets\/[^/]+\.(js|css)$/.test(url) && !files.includes(url)) await cache.delete(url);
  }
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(fetch(self.registration.scope, { cache: 'no-cache' }).then((r) => (r.ok ? savePage(r) : undefined)).catch(() => {}));
});

/** Có mạng thì luôn lấy bản mới nhất; mất mạng hoặc quá 4 giây thì dùng bản đã lưu. */
async function openPage(event) {
  const fresh = fetch(event.request).then((r) => {
    if (r.ok) event.waitUntil(savePage(r.clone()).catch(() => {}));
    return r;
  });
  const saved = await caches.match(self.registration.scope, { ignoreVary: true });
  if (!saved) return fresh;
  event.waitUntil(fresh.catch(() => {}));
  return Promise.race([fresh.catch(() => saved), new Promise((resolve) => setTimeout(() => resolve(saved), 4000))]);
}

/** Tên file trong assets/ đổi theo nội dung nên bản đã lưu luôn đúng. */
async function openAsset(request) {
  const saved = await caches.match(request, { ignoreVary: true });
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) await (await caches.open(CACHE)).put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') event.respondWith(openPage(event));
  else if (url.pathname.includes('/assets/')) event.respondWith(openAsset(request));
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
