const CACHE = "artistry-launchpad-v1-10";
const ASSETS = [
  "./", "./index.html", "./style.css", "./app.js", "./config.js", "./manifest.webmanifest", "./favicon.ico",
  "./icons/favicon-32.png", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png",
  "./sounds/click.mp3", "./assets/logo.png"
];
const SIBLING_PREFIXES = ["/artistry-route", "/artistry-templates", "/artistry-estimates"];

function isSiblingApp(pathname) {
  for (var i = 0; i < SIBLING_PREFIXES.length; i++) {
    var p = SIBLING_PREFIXES[i];
    if (pathname === p || pathname.indexOf(p + "/") === 0) return true;
  }
  return false;
}

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) {
      return k.indexOf("artistry-launchpad-") === 0 && k !== CACHE;
    }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function isNavigationOrHtml(request, pathname) {
  if (request.mode === "navigate") return true;
  if (request.destination === "document") return true;
  if (pathname === "/" || pathname === "/index.html" || /\/index\.html$/.test(pathname) || /\/$/.test(pathname)) return true;
  var accept = request.headers.get("Accept") || request.headers.get("accept") || "";
  return accept.indexOf("text/html") !== -1;
}

self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  var url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (isSiblingApp(url.pathname)) return;
  if (/\/sw\.js$/.test(url.pathname)) return;

  if (isNavigationOrHtml(event.request, url.pathname)) {
    event.respondWith(fetch(event.request).then(function (res) {
      if (res && res.status === 200 && res.type === "basic") {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(event.request, copy); });
      }
      return res;
    }).catch(function () {
      return caches.open(CACHE).then(function (cache) {
        return cache.match(event.request, { ignoreSearch: true }).then(function (cached) {
          return cached || cache.match("./index.html") || cache.match("./");
        });
      });
    }));
    return;
  }

  event.respondWith(caches.open(CACHE).then(function (cache) {
    return cache.match(event.request, { ignoreSearch: true }).then(function (cached) {
      var fetched = fetch(event.request).then(function (res) {
        if (res && res.status === 200 && res.type === "basic") cache.put(event.request, res.clone());
        return res;
      }).catch(function () { return cached || cache.match("./index.html") || cache.match("./"); });
      return cached || fetched;
    });
  }));
});
