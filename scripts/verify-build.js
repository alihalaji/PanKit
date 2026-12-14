#!/usr/bin/env node
/* PanKit — build gates for the prerendered output (Phase 3 prototype).
   Node, zero external dependencies. Run:
     node scripts/verify-build.js [--dir DIR] [--hashes FILE]
   Defaults: --dir /tmp/prerender-out, --hashes scripts/vendor-hashes.json.
   Exit 0 when every gate passes, 1 otherwise.

   Gates:
     G1  manifest exists; page count on disk == manifest.pages.length;
         in sample mode the count == the expected sample size, in full mode
         sitemap URLs == 11,442 (12,586 minus 2 x 572 for bho/mai, excluded
         per TM _languageFlags) and generated pages == 12,696.
     G2  every URL in every sitemap-*.xml has a file in the output dir.
     G3  sitemap.xml index lists exactly the per-language sitemap files
         present; robots.txt exists and points at <SEO_BASE>/sitemap.xml.
     G4  zero third-party RESOURCE references in generated HTML
         (<script src>, <link rel=stylesheet|preconnect|manifest>,
         <img src>, url(http…), @import). Outbound <a href> links (e.g.
         github.com) are navigation, not resources, and are not flagged.
     G5  every generated page: exactly one <h1>, 23 hreflang links
         (22 + x-default), canonical present, JSON-LD parses and its url
         equals the canonical (alias pages: canonical == the real tool).
     G6  every local asset reference (src=/href= under the base path) in
         generated HTML resolves to a file in the output dir.
     G7  vendor hashes: every file in vendor-hashes.json that the manifest
         says was copied (vendor/*, fonts/*) exists in the output dir with
         a matching SHA-256.
     G8  no generated page still contains a legacy hash-route href
         (href="#/…") — internal links must be path-form.
     G9  all 31 OCR languages present in the build output as
         assets/ocr/<lang>.traineddata.gz (non-trivial size; SHA-256
         checked too when vendor-hashes.json records one). The list is
         parsed from the LANGS selector in assets/js/tools/leap-ocr.js,
         so the gate fails if the UI list and the build drift apart.
         Skipped (not failed) when assets/ocr/ is absent entirely —
         a sample build run without --vendor-dir, same convention as G7.
     G10 bho/mai flags (TM _languageFlags): every generated bho/mai page
         carries a noindex robots meta, its canonical equals the
         corresponding hi page (same path, hi locale; for an alias page,
         the hi version of the real tool), and zero bho/mai URLs appear
         in any sitemap file (index or per-language).
     G11 TM text (Phase 3 fix round): every non-English generated tool
         page's #toolDesc equals the TM desc for that slug/language
         (alias pages: the resolved real tool's TM desc — the TM has no
         alias entries), its meta description equals the TM desc plus
         " " plus the TM privacy line plus "." (http-client: the TM desc
         alone), its 3 how-steps equal the TM steps of the tool's
         mapped template (data/i18n/how-mapping.json ->
         tm.templates[templateId][lang].steps; "no-how" tools must have
         #toolSteps absent), and its #freeLine equals the TM privacy
         line (http-client: the privacyLines.httpClient line). Reads
         the TM assembled from data/i18n/tm/*.json, the same slices the
         generator uses. Any English text where the TM has a
         translation, or any of the four elements missing, fails.
     G12 semantic how correctness (2026-12-12 how-fix + refinement),
         every generated tool page in all 22 languages incl. English
         (alias pages via the resolved real tool): (a) text-output
         tools (mapped to text-in-text-out / file-in-text-out / scan)
         must not carry image/PDF how text — the English "Drag your
         image" / "Drag your photo" / "Download the finished image" /
         "Download the finished PDF", or, in other languages, any step
         string of the TM images/social/pdf templates — checked in the
         how section only; (b) "no-how" tools have #toolSteps absent;
         (c) the 78 changed tools (sub-template or no-how) show exactly
         the resolved steps (English rules for en); (d) the 17 tools
         touched by the refinement (webcam-photo, the 3 recorders, the
         13 generators) map to exactly the expected template ID —
         asserted against a hardcoded identity map, so a mapping-file
         drift fails even if pages match the drifted mapping — and, in
         a full build, each appears in all 22 languages; (e) the
         resolved take-photo step sequence appears on webcam-photo
         pages only, no other tool; (f) the OLD record step 2
         ("Record, or take the photo." and its 21 TM translations,
         hardcoded from the pre-refinement TM) appears on no tool
         page, while the 3 recorders show the new record template
         (via (c)+(d)); (g) font-pairing has no #toolSteps. This gate
         fails on builds from before the how-fix, where 78 tools
         carried their category template, and on pre-refinement
         builds for the 17 touched tools.
     G13 tool names (2026-12-12 names build): every generated tool
         page in all 22 languages (alias pages: the alias's OWN name,
         never the survivor's) — h1#toolName, <title> and JSON-LD name
         all equal the expected name (English registry name for en;
         data/i18n/names/<lang>.json otherwise), and the name obeys
         the Latin rules (scripts/names-rules.js): non-Latin-script
         languages (ar bn hi ja ko ru ta te kn ur zh bho mai) carry no
         Latin word except the approved keep-list, financial
         abbreviations only with a local name before them;
         Latin-script languages (de es fr id nl pl pt vi) fail only a
         name fully identical to English AND composed only of words
         outside the language's cognate list (_meta.cognates in its
         names file) + keep-list; parenthesized ALL-CAPS abbreviations
         in Latin-script names must be keep/financial ("(VAT)",
         "(GCD/LCM)" after the local form). Directory rows (dr-name)
         on each language's tools page must equal, in order, the
         expected names of the 375 directory-listed real tools
         (aliases excluded) — for English the real registry names,
         matching h1/title (2026-12-12 pre-publish; titleize(slug)
         rows no longer accepted). Fails on pre-names builds, where
         names were word-dictionary compositions ("Add Caption to
         صورة", "Browser Info").

     G14 Phase 4 hashed assets + precache integrity: manifest asset
         map truthful (hashed + plain alias byte-identical, filename =
         SHA-256 prefix); generated sw.js CORE/OPTIONAL/WARM lists
         match the manifest and every entry exists in dist (a missing
         precache URL fails the whole SW install); every JS/CSS ref
         in generated HTML incl. 404.html is hashed/resolves/hash-
         matches; every external script carries defer; 404.html zero
         third-party resource refs; runtime-constructed paths
         (dynamic vendor, tm/names/panels JSON, manifest icons,
         fonts.css url() targets) exist in dist.

   Known non-gates in this round (reported, not failed):
     - (Was: JS files still lazy-load pdf.js / Tesseract from CDN at
       tool-use time. Fixed in Phase 3 round 2 — both engines now load
       from local vendor paths; G4 scans HTML only, so this was never
       a gate either way.)
     - (Was: interim hash clarification on the Languages page. Deleted
       pre-push 2026-12-12 once prerendered pages made it false.)
*/
"use strict";

var fs = require("fs");
var path = require("path");
var crypto = require("crypto");

var ROOT = path.resolve(__dirname, "..");
var argv = process.argv.slice(2);
function arg(name, def) {
  var i = argv.indexOf(name);
  return i > -1 && argv[i + 1] ? argv[i + 1] : def;
}
var DIR = path.resolve(arg("--dir", "/tmp/prerender-out"));
var HASHES_FILE = path.resolve(arg("--hashes", path.join(ROOT, "scripts/vendor-hashes.json")));

