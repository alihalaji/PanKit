/* Toolnest service worker — installable + offline (Phase 4).
   Bump CACHE_VERSION on any deploy that changes the app shell; the
   versioned cache is wiped on activate, so old files can never linger.
   The prerender build rewrites the CORE / OPTIONAL / WARM lists below
   with content-hashed filenames (repo source keeps plain names, which
   also stay published as compatibility aliases for old cached HTML).
   Fetch strategy (the deploy-safety rule):
   - navigation: NETWORK FIRST, and the response is runtime-cached under
     its own URL, so a tool page opened once is served from cache when
     offline. Offline fallback: the requested page if cached, else the
     precached home shell. A push therefore reaches users on their next
     visit. Only successful same-origin responses are cached; error
     pages (404 etc.) are never stored.
   - content-hashed .js/.css (name.<12-hex>.js): STALE-WHILE-REVALIDATE.
     The name is the content, so a cached copy can never be the wrong
     code; a new deploy references new names, which miss the cache and
     load fresh. This is what makes repeat visits fast without a
     stale-code trap.
   - JSON (tm/names/panels slices): NETWORK FIRST, cache as offline
     fallback. JSON names are deliberately NOT hashed: the slices must
     stay coherent with the prerendered HTML and i18n.js from the same
     deploy, and their fetch URLs are constructed at runtime.
   - plain .js/.css (compatibility aliases, dynamic vendor engines):
     NETWORK FIRST, cache as fallback — same deploy-safety as before.
   - everything else same-origin (fonts, wasm, icons, manifest):
     stale-while-revalidate, so tools keep working offline once loaded.
     The site makes no third-party requests; cross-origin requests (the
     HTTP Client tool) are passed through untouched.
   Precache is the first-paint shell + the HEIC builder/converter (so
   HEIC works offline after any visit). Tool modules and the eager
   vendor libs are runtime-cached by every controlled page load and
   warmed in the background after registration (WARM list, app.js sends
   a WARM message when idle) so a first visit followed by offline still
   opens tools. Warming failures are swallowed — never install-blocking. */
var CACHE_VERSION = "toolnest-v6";
/*CORE:START*/
var CORE = [
  "./",
  "manifest.webmanifest",
  "assets/icons/icon.svg",
  "assets/icons/icon-maskable.svg",
  "assets/css/main.css",
  "assets/js/data.js",
  "assets/js/i18n.js",
  "assets/js/app.js",
  "assets/js/shared.js",
  "assets/js/tools/leap-heic.js",
  "assets/js/lang-picker.js",
  "assets/js/scale.js"
];
/*CORE:END*/
/*OPTIONAL:START*/
var OPTIONAL = [
  "assets/vendor/heic2any.min.js"
];
/*OPTIONAL:END*/
/*WARM:START*/
var WARM = [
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
  "assets/js/tools/leap-resume.js",
  "assets/js/tools/leap-batch.js"
];
/*WARM:END*/

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE_VERSION).then(function (c) {
      return c.addAll(CORE).then(function () {
        /* HEIC converter: precached, but a failure here (quota, a bad
           deploy) must not hold the whole install hostage — the shell
           still activates and HEIC degrades to load-on-first-use. The
           build gate proves the file exists in dist. */
        return Promise.all(OPTIONAL.map(function (u) {
          return c.add(u).catch(function () {});
        }));
      });
    }).then(function () {
      /* Do NOT return the skipWaiting() promise into waitUntil: it
         resolves only after activation, and activation waits for the
         install event — returning it deadlocks the update in the
         "waiting" state until every tab closes (observed in Phase 4
         transition testing; the v5 worker had the same latent bug). */
      self.skipWaiting();
    })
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

function warmCache() {
  return caches.open(CACHE_VERSION).then(function (c) {
    return Promise.all(WARM.map(function (u) {
      return c.match(u).then(function (hit) {
        return hit || c.add(u).catch(function () {});
      });
    }));
  }).catch(function () {});
}

self.addEventListener("message", function (e) {
  if (!e.data) return;
  if (e.data.type === "SKIP_WAITING") self.skipWaiting();
  if (e.data.type === "WARM") e.waitUntil(warmCache());
});

function isHashedAsset(url) {
  return /\.[0-9a-f]{12}\.(js|css)$/.test(url.pathname);
}
function isNetFirst(url) {
  if (url.pathname === "/" || url.pathname.endsWith("/index.html")) return true;
  return /\.(js|json|css)$/.test(url.pathname);
}
function staleWhileRevalidate(e) {
  var req = e.request;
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
            return hit2 || caches.match("./", { ignoreSearch: true }).then(function (home) {
              return home || caches.match("index.html", { ignoreSearch: true });
            });
          });
        });
      })
    );
    return;
  }
  if (url.origin !== self.location.origin) return; /* pass through */
  // Content-hashed JS/CSS: immutable by name — serve from cache at
  // once, revalidate in the background.
  if (isHashedAsset(url)) { staleWhileRevalidate(e); return; }
  if (isNetFirst(url)) {
    // Network-first: a new deploy reaches users on the next visit.
    // Covers JSON slices and plain-name JS/CSS aliases + dynamic vendor.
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
  // Everything else same-origin (media/fonts/wasm/icons/manifest):
  // stale-while-revalidate — instant offline, fresh in the background.
  staleWhileRevalidate(e);
});
