// Keeps the app and the model on the device, so it also works without signal in the woods.
const CACHE = 'pilzner-2';
const FILES = ['./', 'css/app.css', 'js/app.js', 'js/i18n.js', 'js/species.js', 'js/draw.js', 'js/match.js', 'js/folio.js', 'js/signs.js', 'js/recognise.js', 'fonts/figtree-latin-wght-normal.woff2', 'fonts/grenze-gotisch-latin-wght-normal.woff2', 'icon.svg', 'manifest.webmanifest'];
const BIG = /\/(model|vendor)\//;
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const save = res => { if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); } return res; };
  const net = () => fetch(e.request).then(save);
  // Large files: saved copy first. Everything else: network first, saved copy when offline.
  e.respondWith(BIG.test(e.request.url) ? caches.match(e.request).then(r => r || net()) : net().catch(() => caches.match(e.request, { ignoreSearch: true })));
});
