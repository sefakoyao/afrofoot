/*
 * Training ideas without internet (lib/downloads.ts). Registered only on a device where a coach has downloaded something.
 * It stores nothing itself: it answers from the copy of /downloads that the page saved, and everything else goes to the
 * network as before. No other page of the member app is ever kept on the device.
 */
const PAGE = '/downloads';
const saved = (what) => caches.match(what, { cacheName: 'afc-downloads', ignoreSearch: true, ignoreVary: true });

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (e.request.mode === 'navigate') {
    // Downloads: the saved copy first, so a weak signal does not matter either. Other pages: only when there is no connection.
    e.respondWith(url.pathname === PAGE
      ? saved(PAGE).then((r) => r || fetch(e.request))
      : fetch(e.request).catch(async (err) => { if (await saved(PAGE)) return Response.redirect(PAGE, 302); throw err; }));
  } else if (url.pathname.startsWith('/_next/static/') || url.pathname === '/afc-logo.png' || url.pathname === '/icon.png') {
    e.respondWith(saved(url.pathname).then((r) => r || fetch(e.request)));
  }
});
