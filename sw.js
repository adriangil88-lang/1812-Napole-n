// Copia sin conexión: guarda el HTML del juego la primera vez que se abre por http(s)
var N = 'n1812-v2-202612141438';
self.addEventListener('install', function (e) { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(N).then(function (c) { return fetch(e.request).then(function (r) { if (r && r.ok) c.put(e.request, r.clone()); return r; }).catch(function () { return c.match(e.request); }); }));
});
