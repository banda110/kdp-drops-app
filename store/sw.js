/* ماركت بيتي — tiny service worker: shell cached, catalogue refreshed from the network */
var V = 'mb-v1';
var SHELL = ['./', './index.html', './app.css', './app.js', './manifest.webmanifest', './icon.svg', './icon-192.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(V).then(function (c) {
    return c.addAll(SHELL).catch(function () {});
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var u = new URL(req.url);

  if (u.origin === self.location.origin) {
    if (req.mode === 'navigate') {
      e.respondWith(caches.match('./index.html').then(function (r) { return r || fetch(req); }));
      return;
    }
    e.respondWith(caches.match(req).then(function (r) {
      return r || fetch(req).then(function (res) {
        if (res && res.ok) { var c = res.clone(); caches.open(V).then(function (x) { x.put(req, c); }); }
        return res;
      });
    }));
    return;
  }

  if (/(^|\.)supabase\.co$/.test(u.hostname)) {
    var key = new Request(u.origin + u.pathname);
    e.respondWith(fetch(req).then(function (res) {
      if (res && res.ok) { var c = res.clone(); caches.open(V).then(function (x) { x.put(key, c); }); }
      return res;
    }).catch(function () { return caches.match(key); }));
  }
});