var passes = [], failures = [], notes = [];
function pass(m) { passes.push(m); }
function fail(m) { failures.push(m); if (process.env.GITHUB_ACTIONS) console.log("::error::" + String(m).replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A")); }
function note(m) { notes.push(m); }
function sha256File(p) { return crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex"); }
function walk(dir, ext, out) {
  out = out || [];
  if (!fs.existsSync(dir)) return out;
  fs.readdirSync(dir).forEach(function (n) {
    var p = path.join(dir, n);
    if (fs.statSync(p).isDirectory()) walk(p, ext, out);
    else if (!ext || p.endsWith(ext)) out.push(p);
  });
  return out;
}
function rel(p) { return path.relative(DIR, p); }
var ALL_VIEWS = ["homeView", "toolView", "catView", "toolsView", "collectionView", "moreView", "howView", "privacyView", "contactView"];
/* Extract one top-level view <div id="…">…</div> by div-depth counting. */
function extractView(html, viewId) {
  var start = html.indexOf('<div id="' + viewId + '"');
  if (start === -1) return null;
  var openEnd = html.indexOf(">", start);
  if (openEnd === -1) return null;
  var depth = 1, i = openEnd + 1;
  while (i < html.length) {
    var nextOpen = html.indexOf("<div", i);
    var nextClose = html.indexOf("</div>", i);
    if (nextClose === -1) return null;
    if (nextOpen !== -1 && nextOpen < nextClose) { depth++; i = nextOpen + 4; }
    else {
      depth--;
      if (depth === 0) return html.slice(start, nextClose + 6);
      i = nextClose + 6;
    }
  }
  return null;
}

/* ---------- load manifest ---------- */
var manifest;
try {
  manifest = JSON.parse(fs.readFileSync(path.join(DIR, "build-manifest.json"), "utf8"));
} catch (e) {
  console.error("FATAL: no build-manifest.json in " + DIR + " — run scripts/prerender.js first.");
  process.exit(2);
}
var BASE = manifest.basePath || "";
var SEO_BASE = manifest.seoBase;
/* Search-engine ownership files (Google Search Console google<hex>.html)
   are static root files, not pages: exempt from every page gate. */
var htmlFiles = walk(DIR, ".html").filter(function (p) {
  var r = rel(p);
  return r !== "404.html" && !/^google[0-9a-f]+\.html$/.test(r);
});

/* ---------- G1: page count ---------- */
(function () {
  var onDisk = manifest.pages.length;
  /* Sample: 13 pages per generated language (home + 5 tools + 2 cats +
     5 page views) + contact/privacy. Full: 12,696. */
  var expected = manifest.mode === "full" ? 12696 : (manifest.langs.length * 13 + 2);
  if (htmlFiles.length !== onDisk)
    fail("G1 page count: " + htmlFiles.length + " HTML files on disk, manifest lists " + onDisk);
  else if (onDisk !== expected)
    fail("G1 page count: " + onDisk + " pages, expected " + expected + " (" + manifest.mode + " mode)");
  else
    pass("G1 page count: " + onDisk + " pages (" + manifest.mode + " mode, expected " + expected + ")");
  if (manifest.mode === "full") {
    /* 11,442 = 12,586 - 2 x 572: bho/mai are excluded from every sitemap
       (TM _languageFlags inSitemap:false) while their pages are still
       generated (noindex + canonical to hi). */
    if (manifest.counts.sitemapUrls !== 11442) fail("G1 sitemap URLs: " + manifest.counts.sitemapUrls + ", expected 11442");
    else pass("G1 sitemap URLs: 11,442 (bho/mai excluded per TM _languageFlags)");
  } else {
    pass("G1 sitemap URLs (sample): " + manifest.counts.sitemapUrls);
  }
})();

/* ---------- G2/G3: sitemaps + robots ---------- */
(function () {
  var sitemaps = walk(DIR, ".xml").map(rel).filter(function (f) { return f !== "sitemap.xml"; });
  var missing = [];
  var totalUrls = 0;
  sitemaps.forEach(function (f) {
    var xml = fs.readFileSync(path.join(DIR, f), "utf8");
    var locs = xml.match(/<loc>([^<]+)<\/loc>/g) || [];
    totalUrls += locs.length;
    locs.forEach(function (l) {
      var url = l.replace(/<\/?loc>/g, "");
      if (url.indexOf(SEO_BASE) !== 0) { missing.push(f + ": loc outside SEO_BASE: " + url); return; }
      var p = url.slice(SEO_BASE.length);
      if (!fs.existsSync(path.join(DIR, p.replace(/^\//, ""), "index.html")))
        missing.push(f + ": no file for " + url);
    });
  });
  if (missing.length) fail("G2 sitemap URLs without a file (" + missing.length + "): " + missing.slice(0, 5).join("; "));
  else pass("G2 every sitemap URL has a file (" + totalUrls + " URLs in " + sitemaps.length + " per-language sitemaps)");

  var index = "";
  try { index = fs.readFileSync(path.join(DIR, "sitemap.xml"), "utf8"); } catch (e) { fail("G3 sitemap.xml index missing"); }
  var listed = (index.match(/sitemap-[a-z]+\.xml/g) || []).sort();
  var present = sitemaps.map(function (f) { return path.basename(f); }).sort();
  if (JSON.stringify(listed) !== JSON.stringify(present))
    fail("G3 sitemap index lists [" + listed.join(", ") + "] but files present are [" + present.join(", ") + "]");
  else pass("G3 sitemap.xml index lists exactly the " + present.length + " per-language sitemaps");

  var robots = "";
  try { robots = fs.readFileSync(path.join(DIR, "robots.txt"), "utf8"); } catch (e) { fail("G3 robots.txt missing"); }
  if (robots.indexOf("Sitemap: " + SEO_BASE + "/sitemap.xml") === -1)
    fail("G3 robots.txt does not point at " + SEO_BASE + "/sitemap.xml");
  else pass("G3 robots.txt present, points at " + SEO_BASE + "/sitemap.xml");
})();

/* ---------- G4–G6, G8: per-page structural checks ---------- */
(function () {
  var thirdParty = [], h1Bad = [], hreflangBad = [], canonBad = [], ldBad = [],
      localMissing = [], hashHref = [], aliasBad = [];
  var aliasByPath = {};
  (manifest.aliases || []).forEach(function (a) { aliasByPath[a.path] = a; });
  htmlFiles.forEach(function (f) {
    var html = fs.readFileSync(f, "utf8");
    var r = rel(f);

    /* G4: third-party resource references (HTML only). Canonical and
       hreflang links are absolute https by design — they are SEO signals,
       not resources, so they are excluded. */
    var res = html.match(/<script[^>]*src\s*=\s*"https?:[^"]*"/gi) || [];
    res = res.concat(html.match(/<img[^>]*src\s*=\s*"https?:[^"]*"/gi) || []);
    var linkTags = html.match(/<link[^>]*>/gi) || [];
    linkTags.forEach(function (tag) {
      if (/rel="(canonical|alternate)"/.test(tag)) return;
      if (/href\s*=\s*"https?:/.test(tag)) res.push(tag);
    });
    res = res.concat(html.match(/url\(\s*https?:[^)]*\)/gi) || []);
    res = res.concat(html.match(/@import\s+["']https?:[^"']*["']/gi) || []);
    if (res.length) thirdParty.push(r + ": " + res.slice(0, 3).join(" | "));

    /* G5: the SHOWN view (per manifest) must contain exactly one <h1>
       with the expected text; every other view must be hidden. The shell
       carries all 9 views, so a raw <h1> count is meaningless. */
    var rec = manifest.pages.filter(function (p) { return p.file === r; })[0];
    if (!rec) h1Bad.push(r + ": no manifest record");
    else {
      var shown = extractView(html, rec.view);
      if (!shown) h1Bad.push(r + ": shown view #" + rec.view + " not found");
      else {
        var h1m = shown.match(/<h1[^>]*>([\s\S]*?)<\/h1>/g) || [];
        if (h1m.length !== 1) h1Bad.push(r + ": " + h1m.length + " <h1> in shown view #" + rec.view);
        else {
          var text = h1m[0].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
            .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
            .replace(/&quot;/g, '"').replace(/&#39;/g, "'");
          if (text !== rec.h1) h1Bad.push(r + ': shown h1 "' + text + '", expected "' + rec.h1 + '"');
        }
      }
      ALL_VIEWS.forEach(function (v) {
        if (v === rec.view) return;
        var tag = html.match(new RegExp('<div id="' + v + '"[^>]*>'));
        if (!tag) h1Bad.push(r + ": view #" + v + " missing");
        else if (tag[0].indexOf("hidden") === -1) h1Bad.push(r + ": view #" + v + " is not hidden");
      });
      var shownTag = html.match(new RegExp('<div id="' + rec.view + '"[^>]*>'));
      if (shownTag && shownTag[0].indexOf("hidden") > -1) h1Bad.push(r + ": shown view #" + rec.view + " is hidden");
    }
    var hl = (html.match(/<link rel="alternate" hreflang="/g) || []).length;
    if (hl !== 23) hreflangBad.push(r + ": " + hl + " hreflang links");
    var cm = html.match(/<link rel="canonical" href="([^"]+)"[^>]*\/>/);
    if (!cm) canonBad.push(r + ": no canonical");
    var ldM = html.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/);
    if (!ldM) ldBad.push(r + ": no JSON-LD");
    else {
      try {
        var obj = JSON.parse(ldM[1]);
        if (!obj["@type"] || !obj.url) ldBad.push(r + ": JSON-LD missing @type/url");
        else if (cm && obj.url !== cm[1]) ldBad.push(r + ": JSON-LD url != canonical");
      } catch (e) { ldBad.push(r + ": JSON-LD does not parse: " + e.message); }
    }
    var alias = aliasByPath["/" + path.dirname(r) + "/"] ||
      aliasByPath["/" + r.replace(/\/index\.html$/, "/")];
    if (alias && cm && cm[1] !== alias.canonical)
      aliasBad.push(r + ": canonical " + cm[1] + ", expected " + alias.canonical);

    /* G6: local asset refs resolve. */
    var refs = [];
    var m;
    var re = /(?:src|href)="(\/[^"]*)"/g;
    while ((m = re.exec(html)) !== null) refs.push(m[1]);
    refs.forEach(function (ref) {
      /* Internal absolute refs must stay under the base path: href="/how/"
         escapes the project site (Support re-click blank-page bug). */
      if (BASE && ref !== BASE && ref.indexOf(BASE + "/") !== 0 && ref.indexOf("//") !== 0) {
        localMissing.push(r + ": ref escapes base " + ref); return;
      }
      var local = ref.slice((BASE || "").length).replace(/^\//, "");
      if (!local) return;
      if (!fs.existsSync(path.join(DIR, local))) localMissing.push(r + ": missing " + ref);
    });

    /* G8: no legacy hash hrefs left. */
    if (/href="#\//.test(html)) hashHref.push(r);
  });
  if (thirdParty.length) fail("G4 third-party resource refs in generated HTML (" + thirdParty.length + " pages): " + thirdParty.slice(0, 3).join("; "));
  else pass("G4 zero third-party resource references in " + htmlFiles.length + " generated pages (HTML scan)");
  if (h1Bad.length) fail("G5 h1: " + h1Bad.slice(0, 5).join("; "));
  else pass("G5 exactly one <h1> in the shown view on every page (other views hidden), text matches the manifest");
  if (hreflangBad.length) fail("G5 hreflang count: " + hreflangBad.slice(0, 5).join("; "));
  else pass("G5 23 hreflang links (22 + x-default) on every page");
  if (canonBad.length) fail("G5 canonical: " + canonBad.slice(0, 5).join("; "));
  else pass("G5 canonical present on every page");
  if (ldBad.length) fail("G5 JSON-LD: " + ldBad.slice(0, 5).join("; "));
  else pass("G5 JSON-LD parses on every page and its url equals the canonical");
  if (aliasBad.length) fail("G5 alias canonical: " + aliasBad.join("; "));
  else pass("G5 alias canonicals point at the real tool (" + (manifest.aliases || []).length + " alias pages)");
  if (localMissing.length) fail("G6 local asset refs without a file (" + localMissing.length + "): " + localMissing.slice(0, 5).join("; "));
  else pass("G6 every local asset reference resolves to a file in the output dir");
  if (hashHref.length) fail("G8 legacy hash hrefs remain in " + hashHref.length + " pages: " + hashHref.slice(0, 5).join(", "));
  else pass("G8 no legacy href=\"#/…\" links in generated pages (all path-form)");
})();

/* ---------- G7: vendor hashes ---------- */
(function () {
  var hashes;
  try { hashes = JSON.parse(fs.readFileSync(HASHES_FILE, "utf8")); }
  catch (e) { note("G7 skipped: no vendor-hashes.json (" + e.message + ")"); return; }
  var checked = 0, bad = [], missing = [];
  Object.keys(hashes.files || {}).forEach(function (relPath) {
    if (relPath.indexOf("vendor/") !== 0 && relPath.indexOf("fonts/") !== 0) return;
    if (relPath === "fonts/fonts.css") return; /* generated file: hash recorded for provenance, path differs */
    var p = path.join(DIR, "assets", relPath);
    if (!fs.existsSync(p)) { missing.push(relPath); return; }
    checked++;
    if (sha256File(p) !== hashes.files[relPath].sha256) bad.push(relPath);
  });
  if (missing.length) fail("G7 vendor files missing from output (" + missing.length + "): " + missing.slice(0, 5).join(", "));
  else if (bad.length) fail("G7 vendor hash mismatch (" + bad.length + "): " + bad.join(", "));
  else if (!checked) note("G7 skipped: no vendor files in output (run prerender with --vendor-dir)");
  else pass("G7 vendor hashes match (" + checked + " files: vendor/* + fonts/*.woff2)");
})();

/* ---------- G10: bho/mai flags (TM _languageFlags) ---------- */
(function () {
  /* Flagged languages + their canonical target, from the TM when readable
     (same source the generator uses), else from the manifest's
     excludedFromSitemap list, else the known flagged pair. */
  var flags = null;
  try {
    var tm = require("./tm-assemble.js").assembleTM(ROOT);
    if (tm && tm._languageFlags) flags = tm._languageFlags;
  } catch (e) { /* fall through to the manifest / hardcoded fallbacks */ }
  var flaggedLangs, canonTo = {};
  if (flags) {
    flaggedLangs = Object.keys(flags).filter(function (l) { return flags[l].noindex; });
    flaggedLangs.forEach(function (l) { canonTo[l] = flags[l].canonicalTo || "hi"; });
  } else if (manifest.excludedFromSitemap && manifest.excludedFromSitemap.length) {
    flaggedLangs = manifest.excludedFromSitemap;
    flaggedLangs.forEach(function (l) { canonTo[l] = "hi"; });
  } else {
    flaggedLangs = ["bho", "mai"];
    flaggedLangs.forEach(function (l) { canonTo[l] = "hi"; });
  }
  var aliasByPath = {};
  (manifest.aliases || []).forEach(function (a) { aliasByPath[a.path] = a; });
  var flaggedPages = manifest.pages.filter(function (p) { return flaggedLangs.indexOf(p.lang) > -1; });
  if (!flaggedPages.length) {
    pass("G10 bho/mai flags: no " + flaggedLangs.join("/") + " pages in this build (" + manifest.mode + " mode) — nothing to check");
    return;
  }
  var noindexBad = [], canonBad = [];
  flaggedPages.forEach(function (p) {
    var html;
    try { html = fs.readFileSync(path.join(DIR, p.file), "utf8"); }
    catch (e) { noindexBad.push(p.path + ": file unreadable"); return; }
    /* (a) noindex robots meta. */
    if (html.indexOf('<meta name="robots" content="noindex"') === -1)
      noindexBad.push(p.path + ": no noindex robots meta");
    /* (b) canonical == the corresponding hi page: same path with the
       language segment swapped to the flag's canonicalTo; for an alias
       page the hi version of the REAL tool it resolves to. */
    var cm = html.match(/<link rel="canonical" href="([^"]+)"[^>]*\/>/);
    var seg = p.path.split("/").filter(Boolean);
    seg[0] = canonTo[p.lang];
    var alias = aliasByPath[p.path];
    if (alias && seg[0] === "hi" && seg[1] === "tools" && seg[2]) seg[2] = alias.resolvesTo;
    var expected = SEO_BASE + "/" + seg.join("/") + "/";
    if (!cm) canonBad.push(p.path + ": no canonical");
    else if (cm[1] !== expected) canonBad.push(p.path + ": canonical " + cm[1] + ", expected " + expected);
  });
  /* (c) zero flagged-language URLs in any sitemap file (index or
     per-language), and no per-language sitemap file for them at all. */
  var sitemapBad = [];
  flaggedLangs.forEach(function (l) {
    if (fs.existsSync(path.join(DIR, "sitemap-" + l + ".xml")))
      sitemapBad.push("sitemap-" + l + ".xml exists");
  });
  walk(DIR, ".xml").forEach(function (f) {
    var xml = fs.readFileSync(f, "utf8");
    flaggedLangs.forEach(function (l) {
      var re = new RegExp("<loc>" + SEO_BASE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "/" + l + "/");
      if (re.test(xml)) sitemapBad.push(rel(f) + ": contains a /" + l + "/ URL");
    });
  });
  if (noindexBad.length) fail("G10 noindex: " + noindexBad.length + " flagged pages lack the noindex meta: " + noindexBad.slice(0, 5).join("; "));
  else pass("G10 noindex: all " + flaggedPages.length + " " + flaggedLangs.join("/") + " pages carry <meta name=\"robots\" content=\"noindex\">");
  if (canonBad.length) fail("G10 canonical: " + canonBad.length + " flagged pages: " + canonBad.slice(0, 5).join("; "));
  else pass("G10 canonical: all " + flaggedPages.length + " " + flaggedLangs.join("/") + " pages canonicalise to the corresponding hi page");
  if (sitemapBad.length) fail("G10 sitemap: " + sitemapBad.join("; "));
  else pass("G10 sitemap: zero " + flaggedLangs.join("/") + " URLs in any sitemap file");
})();

/* ---------- G9: all 31 OCR languages present ---------- */
/* Source of truth: the LANGS selector in assets/js/tools/leap-ocr.js
   (the 31 languages the OCR tool offers). The build must host every one
   as assets/ocr/<lang>.traineddata.gz — otherwise that language 404s at
   tool-use time (leap-ocr.js langPath is local). Files are fetched at
   build time by scripts/fetch-vendor.js and copied by prerender.js with
   --vendor-dir; they are never committed to the repo. */
(function () {
  var ocrDir = path.join(DIR, "assets", "ocr");
  if (!fs.existsSync(ocrDir)) {
    note("G9 skipped: no assets/ocr/ in output (run prerender with --vendor-dir after fetch-vendor.js)");
    return;
  }
  var leapSrc = "";
  try { leapSrc = fs.readFileSync(path.join(ROOT, "assets/js/tools/leap-ocr.js"), "utf8"); }
  catch (e) { fail("G9 cannot read assets/js/tools/leap-ocr.js (" + e.message + ")"); return; }
  var block = leapSrc.match(/var LANGS=\[([\s\S]*?)\];/);
  if (!block) { fail("G9 cannot parse the LANGS selector in assets/js/tools/leap-ocr.js"); return; }
  var langs = [];
  var re = /\["([a-z_]+)",/g, m;
  while ((m = re.exec(block[1])) !== null) langs.push(m[1]);
  if (langs.length !== 31) {
    fail("G9 LANGS selector in leap-ocr.js lists " + langs.length + " languages, expected 31");
    return;
  }
  var hashes = {};
  try { hashes = JSON.parse(fs.readFileSync(HASHES_FILE, "utf8")).files || {}; }
  catch (e) { /* no hashes file: presence + size only */ }
  var MIN_BYTES = 100 * 1024; /* smallest _int traineddata is several hundred KiB; a stub/empty file fails here */
  var missing = [], tiny = [], badHash = [], hashChecked = 0;
  langs.forEach(function (code) {
    var relPath = "ocr/" + code + ".traineddata.gz";
    var p = path.join(ocrDir, code + ".traineddata.gz");
    if (!fs.existsSync(p)) { missing.push(code); return; }
    var size = fs.statSync(p).size;
    if (size < MIN_BYTES) { tiny.push(code + " (" + size + " B)"); return; }
    if (hashes[relPath]) {
      hashChecked++;
      if (sha256File(p) !== hashes[relPath].sha256) badHash.push(code);
    }
  });
  if (missing.length) fail("G9 OCR languages missing from output (" + missing.length + "): " + missing.slice(0, 8).join(", "));
  else if (tiny.length) fail("G9 OCR language files suspiciously small (< 100 KiB): " + tiny.join(", "));
  else if (badHash.length) fail("G9 OCR language hash mismatch: " + badHash.join(", "));
  else pass("G9 all 31 OCR languages present in assets/ocr/ (" + langs.length + " files, each >= 100 KiB" +
    (hashChecked ? ", " + hashChecked + " SHA-256 checked against vendor-hashes.json" : ", no hashes recorded yet") + ")");
})();

/* ---------- G11/G12 shared inputs: TM + how-steps model ---------- */
/* The blocking full-run finding (§0 of the full-run report) was that no
   gate checked translated content, so 12,696 pages shipped with English
   descs past 18/18 passing gates. G11 closes that hole for the TM-fed
   elements; G12 (2026-12-12 how-fix) checks the how section is not
   only present and translated but semantically the right template.
   Both read the same files the generator reads:
   data/i18n/tm/*.json (assembled in memory), data/i18n/how-mapping.json (slug ->
   template ID | "no-how") and data/i18n/how-templates.json (English
   sub-template steps). Alias pages use the RESOLVED real tool's
   strings (the TM has no alias entries); title/h1 stay alias-specific
   and are not checked here (G5 covers the h1). The generator
   HTML-escapes every string (prerender.js esc(): & < > " '), so the
   gates decode those five entities before comparing. */
var howModel = (function () {
  var model = { tm: null, mapping: null, subEn: null, error: null };
  try {
    model.tm = require("./tm-assemble.js").assembleTM(ROOT);
    var mappingFile = JSON.parse(fs.readFileSync(path.join(ROOT, "data/i18n/how-mapping.json"), "utf8"));
    var templatesFile = JSON.parse(fs.readFileSync(path.join(ROOT, "data/i18n/how-templates.json"), "utf8"));
    model.mapping = {};
    Object.keys(mappingFile).forEach(function (k) {
      if (k !== "_meta") model.mapping[k] = mappingFile[k];
    });
    model.subEn = {};
    Object.keys(templatesFile.subTemplates || {}).forEach(function (id) {
      model.subEn[id] = templatesFile.subTemplates[id].steps;
    });
  } catch (e) { model.error = e.message; }
  return model;
})();
/* Generic English steps for category-template tools — verbatim, the
   same text prerender.js / scale.js render. */
var HOW_GENERIC_EN = [
  "Drop a file or type — everything is read locally, in this tab.",
  "Results update as you work. No upload wait, no “loading tool…” screen.",
  "Take the result with you. Nothing is kept on any server — there isn’t one."
];
/* Inverse of prerender.js esc(). Single-pass replace so a literal
   "&amp;quot;" in a translation decodes to "&quot;", not to a quote. */
function unesc(s) {
  return String(s).replace(/&(amp|lt|gt|quot|#39);/g, function (m, e) {
    return { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'" }[e];
  });
}
/* The 3 step <p> texts inside #toolSteps, in order, or null when the
   section is absent. Depth-counts the <div>s from the container's open
   tag (same technique as extractView) so steps from any other view can
   never leak in. */
function extractSteps(html) {
  var start = html.indexOf('<div class="steps" id="toolSteps">');
  if (start === -1) return null;
  var openEnd = html.indexOf(">", start);
  if (openEnd === -1) return null;
  var depth = 1, i = openEnd + 1, end = -1;
  while (i < html.length) {
    var nextOpen = html.indexOf("<div", i);
    var nextClose = html.indexOf("</div>", i);
    if (nextClose === -1) break;
    if (nextOpen !== -1 && nextOpen < nextClose) { depth++; i = nextOpen + 4; }
    else { depth--; if (depth === 0) { end = nextClose + 6; break; } i = nextClose + 6; }
  }
  if (end === -1) return null;
  var steps = [], m;
  var re = /<div class="step"><b>[\s\S]*?<\/b><p>([\s\S]*?)<\/p><\/div>/g;
  while ((m = re.exec(html.slice(start, end))) !== null) steps.push(unesc(m[1]));
  return steps;
}
/* Expected how-steps for a real tool in a language: null for "no-how"
   (section must be absent), the 3 steps otherwise, or undefined when
   the model cannot answer (unmapped tool / TM template missing) —
   callers fail the page rather than guessing. English rules: the
   English sub-template steps, else the generic English steps. */
function expectedHow(realSlug, lang) {
  var tpl = howModel.mapping && howModel.mapping[realSlug];
  if (!tpl) return undefined;
  if (tpl === "no-how") return null;
  if (lang === "en") return howModel.subEn[tpl] || HOW_GENERIC_EN;
  var entry = howModel.tm && howModel.tm.templates &&
    howModel.tm.templates[tpl] && howModel.tm.templates[tpl][lang];
  return (entry && Array.isArray(entry.steps) && entry.steps.length === 3)
    ? entry.steps : undefined;
}
function aliasResolver() {
  var aliasByPath = {};
  (manifest.aliases || []).forEach(function (a) { aliasByPath[a.path] = a.resolvesTo; });
  return aliasByPath;
}

/* ---------- G11: TM text in every non-English tool page ---------- */
/* For every non-English generated tool page on disk, check the four
   TM-fed elements against the TM: #toolDesc, meta description, the 3
   how-steps (the mapped template's TM steps; #toolSteps absent for
   "no-how" tools) and #freeLine. English pages are skipped: they keep
   the registry English text by design (G12 covers their how section).
   Cost: one read + a few regexes per non-English tool page (11,739 in
   a full build); the whole gate runs in a few seconds. */
(function () {
  if (howModel.error) { fail("G11 cannot read the TM / how-steps model (" + howModel.error + ")"); return; }
  var tm = howModel.tm;
  var aliasByPath = aliasResolver();
  var toolPages = manifest.pages.filter(function (p) { return p.type === "tool" && p.lang !== "en"; });
  if (!toolPages.length) {
    note("G11 skipped: no non-English tool pages in this build (" + manifest.mode + " mode)");
    return;
  }
  var bad = [], checked = 0, langsSeen = {};
  toolPages.forEach(function (p) {
    var realSlug = aliasByPath[p.path] || p.id;
    var entry = tm[realSlug] && tm[realSlug][p.lang];
    if (!entry || !entry.desc) {
      bad.push(p.path + ": no TM desc for " + realSlug + "/" + p.lang + " — page would fall back to English");
      return;
    }
    var wantHow = expectedHow(realSlug, p.lang);
    if (wantHow === undefined) {
      bad.push(p.path + ": no mapped TM how-template for " + realSlug + "/" + p.lang +
        " (mapping: " + (howModel.mapping[realSlug] || "unmapped") + ")");
      return;
    }
    var isHttp = realSlug === "http-client";
    var privacy = isHttp
      ? (tm.privacyLines && tm.privacyLines.httpClient && tm.privacyLines.httpClient[p.lang] && tm.privacyLines.httpClient[p.lang].text)
      : entry.privacy;
    if (!privacy) {
      bad.push(p.path + ": no TM privacy line for " + realSlug + "/" + p.lang);
      return;
    }
    var html;
    try { html = fs.readFileSync(path.join(DIR, p.file), "utf8"); }
    catch (e) { bad.push(p.path + ": file unreadable"); return; }
    var errs = [];
    /* (a) #toolDesc == TM desc. */
    var dm = html.match(/<p id="toolDesc">([\s\S]*?)<\/p>/);
    if (!dm) errs.push("#toolDesc missing");
    else if (unesc(dm[1]) !== entry.desc)
      errs.push('#toolDesc "' + unesc(dm[1]).slice(0, 60) + '" != TM "' + entry.desc.slice(0, 60) + '"');
    /* (b) meta description == TM desc + " " + privacy (with exactly one
       trailing period — TM privacy lines already end with . / 。, so the
       generator appends "." only when the line lacks sentence
       punctuation; see scale.js updateSEO) — except http-client, which
       is the TM desc alone (no freeLine suffix). */
    var mm = html.match(/<meta name="description" content="([^"]*)" \/>/);
    var wantMeta = isHttp ? entry.desc : entry.desc + " " + (/[.!?。؟]$/.test(privacy) ? privacy : privacy + ".");
    if (!mm) errs.push("meta description missing");
    else if (unesc(mm[1]) !== wantMeta)
      errs.push('meta "' + unesc(mm[1]).slice(0, 60) + '" != TM "' + wantMeta.slice(0, 60) + '"');
    /* (c) the how section == the mapped template's TM steps, in order —
       or absent entirely for "no-how" tools. */
    var steps = extractSteps(html);
    if (wantHow === null) {
      if (steps !== null || html.indexOf('id="toolSteps"') > -1)
        errs.push('#toolSteps present on a "no-how" tool');
    } else if (!steps) errs.push("#toolSteps missing");
    else if (steps.length !== 3) errs.push("#toolSteps has " + steps.length + " steps, expected 3");
    else steps.forEach(function (s, i) {
      if (s !== (wantHow[i] || ""))
        errs.push("how[" + i + '] "' + s.slice(0, 50) + '" != TM template "' + String(wantHow[i] || "").slice(0, 50) + '"');
    });
    /* (d) #freeLine == the TM privacy line (http-client: the special line). */
    var fm = html.match(/<span id="freeLine">([\s\S]*?)<\/span>/);
    if (!fm) errs.push("#freeLine missing");
    else if (unesc(fm[1]) !== privacy)
      errs.push('#freeLine "' + unesc(fm[1]).slice(0, 60) + '" != TM "' + privacy.slice(0, 60) + '"');
    if (errs.length) bad.push(p.path + ": " + errs.join("; "));
    else { checked++; langsSeen[p.lang] = true; }
  });
  if (bad.length)
    fail("G11 TM text mismatch on " + bad.length + " of " + toolPages.length + " non-English tool pages: " + bad.slice(0, 5).join(" || "));
  else
    pass("G11 TM text on all " + checked + " non-English tool pages (" + Object.keys(langsSeen).length + " languages: " + Object.keys(langsSeen).sort().join(", ") + "): #toolDesc, meta description, mapped-template how-steps (absent for no-how) and #freeLine all equal the TM");
})();

/* ---------- G12: semantic how correctness (2026-12-12 how-fix) ---------- */
/* G11 proves the how text equals the mapped template in non-English
   pages; G12 proves the mapping is actually honoured semantically on
   every generated tool page, English included:
     (a) text-output tools (text-in-text-out / file-in-text-out / scan)
         carry no image/PDF how text — the forbidden English strings,
         or in other languages any step string of the TM images /
         social / pdf templates (the templates those tools wrongly
         carried before the fix). How section only, via extractSteps.
     (b) "no-how" tools have #toolSteps absent from the static HTML.
     (c) the 78 changed tools (sub-template or no-how) show exactly the
         resolved steps, English rules applied for en.
   Refinement (2026-12-12, same day): take-photo split out of record
   for webcam-photo, record step 2 reworded, generate-from-content
   split out of generate-from-options for the 4 content-input
   generators. G12 additionally asserts:
     (d) template identity for the 17 touched tools against the
         hardcoded TOUCHED map below (webcam-photo -> take-photo; the
         3 recorders -> record; qr/barcode/placeholder/OG ->
         generate-from-content; the 9 no-input generators ->
         generate-from-options), independent of how-mapping.json, so
         a mapping drift fails here even if (c) passes against the
         drifted mapping; in a full build each touched tool must also
         be seen in all 22 languages. Step equality for all 17 in
         every language is already (c) — all 17 are sub-template
         tools, so (c) compares their pages to the resolved steps.
     (e) the resolved take-photo 3-step sequence (full sequence, not
         single steps — "Download the image." is also text-in-image-
         out's step 3) appears on webcam-photo pages only. While the
         TM has no take-photo entry for a language (pre-merge), that
         language's sequence check is skipped: webcam-photo's pages
         already fail (c) as unresolvable, so nothing passes silently.
     (f) the OLD record step 2 appears on no tool page (whole page,
         raw or HTML-escaped form). The 21 translations are hardcoded
         from the pre-refinement TM: after the merge the TM record
         template carries the NEW step 2, so deriving "old" from the
         TM would forbid the correct new text.
     (g) font-pairing specifically has no #toolSteps (also covered
         by (b); named here because the refinement touched its
         Arabic name/desc, which are not G12's concern).
   Alias pages resolve to the real tool, as everywhere else. A build
   from before the how-fix fails (a)-(c); a pre-refinement build
   fails (d)-(f) on the touched tools' pages. */
(function () {
  if (howModel.error) { fail("G12 cannot read the TM / how-steps model (" + howModel.error + ")"); return; }
  var aliasByPath = aliasResolver();
  var TEXT_OUTPUT = { "text-in-text-out": true, "file-in-text-out": true, "scan": true };
  var FORBIDDEN_EN = ["Drag your image", "Drag your photo",
    "Download the finished image", "Download the finished PDF"];
  /* (d) the 17 refinement-touched tools and their expected template. */
  var TOUCHED = {
    "webcam-photo": "take-photo",
    "voice-recorder": "record", "webcam-recorder": "record",
    "screen-recorder": "record",
    "qr-generator": "generate-from-content",
    "barcode-generator": "generate-from-content",
    "placeholder-image": "generate-from-content",
    "og-image-maker": "generate-from-content",
    "pattern-generator": "generate-from-options",
    "mesh-gradient-generator": "generate-from-options",
    "noise-texture-generator": "generate-from-options",
    "frequency-sweep": "generate-from-options",
    "binaural-beats": "generate-from-options",
    "dtmf-generator": "generate-from-options",
    "tone-generator": "generate-from-options",
    "noise-generator": "generate-from-options",
    "lorem-ipsum": "generate-from-options"
  };
  /* (f) OLD record step 2 per language, hardcoded from the
     pre-refinement TM (see the section comment for why). */
  var OLD_RECORD_STEP2 = {
    "en": "Record, or take the photo.",
    "ar": "سجّل، أو التقط الصورة.",
    "bho": "रिकॉर्ड करीं, भा फोटो लीं।",
    "bn": "রেকর্ড করুন, অথবা ছবি তুলুন।",
    "de": "Nehmen Sie auf oder machen Sie das Foto.",
    "es": "Graba, o haz la foto.",
    "fr": "Enregistrez, ou prenez la photo.",
    "hi": "रिकॉर्ड करें, या फ़ोटो लें।",
    "id": "Rekam, atau ambil foto.",
    "ja": "録音・録画するか、写真を撮ってください。",
    "kn": "ರೆಕಾರ್ಡ್ ಮಾಡಿ, ಅಥವಾ ಫೋಟೋ ತೆಗೆದುಕೊಳ್ಳಿ.",
    "ko": "녹음·녹화하거나 사진을 찍으세요.",
    "mai": "रिकॉर्ड करू, वा फोटो लिअ।",
    "nl": "Neem op, of maak de foto.",
    "pl": "Nagrywaj lub zrób zdjęcie.",
    "pt": "Grave ou tire a foto.",
    "ru": "Запишите или сделайте фото.",
    "ta": "பதிவு செய்க, அல்லது புகைப்படம் எடுக்கவும்.",
    "te": "రికార్డ్ చేయండి, లేదా ఫోటో తీయండి.",
    "ur": "ریکارڈ کریں، یا تصویر لیں۔",
    "vi": "Ghi lại, hoặc chụp ảnh.",
    "zh": "录制，或拍照。"
  };
  /* Mirror of prerender.js esc(), for whole-page string searches. */
  function escHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  /* (e) resolved take-photo sequence per language (null = TM entry
     not merged yet, sequence check skipped for that language). */
  var takePhotoSeq = {};
  function takePhotoFor(lang) {
    if (lang in takePhotoSeq) return takePhotoSeq[lang];
    var steps = expectedHow("webcam-photo", lang);
    takePhotoSeq[lang] = (steps && steps.length === 3) ? steps.join("\n") : null;
    return takePhotoSeq[lang];
  }
  var toolPages = manifest.pages.filter(function (p) { return p.type === "tool"; });
  if (!toolPages.length) {
    note("G12 skipped: no tool pages in this build (" + manifest.mode + " mode)");
    return;
  }
  /* Forbidden step strings per language, from the TM templates the
     text-output tools used to inherit. English uses the fixed list
     above (the TM has no English entries). */
  var forbiddenByLang = { en: FORBIDDEN_EN };
  function forbiddenFor(lang) {
    if (forbiddenByLang[lang]) return forbiddenByLang[lang];
    var out = [];
    ["images", "social", "pdf"].forEach(function (tpl) {
      var entry = howModel.tm.templates && howModel.tm.templates[tpl] &&
        howModel.tm.templates[tpl][lang];
      if (entry && Array.isArray(entry.steps))
        entry.steps.forEach(function (s) { if (s && out.indexOf(s) === -1) out.push(s); });
    });
    forbiddenByLang[lang] = out;
    return out;
  }
  var bad = [], badBySlug = {}, textOut = 0, noHow = 0, changed = 0, langsSeen = {};
  var touchedPages = 0, takePhotoChecked = 0, touchedSeen = {};
  function badEntry(slug, msg) {
    bad.push(msg);
    badBySlug[slug] = (badBySlug[slug] || 0) + 1;
  }
  /* (d) template identity, asserted against the model before any page
     is read: how-mapping.json must map each touched tool to exactly
     the expected template ID. */
  Object.keys(TOUCHED).forEach(function (slug) {
    if (howModel.mapping[slug] !== TOUCHED[slug])
      badEntry(slug, slug + ": mapped to " + (howModel.mapping[slug] || "nothing") +
        " in how-mapping.json, expected " + TOUCHED[slug] + " (template identity)");
  });
  toolPages.forEach(function (p) {
    var realSlug = aliasByPath[p.path] || p.id;
    var tpl = howModel.mapping[realSlug];
    if (!tpl) { badEntry(realSlug, p.path + ": " + realSlug + " is unmapped in how-mapping.json"); return; }
    var html;
    try { html = fs.readFileSync(path.join(DIR, p.file), "utf8"); }
    catch (e) { badEntry(realSlug, p.path + ": file unreadable"); return; }
    langsSeen[p.lang] = true;
    if (TOUCHED[realSlug]) {
      touchedPages++;
      (touchedSeen[realSlug] = touchedSeen[realSlug] || {})[p.lang] = true;
    }
    var steps = extractSteps(html);
    var errs = [];
    /* (a) text-output tools: no image/PDF how text. */
    if (TEXT_OUTPUT[tpl]) {
      textOut++;
      if (!steps) errs.push("text-output tool (" + tpl + ") has no #toolSteps");
      else {
        var howText = steps.join("\n");
        var forbidden = forbiddenFor(p.lang);
        if (!forbidden.length)
          errs.push("no TM images/social/pdf steps for " + p.lang + " — cannot check forbidden how text");
        forbidden.forEach(function (f) {
          if (howText.indexOf(f) > -1)
            errs.push('how section contains forbidden "' + f.slice(0, 60) + '"');
        });
      }
    }
    /* (b) no-how tools: section absent. */
    if (tpl === "no-how") {
      noHow++;
      if (steps !== null || html.indexOf('id="toolSteps"') > -1)
        errs.push('#toolSteps present on a "no-how" tool');
    }
    /* (c) changed tools: exactly the resolved steps. */
    if (tpl === "no-how" || howModel.subEn[tpl]) {
      changed++;
      var want = expectedHow(realSlug, p.lang);
      if (want === undefined)
        errs.push("no resolved how-steps for " + realSlug + "/" + p.lang + " (template " + tpl + ")");
      else if (want === null) {
        if (steps !== null) errs.push("how section present, expected none (no-how)");
      } else if (!steps) errs.push("#toolSteps missing, expected the " + tpl + " steps");
      else if (steps.length !== 3) errs.push("#toolSteps has " + steps.length + " steps, expected 3");
      else steps.forEach(function (s, i) {
        if (s !== (want[i] || ""))
          errs.push("how[" + i + '] "' + s.slice(0, 50) + '" != resolved "' + String(want[i] || "").slice(0, 50) + '"');
      });
    }
    /* (e) take-photo sequence on webcam-photo pages only. */
    var tpSeq = takePhotoFor(p.lang);
    if (tpSeq && steps && steps.length === 3) {
      takePhotoChecked++;
      if (steps.join("\n") === tpSeq && realSlug !== "webcam-photo")
        errs.push("take-photo steps on a non-webcam-photo tool");
    }
    /* (f) old record step 2 on no tool page (whole page). */
    var oldStep2 = OLD_RECORD_STEP2[p.lang];
    if (oldStep2 && (html.indexOf(oldStep2) > -1 || html.indexOf(escHtml(oldStep2)) > -1))
      errs.push('old record step 2 "' + oldStep2.slice(0, 50) + '" still on page');
    /* (g) font-pairing: no How section. */
    if (realSlug === "font-pairing" &&
        (steps !== null || html.indexOf('id="toolSteps"') > -1))
      errs.push('font-pairing has #toolSteps, expected none (no-how)');
    if (errs.length) badEntry(realSlug, p.path + " (" + realSlug + " -> " + tpl + "): " + errs.join("; "));
  });
  /* (d) coverage: in a full build every touched tool appears in all
     22 languages (alias pages count via the resolved real tool). */
  if (manifest.mode === "full") {
    Object.keys(TOUCHED).forEach(function (slug) {
      var seen = Object.keys(touchedSeen[slug] || {}).length;
      if (seen !== 22)
        badEntry(slug, slug + ": seen in " + seen + " languages, expected 22 (template identity coverage)");
    });
  }
  if (bad.length) {
    var bySlug = Object.keys(badBySlug).sort().map(function (slug) {
      return slug + " x" + badBySlug[slug];
    }).join(", ");
    fail("G12 semantic how mismatch: " + bad.length + " problem(s) over " + toolPages.length +
      " tool pages [" + bySlug + "]: " + bad.slice(0, 5).join(" || "));
  } else
    pass("G12 semantic how correctness on all " + toolPages.length + " tool pages (" +
      Object.keys(langsSeen).length + " languages incl. English): " + textOut +
      " text-output pages carry no image/PDF how text, " + noHow +
      " no-how pages have no #toolSteps, " + changed +
      " changed-tool pages show exactly the resolved steps, " + touchedPages +
      " touched-tool pages match the expected template identity, take-photo " +
      "sequence checked exclusive on " + takePhotoChecked + " pages, old record " +
      "step 2 absent everywhere, font-pairing has no #toolSteps");
})();

/* ---------- G13: tool names (2026-12-12 names build) ---------- */
/* Every generated tool page, all 22 languages: h1#toolName, <title> and
   JSON-LD name equal the expected name — English registry name for en,
   data/i18n/names/<lang>.json otherwise (alias pages: the alias's own
   name). The name itself must obey the Latin rules in
   scripts/names-rules.js (shared with scripts/check-names.js), incl.
   parenthesized Latin abbreviations after local forms ("(VAT)").
   Directory rows on each language's tools page must equal, in order,
   the expected names of the 375 directory-listed real tools (English:
   real registry names, not titleize(slug) — 2026-12-12 pre-publish).
   Search-by-local/English-name is covered by the Playwright probe, not
   here. Fails on pre-names builds (word-dictionary names). */
(function () {
  var rules = require("./names-rules.js");
  var tools, directory, namesByLang = {}, cognatesByLang = {}, loadError = null;
  try {
    var toolsJson = JSON.parse(fs.readFileSync(path.join(ROOT, "data/tools.json"), "utf8"));
    tools = toolsJson.tools;
    directory = toolsJson.directory;
    rules.NON_LATIN_LANGS.concat(rules.LATIN_LANGS).forEach(function (lang) {
      var file = JSON.parse(fs.readFileSync(path.join(ROOT, "data/i18n/names/" + lang + ".json"), "utf8"));
      cognatesByLang[lang] = (file._meta && file._meta.cognates) || [];
      var map = {};
      Object.keys(file).forEach(function (k) {
        if (k !== "_meta" && file[k] && file[k].name) map[k] = file[k].name;
      });
      namesByLang[lang] = map;
    });
  } catch (e) { loadError = e.message; }
  if (loadError) { fail("G13 cannot read names files (" + loadError + ")"); return; }
  var toolBySlug = {};
  tools.forEach(function (t) { toolBySlug[t.slug] = t; });
  function expectedName(slug, lang) {
    if (lang === "en") return toolBySlug[slug] && toolBySlug[slug].name;
    return namesByLang[lang] && namesByLang[lang][slug];
  }
  var toolPages = manifest.pages.filter(function (p) { return p.type === "tool"; });
  if (!toolPages.length) {
    note("G13 skipped: no tool pages in this build (" + manifest.mode + " mode)");
    return;
  }
  var bad = [], checked = 0, langsSeen = {}, strictTotal = 0, latinTotal = 0;
  toolPages.forEach(function (p) {
    var want = expectedName(p.id, p.lang);
    if (!want) { bad.push(p.path + ": no expected name for " + p.id + "/" + p.lang); return; }
    var html;
    try { html = fs.readFileSync(path.join(DIR, p.file), "utf8"); }
    catch (e) { bad.push(p.path + ": file unreadable"); return; }
    var errs = [];
    var hm = html.match(/<h1 id="toolName">([\s\S]*?)<\/h1>/);
    if (!hm) errs.push("#toolName missing");
    else if (unesc(hm[1]) !== want)
      errs.push('#toolName "' + unesc(hm[1]).slice(0, 50) + '" != expected "' + want.slice(0, 50) + '"');
    var tm2 = html.match(/<title>([\s\S]*?)<\/title>/);
    if (!tm2) errs.push("<title> missing");
    else if (unesc(tm2[1]) !== want + " — PanKit")
      errs.push('<title> "' + unesc(tm2[1]).slice(0, 60) + '" != "' + (want + " — PanKit").slice(0, 60) + '"');
    var lm = html.match(/<script type="application\/ld\+json" id="ldjson">([\s\S]*?)<\/script>/);
    if (!lm) errs.push("JSON-LD missing");
    else {
      try {
        var ld = JSON.parse(lm[1]);
        if (ld.name !== want)
          errs.push('JSON-LD name "' + String(ld.name).slice(0, 50) + '" != expected "' + want.slice(0, 50) + '"');
      } catch (e) { errs.push("JSON-LD unparseable"); }
    }
    if (/[A-Za-z]/.test(want)) latinTotal++;
    if (rules.NON_LATIN_LANGS.indexOf(p.lang) > -1) {
      var badToks = rules.checkNonLatinName(want);
      if (badToks.length)
        errs.push("non-keep Latin " + JSON.stringify(badToks) + " in name " + JSON.stringify(want));
    } else if (p.lang !== "en") {
      var r = rules.checkLatinName(want, toolBySlug[p.id].name, cognatesByLang[p.lang]);
      if (r.fail)
        errs.push("name identical to English, composed only of non-cognate words: " + JSON.stringify(want));
      if (r.strict) strictTotal++;
      var badParen = rules.checkParenthesizedAbbrevs(want);
      if (badParen.length)
        errs.push("parenthesized abbreviation not keep/financial " + JSON.stringify(badParen) + " in name " + JSON.stringify(want));
    }
    if (errs.length) bad.push(p.path + ": " + errs.join("; "));
    else { checked++; langsSeen[p.lang] = true; }
  });
  /* Directory rows: the dr-name sequence on a language's tools page
     must equal, in order, the expected names of the directory-listed
     real tools (aliases excluded, as prerender renders them). English
     rows are the real registry names (locTitle returns TOOLMAP name
     since 2026-12-12 pre-publish) — titleize(slug) rows fail here. */
  var dirChecked = 0, dirPages = 0;
  var dirReal = (directory || []).filter(function (d) {
    return !(toolBySlug[d[0]] && toolBySlug[d[0]].aliasOf);
  });
  manifest.pages.filter(function (p) { return p.type === "page" && p.id === "tools"; })
    .forEach(function (p) {
      var html;
      try { html = fs.readFileSync(path.join(DIR, p.file), "utf8"); }
      catch (e) { bad.push(p.path + ": file unreadable"); return; }
      var rows = [], m, re = /<span class="dr-name">([\s\S]*?)<\/span>/g;
      while ((m = re.exec(html)) !== null) rows.push(unesc(m[1]));
      if (!rows.length) { bad.push(p.path + ": no directory rows (dr-name) found"); return; }
      if (rows.length !== dirReal.length) {
        bad.push(p.path + ": directory row count " + rows.length +
          " != expected " + dirReal.length + " real tools");
        return;
      }
      var mismatches = [];
      dirReal.forEach(function (d, i) {
        var wantRow = expectedName(d[0], p.lang);
        if (!wantRow) mismatches.push(d[0] + ": no expected " + p.lang + " name");
        else if (rows[i] !== wantRow)
          mismatches.push("row " + i + " " + d[0] + ": " + JSON.stringify(rows[i]) +
            " != expected " + JSON.stringify(wantRow));
      });
      if (mismatches.length)
        bad.push(p.path + ": directory rows mismatch (" + mismatches.length +
          "/" + dirReal.length + "): " + mismatches.slice(0, 5).join("; "));
      else { dirChecked += rows.length; dirPages++; }
    });
  if (bad.length)
    fail("G13 tool-name mismatch: " + bad.length + " problem(s) over " + toolPages.length +
      " tool pages: " + bad.slice(0, 5).join(" || "));
  else
    pass("G13 tool names on all " + checked + " tool pages (" +
      Object.keys(langsSeen).length + " languages incl. English): h1/title/JSON-LD " +
      "equal the names files, Latin rules clean (" + latinTotal +
      " names contain Latin, all keep-list/cognate), " + dirChecked +
      " directory rows exact on " + dirPages + " tools pages (" +
      dirReal.length + " real tools each, English = real registry names)" +
      (strictTotal ? "; " + strictTotal + " Latin-script names identical to English with a non-cognate word (info)" : ""));
})();

/* ---------- G14: Phase 4 hashed assets + precache integrity ----------
   cache.addAll() fails the whole SW install if any precached URL
   404s, and hashed filenames are only safe if every reference was
   rewritten — so prove: (a) manifest asset map is truthful (hashed
   file exists, filename hash == content SHA-256 prefix, plain alias
   byte-identical); (b) every SW CORE/OPTIONAL/WARM entry in the
   generated dist/sw.js exists in dist and matches the manifest lists;
   (c) every generated page AND 404.html references only hashed
   JS/CSS, every external script carries defer, hashed refs resolve
   and hash-match, and 404.html has zero third-party resource refs;
   (d) runtime-constructed paths exist in dist: dynamic vendor engines,
   i18n JSON slices for every non-English language, manifest icons,
   fonts.css url() targets. */
(function () {
  var assets = manifest.assets || {};
  var assetKeys = Object.keys(assets);
  if (!assetKeys.length) {
    fail("G14 manifest has no hashed assets (Phase 4 prerender required)");
    return;
  }
  var bad = [];
  assetKeys.forEach(function (rel) {
    var a = assets[rel];
    var hp = path.join(DIR, a.hashed), pp = path.join(DIR, rel);
    if (!fs.existsSync(hp)) { bad.push("hashed missing: " + a.hashed); return; }
    if (!fs.existsSync(pp)) { bad.push("plain alias missing: " + rel); return; }
    var sha = sha256File(hp);
    if (sha !== a.sha256) bad.push("manifest sha mismatch: " + rel);
    if (a.hashed.indexOf("." + sha.slice(0, 12) + ".") === -1)
      bad.push("filename hash != content hash: " + a.hashed);
    if (sha256File(pp) !== sha) bad.push("plain alias differs from hashed: " + rel);
    if (fs.statSync(hp).size !== a.bytes) bad.push("manifest bytes mismatch: " + rel);
  });
  if (bad.length) fail("G14 hashed asset map: " + bad.slice(0, 5).join("; "));
  else pass("G14 hashed asset map truthful (" + assetKeys.length +
    " assets: hashed file + plain alias byte-identical, filename = SHA-256 prefix)");

  /* (b) generated sw.js lists */
  var sw = "";
  try { sw = fs.readFileSync(path.join(DIR, "sw.js"), "utf8"); }
  catch (e) { fail("G14 dist/sw.js missing"); return; }
  var swBad = [];
  if (sw.indexOf('"pankit-v8"') === -1) swBad.push("CACHE_VERSION is not pankit-v8");
  if (sw.indexOf("isHashedAsset") === -1) swBad.push("hashed-asset SWR branch missing");
  ["core", "optional", "warm"].forEach(function (kind) {
    var name = kind.toUpperCase();
    var m = sw.match(new RegExp("var " + name + " = (\\[[\\s\\S]*?\\]);"));
    if (!m) { swBad.push("sw.js " + name + " list unparseable"); return; }
    var list;
    try { list = JSON.parse(m[1]); } catch (e) { swBad.push("sw.js " + name + " JSON: " + e.message); return; }
    var want = (manifest.precache || {})[kind] || [];
    if (JSON.stringify(list) !== JSON.stringify(want))
      swBad.push("sw.js " + name + " != manifest precache." + kind);
    list.forEach(function (rel) {
      var p = path.join(DIR, rel === "./" ? "index.html" : rel);
      if (!fs.existsSync(p)) swBad.push(name + " entry missing in dist: " + rel);
    });
  });
  var precache = manifest.precache || {};
  if ((precache.optional || []).indexOf("assets/vendor/heic2any.min.js") === -1)
    swBad.push("heic2any not in OPTIONAL precache");
  if (swBad.length) fail("G14 service worker: " + swBad.slice(0, 5).join("; "));
  else pass("G14 service worker v7: CORE " + precache.core.length + " + OPTIONAL " +
    precache.optional.length + " (heic2any) + WARM " + precache.warm.length +
    " entries all exist in dist and match the manifest");

  /* (c) generated HTML + 404: hashed refs only, defer everywhere */
  var htmlBad = [], deferBad = [], third404 = [];
  var files = htmlFiles.concat([path.join(DIR, "404.html")]);
  files.forEach(function (f) {
    var html;
    try { html = fs.readFileSync(f, "utf8"); }
    catch (e) { htmlBad.push(rel(f) + ": unreadable"); return; }
    var r = rel(f);
    var scriptTags = html.match(/<script[^>]*\ssrc="[^"]*"[^>]*>/gi) || [];
    scriptTags.forEach(function (tag) {
      if (!/\sdefer[\s>]/.test(tag)) deferBad.push(r + ": no defer: " + tag.slice(0, 80));
    });
    var refs = [], m;
    var re = /(?:src|href)="(\/[^"]*\.(?:js|css))"/g;
    while ((m = re.exec(html)) !== null) refs.push(m[1]);
    refs.forEach(function (ref) {
      if (BASE && ref.indexOf(BASE + "/") !== 0) return;
      var local = ref.slice((BASE || "").length).replace(/^\//, "");
      if (!/\.[0-9a-f]{12}\.(js|css)$/.test(local)) {
        htmlBad.push(r + ": unhashed JS/CSS ref " + ref);
        return;
      }
      var p = path.join(DIR, local);
      if (!fs.existsSync(p)) { htmlBad.push(r + ": hashed ref missing " + ref); return; }
      var hm = local.match(/\.([0-9a-f]{12})\.(?:js|css)$/);
      if (sha256File(p).slice(0, 12) !== hm[1])
        htmlBad.push(r + ": ref hash != content " + ref);
    });
    if (r === "404.html") {
      var res = html.match(/<script[^>]*src\s*=\s*"https?:[^"]*"/gi) || [];
      (html.match(/<link[^>]*>/gi) || []).forEach(function (tag) {
        if (/rel="(canonical|alternate)"/.test(tag)) return;
        if (/href\s*=\s*"https?:/.test(tag)) res.push(tag);
      });
      if (res.length) third404.push(res.slice(0, 3).join(" | "));
    }
  });
  if (htmlBad.length) fail("G14 hashed HTML refs: " + htmlBad.slice(0, 5).join("; "));
  else pass("G14 every JS/CSS reference in " + files.length +
    " HTML files (incl. 404.html) is content-hashed, resolves, and hash-matches");
  if (deferBad.length) fail("G14 defer: " + deferBad.slice(0, 5).join("; "));
  else pass("G14 every external script carries defer (order preserved)");
  if (third404.length) fail("G14 404.html third-party resource refs: " + third404.join("; "));
  else pass("G14 404.html zero third-party resource references");

  /* (d) runtime-constructed paths */
  var dynBad = [];
  ["assets/vendor/pdf.min.js", "assets/vendor/pdf.worker.min.js",
   "assets/vendor/tesseract.min.js", "assets/vendor/worker.min.js",
   "assets/vendor/tesseract-core.wasm.js", "assets/vendor/tesseract-core.wasm",
   "assets/vendor/heic2any.min.js"].forEach(function (rel2) {
    if (!fs.existsSync(path.join(DIR, rel2))) dynBad.push("dynamic vendor missing: " + rel2);
  });
  (manifest.langs || []).filter(function (l) { return l !== "en"; })
    .forEach(function (lang) {
      ["tm", "names", "panels", "ui"].forEach(function (kind) {
        var rel2 = "data/i18n/" + kind + "/" + lang + ".json";
        if (!fs.existsSync(path.join(DIR, rel2))) dynBad.push("JSON slice missing: " + rel2);
      });
    });
  try {
    var man = JSON.parse(fs.readFileSync(path.join(DIR, "manifest.webmanifest"), "utf8"));
    (man.icons || []).forEach(function (ic) {
      if (!fs.existsSync(path.join(DIR, ic.src))) dynBad.push("manifest icon missing: " + ic.src);
    });
  } catch (e) { dynBad.push("manifest.webmanifest unreadable: " + e.message); }
  var fontsCss = path.join(DIR, "assets/fonts/fonts.css");
  if (fs.existsSync(fontsCss)) {
    var css = fs.readFileSync(fontsCss, "utf8");
    var um, ure = /url\(([^)]+)\)/g;
    while ((um = ure.exec(css)) !== null) {
      var target = um[1].replace(/["']/g, "");
      if (/^https?:/.test(target)) dynBad.push("fonts.css third-party url: " + target);
      else if (!fs.existsSync(path.join(DIR, "assets/fonts", target)))
        dynBad.push("fonts.css target missing: " + target);
    }
  } else if (manifest.mode === "full") dynBad.push("assets/fonts/fonts.css missing in full build");
  if (dynBad.length) fail("G14 runtime paths: " + dynBad.slice(0, 5).join("; "));
  else pass("G14 runtime-constructed paths resolve (dynamic vendor, " +
    ((manifest.langs || []).length - 1) + " languages x tm/names/panels/ui JSON, manifest icons, fonts.css targets)");
})();

/* ---------- G15: inside-tool stage A+B+C UI coverage ---------- */
(function () {
  var src;
  try {
    src = JSON.parse(fs.readFileSync(path.join(__dirname, "ui-source.json"), "utf8"));
  } catch (e) { fail("G15 cannot read scripts/ui-source.json: " + e.message); return; }
  var langs = (manifest.langs || []).filter(function (l) { return l !== "en"; });
  var bad = [];
  langs.forEach(function (lang) {
    var ui, panels;
    try { ui = JSON.parse(fs.readFileSync(path.join(DIR, "data/i18n/ui/" + lang + ".json"), "utf8")); }
    catch (e) { bad.push(lang + " ui unreadable"); return; }
    try { panels = JSON.parse(fs.readFileSync(path.join(DIR, "data/i18n/panels/" + lang + ".json"), "utf8")); }
    catch (e) { bad.push(lang + " panels unreadable"); return; }
    var keys = Object.keys(ui);
    var allKeys = src.strings.concat(src.stageB || [], src.stageC || []);
    if (keys.length !== allKeys.length)
      bad.push(lang + " merged ui keys " + keys.length + " != source " + allKeys.length);
    var cats = new Intl.PluralRules(lang === "pt" ? "pt-BR" : lang === "zh" ? "zh-Hans" : lang)
      .resolvedOptions().pluralCategories;
    var ph = function (t) { return (t.match(/\{n\}|\{…\}/g) || []).length; };
    var stageCSet = {};
    (src.stageC || []).forEach(function (k) { stageCSet[k] = 1; });
    allKeys.forEach(function (k) {
      if (!(k in ui)) { bad.push(lang + " ui missing: " + k); return; }
      var v = ui[k];
      /* Plural objects only for stage-C keys: two stage A/B strings
         contain a literal {n} (rename-pattern documentation). */
      if (stageCSet[k] && k.indexOf("{n}") > -1) {
        if (!v || typeof v !== "object") { bad.push(lang + " ui plural not object: " + k); return; }
        if (Object.keys(v).sort().join(",") !== cats.slice().sort().join(","))
          bad.push(lang + " ui plural cats: " + k);
        cats.forEach(function (c) {
          if (typeof v[c] !== "string" || !v[c] || ph(v[c]) !== ph(k) || v[c].indexOf("{n}") < 0)
            bad.push(lang + " ui plural form " + c + ": " + k);
        });
      } else if (typeof v !== "string" || !v) bad.push(lang + " ui missing: " + k);
      else if (ph(k) !== ph(v)) bad.push(lang + " ui placeholder count: " + k);
    });
    src.panelGap.forEach(function (k) {
      if (!(k in panels) || !panels[k]) bad.push(lang + " panel gap missing: " + k);
    });
  });
  if (bad.length) fail("G15 inside-tool UI coverage: " + bad.slice(0, 8).join("; ") + (bad.length > 8 ? " (+" + (bad.length - 8) + " more)" : ""));
  else pass("G15 inside-tool stage A+B+C: " + (src.strings.length + (src.stageB || []).length + (src.stageC || []).length) + " UI keys in single tool-only file (" +
    (src.stageC || []).filter(function (k) { return k.indexOf("{n}") > -1; }).length + " plural, categories complete) + " + src.panelGap.length +
    " panel-gap titles present in all " + langs.length + " languages");
})();

/* ---------- G16: PanKit rebrand ---------- */
(function () {
  var bad = [];
  var base = manifest.basePath || "";
  /* (a) no "Toolnest" in generated pages except allowlisted legacy
     storage prefixes (toolnest:*) in JS — pages themselves must be
     clean; the xor sample default lives in JS, not HTML. */
  var files = htmlFiles.concat([path.join(DIR, "404.html")]);
  var tn = 0, tnEx = [];
  files.forEach(function (f) {
    var h = fs.readFileSync(f, "utf8")
      /* allowlist: legacy pre-rename base segment check in the inline
         loading script (correct under /Toolnest/ until repo rename) */
      .replace(/seg\[0\]==="Toolnest"/g, "");
    var hits = h.match(/Toolnest/g);
    if (hits) { tn += hits.length; if (tnEx.length < 5) tnEx.push(rel(f)); }
    if (h.indexOf('id="pkLoad"') === -1) bad.push("loading markup missing: " + rel(f));
    if (h.indexOf('property="og:image"') === -1) bad.push("og:image missing: " + rel(f));
    if (h.indexOf('name="twitter:image"') === -1) bad.push("twitter:image missing: " + rel(f));
    if (h.indexOf('loading.gif') !== -1) bad.push("legacy loading.gif referenced: " + rel(f));
    if (h.indexOf('rel="apple-touch-icon"') === -1) bad.push("apple-touch-icon missing: " + rel(f));
    ["og:title","og:description","og:image"].forEach(function(k){
      var n=(h.match(new RegExp('property="'+k+'"',"g"))||[]).length;
      if(n!==1) bad.push(k+" count "+n+" != 1: "+rel(f));
    });
    ["twitter:title","twitter:description","twitter:image"].forEach(function(k){
      var n=(h.match(new RegExp('name="'+k+'"',"g"))||[]).length;
      if(n!==1) bad.push(k+" count "+n+" != 1: "+rel(f));
    });
  });
  if (tn) bad.push(tn + " Toolnest occurrences in generated pages e.g. " + tnEx.join(", "));
  /* (b) icons + loading + OG assets exist with sane sizes */
  [["assets/icons/favicon.svg", 200, 60000], ["assets/icons/favicon.ico", 500, 200000],
   ["assets/icons/apple-touch-icon.png", 1000, 300000],
   ["assets/icons/icon-192.png", 1000, 300000], ["assets/icons/icon-512.png", 2000, 600000],
   ["assets/icons/maskable-512.png", 2000, 600000],
   ["assets/icons/favicon-dark.ico", 500, 200000],
   ["assets/og.png", 5000, 800000], ["assets/og-dark.png", 5000, 800000],
   ["assets/social-square.png", 5000, 800000], ["assets/social-square-dark.png", 5000, 800000],
   ["assets/loading.svg", 1000, 60000], ["assets/loading-dark.svg", 1000, 60000]
  ].forEach(function (a) {
    var p = path.join(DIR, a[0]);
    if (!fs.existsSync(p)) { bad.push("asset missing: " + a[0]); return; }
    var n = fs.statSync(p).size;
    if (n < a[1] || n > a[2]) bad.push("asset size " + a[0] + " = " + n + " outside " + a[1] + ".." + a[2]);
  });
  /* (c) manifest: PanKit name, icons resolve, start_url/scope relative
     (base-path agnostic: correct under /Toolnest/ and /PanKit/) */
  try {
    var mf = JSON.parse(fs.readFileSync(path.join(DIR, "manifest.webmanifest"), "utf8"));
    if (mf.name !== "PanKit" || mf.short_name !== "PanKit") bad.push("manifest name not PanKit");
    (mf.icons || []).forEach(function (ic) {
      if (!fs.existsSync(path.join(DIR, ic.src))) bad.push("manifest icon missing: " + ic.src);
    });
    if (!mf.icons || mf.icons.length < 4) bad.push("manifest icons < 4");
  } catch (e) { bad.push("manifest unreadable: " + e.message); }
  /* (d) canonical/hreflang/sitemap/robots on the built base path */
  var seoBase = manifest.seoBase || "";
  if (base && seoBase !== "https://alihalaji.github.io" + base)
    bad.push("seoBase " + seoBase + " != origin+basePath " + base);
  try {
    var sm = fs.readFileSync(path.join(DIR, "sitemap.xml"), "utf8");
    if (sm.indexOf(seoBase + "/sitemap-") === -1) bad.push("sitemap index not on seoBase");
    var rb = fs.readFileSync(path.join(DIR, "robots.txt"), "utf8");
    if (rb.indexOf("Sitemap: " + seoBase + "/sitemap.xml") === -1) bad.push("robots sitemap not on seoBase");
  } catch (e) { bad.push("sitemap/robots unreadable: " + e.message); }
  if (bad.length) fail("G16 PanKit rebrand: " + bad.slice(0, 8).join("; ") + (bad.length > 8 ? " (+" + (bad.length - 8) + " more)" : ""));
  else pass("G16 PanKit rebrand: zero Toolnest in " + files.length + " generated pages, loading markup + OG + icons on every page, brand assets within size limits, manifest PanKit, canonical/sitemap/robots on " + seoBase);
})();

/* ---------- report ---------- */
note("Non-gate (resolved in Phase 3 round 2): pdf.js / Tesseract used to lazy-load from CDN at tool-use time; both now load from local vendor paths — no CDN fetch remains for them.");
note("Non-gate (resolved pre-push): the interim hash clarification on the Languages page has been deleted in all 22 languages.");
passes.forEach(function (p) { console.log("PASS " + p); });
notes.forEach(function (n) { console.log("NOTE " + n); });
if (failures.length) {
  console.log("\nFAIL (" + failures.length + "):");
  failures.forEach(function (f) { console.log("  - " + f); });
  process.exit(1);
}
console.log("\nAll build gates passed (" + passes.length + " checks).");
process.exit(0);
