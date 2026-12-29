// Service worker dashboard online: menampilkan notifikasi push dari laptop walau halaman ditutup.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Dashboard Akira Yui', {
    body: d.body || 'Ada calon klien baru.',
    icon: '../radar-komisi-extension/icons/icon128.png',
    badge: '../radar-komisi-extension/icons/icon48.png',
    tag: d.tag || 'radar',
    renotify: true,
    requireInteraction: true,
    data: { url: d.url || self.registration.scope }
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const w = wins.find((c) => c.url.startsWith(self.registration.scope));
    if (w) {
      await w.focus();
      w.postMessage({ type: 'open', url });
      return;
    }
    await self.clients.openWindow(url);
  })());
});
