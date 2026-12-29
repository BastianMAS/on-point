/* Changer VERSION à chaque livraison (fait par Claude). */
const VERSION = '1.3.1';
const PREFIXE = 'bmsuivi-', CACHE = PREFIXE + VERSION;
const FICHIERS = ['./', 'index.html', 'style.css', 'app.js', 'dessins.js', 'suivi.js', 'lib-pdf.js', 'manifest.webmanifest', 'archivo.woff2', 'logo.svg', 'logo.png', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith(PREFIXE) && x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('message', (e) => { if (e.data === 'maj') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request.mode === 'navigate' ? 'index.html' : e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
