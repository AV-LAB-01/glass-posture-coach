/* Glass Posture Coach — offline shell, scoped to this installation. */
var CACHE = 'glass-posture-coach-v2-' + self.registration.scope;
var ASSETS = ['./', 'index.html', 'demo.html', 'app.js', 'ui.js', 'styles.css', 'manifest.json', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  // Other apps and installations own their caches; leave those untouched.
  e.waitUntil(self.clients.claim());
});
self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(CACHE).then(function (cache) {
    return cache.match(e.request).then(function (cached) {
      return cached || fetch(e.request).catch(function (error) {
        if (e.request.mode === 'navigate') return cache.match('index.html');
        throw error;
      });
    });
  }));
});
self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});
