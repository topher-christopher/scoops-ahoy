// Offline support: network first (so updates show up right away), cached copy when offline.
// Requests skip the browser's own short-term file cache (they check with the server instead),
// so a fresh launch never runs a mix of old and new files.
importScripts('./version.js');
const CACHE = 'scoops-ahoy-' + (self.SCOOPS_VERSION || 'dev');
const CORE = [
  './', './index.html', './version.js', './manifest.webmanifest', './css/style.css', './art/manifest.js',
  './js/data.js', './js/save.js', './js/audio.js', './js/art.js', './js/belt.js', './js/shift.js',
  './js/render.js', './js/ui.js', './js/sharecard.js', './js/main.js', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req, { cache: 'no-cache' }).catch(() => fetch(req)).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match('./index.html')))
  );
});
