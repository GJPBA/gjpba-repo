// Service worker: lets the app open offline. Network first, so updates always win when online.
const CACHE = 'gjpba-v1';
const SHELL = ['./', 'index.html', 'css/style.css', 'js/config.js', 'js/supabase.js', 'js/common.js', 'js/site.js',
  'img/logo.svg', 'img/icon-192.png', 'manifest.webmanifest'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request;
  const u = new URL(r.url);
  // Only our own site files. Never touch Supabase calls, photos or the admin pages.
  if (r.method !== 'GET' || u.origin !== location.origin || /admin/.test(u.pathname)) return;
  e.respondWith(
    fetch(r).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(r, copy)); }
      return res;
    }).catch(() => caches.match(r, { ignoreSearch: true }).then((m) => m || caches.match('index.html')))
  );
});
