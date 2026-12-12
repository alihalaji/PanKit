/* Toolnest service worker — installable + offline.
   Bump CACHE_VERSION on any deploy that changes the app shell; the
   versioned cache is wiped on activate, so old files can never linger.
   Fetch strategy (the deploy-safety rule):
   - navigation: NETWORK FIRST, and the response is runtime-cached under
     its own URL, so a tool page opened once is served from cache when
     offline. Offline fallback: the requested page if cached, else the
     precached home shell. A push therefore reaches users on their next
     visit — a stale tools.json or app.js is never served when the
     network is up. Only successful same-origin responses are cached;
     error pages (404 etc.) are never stored.
   - .js + .json + .css: NETWORK FIRST, cache as fallback.
   - images / fonts / wasm / manifest: stale-while-revalidate.
   - everything else same-origin (vendor libs, fonts, wasm):
     stale-while-revalidate, so tools keep working offline once loaded.
     The site makes no third-party requests; cross-origin requests (the
     HTTP Client tool) are passed through untouched. */
var CACHE_VERSION = "toolnest-v5";
var CORE = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "assets/icons/icon.svg",
  "assets/icons/icon-maskable.svg",
  "assets/css/main.css",
  "assets/js/data.js",
  "assets/js/i18n.js",
  "assets/js/app.js",
  "assets/js/shared.js",
  "assets/js/tools-shared.js",
  "assets/js/tools/text.js",
  "assets/js/tools/data.js",
  "assets/js/tools/developer.js",
  "assets/js/tools/utilities.js",
  "assets/js/tools/images.js",
  "assets/js/tools/pdf.js",
  "assets/js/tools/files.js",
  "assets/js/tools/design.js",
  "assets/js/tools/business.js",
  "assets/js/tools/social.js",
  "assets/js/tools/security.js",
  "assets/js/tools/media.js",
  "assets/js/tools/leap-ocr.js",
  "assets/js/tools/leap-heic.js",
  "assets/js/tools/leap-resume.js",
  "assets/js/tools/leap-batch.js",
  "assets/js/lang-picker.js",
  "assets/js/scale.js"
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE_VERSION).then(function (c) { return c.addAll(CORE); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE_VERSION; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("message", function (e) {
  if (e.data && e.data.type === "SKIP_WAITING") self.skipWaiting();
});

function isNetFirst(url) {
  if (url.pathname === "/" || url.pathname.endsWith("/index.html")) return true;
  return /\.(js|json|css)$/.test(url.pathname);
}

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  // Navigations are network-first; the response is runtime-cached under
  // its own URL, so a tool page opened once renders offline. Offline
  // fallback: the requested page if it was opened before, else the
  // precached home shell (a page never opened has nothing cached yet).
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          var resUrl = new URL(res.url, self.location.href);
          if (resUrl.origin === self.location.origin) {
            /* Clone synchronously, before the browser starts streaming
               the document body: a clone() after the body is locked
               throws and the page would never be cached. */
            var copy = res.clone();
            var copy2 = (resUrl.href !== req.url) ? res.clone() : null;
            caches.open(CACHE_VERSION).then(function (c) {
              c.put(req, copy);
              // If the server redirected (e.g. added the trailing slash),
              // also cache under the final URL — that is the URL the
              // browser shows and will ask for on a later offline reload.
              if (copy2) c.put(resUrl.href, copy2);
            });
          }
        }
        return res;
      }).catch(function () {
        return caches.match(req, { ignoreSearch: true }).then(function (hit) {
          if (hit) return hit;
          // Trailing-slash twin: a page cached under /tools/x/ also
          // answers /tools/x (and vice versa) — the server redirects
          // between the two when online.
          var alt = req.url.endsWith("/") ? req.url + "index.html" : req.url + "/";
          return caches.match(alt, { ignoreSearch: true }).then(function (hit2) {
            return hit2 || caches.match("index.html", { ignoreSearch: true });
          });
        });
      })
    );
    return;
  }
  if (url.origin === self.location.origin && isNetFirst(url)) {
    // Network-first: a new deploy reaches users on the next visit.
    e.respondWith(
      fetch(req).then(function (res) {
        if (res && (res.ok || res.type === "opaque")) {
          var copy = res.clone();
          caches.open(CACHE_VERSION).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return caches.match(req, { ignoreSearch: true }); })
    );
    return;
  }
  // Everything else same-origin (media/fonts/wasm/vendor libs):
  // stale-while-revalidate — instant offline, fresh in the background.
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (cached) {
      var net = fetch(req).then(function (res) {
        if (res && (res.ok || res.type === "opaque")) {
          var copy = res.clone();
          caches.open(CACHE_VERSION).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return cached; });
      return cached || net;
    })
  );
});
