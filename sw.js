const CACHE = "artistry-launchpad-v1-3";
const ASSETS = [
  "./", "./index.html", "./style.css", "./app.js", "./config.js", "./manifest.webmanifest", "./favicon.ico",
  "./icons/favicon-32.png", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png",
  "./sounds/click.mp3", "./sounds/coin.mp3", "./assets/logo.png"
];
self.addEventListener("install", function (event) {
  event.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf("artistry-launchpad-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
// Network first (so a new version or a new connection setting shows up right away), cache when offline.
self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  var url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(fetch(event.request).then(function (res) {
    if (res && res.status === 200 && res.type === "basic") { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(event.request, copy); }); }
    return res;
  }).catch(function () {
    return caches.match(event.request, { ignoreSearch: true }).then(function (m) { return m || caches.match("./index.html"); });
  }));
});
