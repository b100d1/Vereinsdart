/* Change VERSION for every release. Never cache API calls or account data. */
const VERSION = 'dartpro-pwa-20270101-paket-077i';
const OFFLINE = '/offline.html';
self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll([OFFLINE, '/icons/icon-192.png'])));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('dartpro-pwa-') && key !== VERSION) await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('message', event => {
  if (event.data?.type === 'ACTIVATE_UPDATE') self.skipWaiting();
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match(OFFLINE)));
  } else if (new URL(request.url).pathname === '/icons/icon-192.png') {
    event.respondWith(caches.match('/icons/icon-192.png').then(cached => cached || fetch(request)));
  }
});
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (_) { data = { body: event.data ? event.data.text() : '' }; }
  const title = String(data.title || 'DartPro').slice(0, 120);
  const options = { body: String(data.body || '').slice(0, 300), tag: data.tag ? String(data.tag).slice(0, 80) : undefined, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', data: { url: typeof data.url === 'string' && data.url.startsWith('/') && !data.url.startsWith('//') ? data.url.slice(0, 200) : '/' } };
  event.waitUntil(self.registration.showNotification(title, options));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const url = event.notification.data?.url || '/';
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const window of windows) if ('focus' in window) { if (url !== '/' && 'navigate' in window) { try { await window.navigate(url); } catch (_) {} } return window.focus(); }
    return self.clients.openWindow(url);
  })());
});
