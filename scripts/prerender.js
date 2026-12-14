#!/usr/bin/env node
/* PanKit — prerender generator (Phase 3 prototype, structure testing only).
   Node, zero external dependencies. Run:
     node scripts/prerender.js [--out DIR] [--base-path /PanKit]
       [--sample | --full] [--langs en,es,ar] [--vendor-dir DIR]
   Defaults: --out /tmp/prerender-out, --base-path /PanKit, --sample,
   --langs en,es,ar, no vendor dir.

   What it does:
   - Loads the real registry (assets/js/data.js + assets/js/i18n.js) in a vm,
     exactly like scripts/check-registry.js.
   - Loads assets/js/scale.js in the same vm behind a minimal DOM stub, so
     pagePath() / updateSEO() — the single source of SEO truth — are SHARED
     with the runtime, not duplicated by hand. Per page it sets location.hash
     + curLang, calls updateSEO(), and harvests title / description /
     hreflang / canonical / JSON-LD from the stub head.
   - Builds each page from the real index.html shell (string surgery, same
     classes/IDs the SPA renders), rewrites asset refs to BASE_PATH-absolute
     paths, swaps the 5 eager CDN scripts for local vendor paths, and injects
     the routing bridge (path-first seeding + legacy #/ redirect).
   - Copies the static repo tree into the output dir (minus scripts/,
     .github/, .git, dist/, vendor-out/) so the output is a complete
     servable site; generated pages overwrite the copied shell.
   - Writes sitemaps (index + one per generated language, plain links per
     the prerender plan §4.4), robots.txt, 404.html and build-manifest.json.

   Deliberate prototype limits (see report for the full-build list):
   - Sample mode generates a subset only (EN + 2 langs x a handful of
     pages). --full generates all 11,442 sitemap URLs (bho/mai excluded
     per TM _languageFlags) + 110 page views + 12,696 pages total.
   - Descriptive text comes from the translation memory
     (assembled in memory from data/i18n/tm/<lang>.json slices): tool/alias #toolDesc + meta description
     from tm[realSlug][lang].desc (aliases resolve to the real tool — the
     TM has no alias entries; title/h1 stay alias-specific), how-steps
     from the tool's mapped template (data/i18n/how-mapping.json ->
     tm.templates[templateId][lang].steps; "no-how" tools get no How
     section at all; English sub-template tools get the English
     sub-template steps, English category-template tools the generic
     English steps), the privacy line (#freeLine) from
     tm[realSlug][lang].privacy (http-client: privacyLines.httpClient),
     and the same descs in directory/category cards. English pages keep
     the registry English text exactly. Tool names come from
     data/i18n/names/<lang>.json (559 slugs per language, injected into
     the vm as __NAMES; English keeps registry names). The parsed TM is also injected into the vm
     as __TM so the shared updateSEO() harvest produces TM meta
     descriptions; the runtime lazy-fetches only the current language's
     per-language source slice (data/i18n/tm/<lang>.json)
     on language switch / non-English boot — the full TM is never
     fetched by the browser.
   - Content-hashed asset filenames (Phase 4.1): app JS/CSS, the 5
     eager vendor libs and fonts.css are emitted as name.<sha256-12>.ext
     in dist only (repo source keeps plain names, which are ALSO
     published as compatibility aliases for old cached HTML / open
     tabs). Generated HTML + the generated sw.js CORE/OPTIONAL/WARM
     lists reference the hashed names; the SW serves hashed JS/CSS
     stale-while-revalidate. JSON slices stay plain + network-first
     (deploy coherence). All 28 scripts carry defer (order preserved).
   - Lazy CDN loads inside JS (pdf.js, Tesseract) are rewired to local
     vendor paths (Phase 3, fix 6): tools-shared.js p6LoadPdfJs and
     leap-ocr.js load from assets/vendor/ + assets/ocr/ (populated by
     fetch-vendor.js, copied below). Generated HTML has zero
     third-party resource references, and the JS runtime no longer
     fetches those two engines from a CDN at tool-use time either.
   - Alias canonical is overridden in the generator (canonical -> the real
     tool) AND in the runtime updateSEO() (Phase 3, fix 1) — both produce
     the same value, so the override here is now a redundant safety net.
   - The root shell (index.html) is NOT modified; only generated pages
     carry the bridge. In the full build the root home page is generated.
*/
"use strict";

var fs = require("fs");
var path = require("path");
var vm = require("vm");
var crypto = require("crypto");

var ROOT = path.resolve(__dirname, "..");

/* ---------- CLI ---------- */
var argv = process.argv.slice(2);
function arg(name, def) {
  var i = argv.indexOf(name);
  return i > -1 && argv[i + 1] ? argv[i + 1] : def;
}
var OUT = path.resolve(arg("--out", "/tmp/prerender-out"));
var BASE_PATH = arg("--base-path", process.env.PRERENDER_BASE_PATH || "/PanKit").replace(/\/$/, "") || "";
var MODE = argv.indexOf("--full") > -1 ? "full" : "sample";
var LANGS = (arg("--langs", "en,es,ar") || "en").split(",").map(function (s) { return s.trim(); }).filter(Boolean);
var VENDOR_DIR = arg("--vendor-dir", null);
if (OUT === ROOT || OUT === path.parse(OUT).root) {
  console.error("FATAL: refusing to use --out " + OUT + " (repo root / filesystem root)");
  process.exit(2);
}

/* Sample pages (structure testing): 5 tools incl. 1 alias + 1 HTTP-Client
   special case + 1 leap tool, 2 categories, all 5 page views, home. */
var SAMPLE_TOOLS = ["pdf-merge", "jpg-to-png", "json-formatter", "http-client", "ocr-text"];
var SAMPLE_CATS = ["images", "pdf"];
var PAGE_VIEWS = ["tools", "languages", "how", "favorites", "recent"];

var t0 = Date.now();
function log(s) { console.log("[prerender] " + s); }
function read(rel) { return fs.readFileSync(path.join(ROOT, rel), "utf8"); }
function esc(s) {
  return String(s).replace(/[&<>\"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c];
  });
}

/* ---------- minimal DOM stub (enough for scale.js) ---------- */
function StubEl(tag) {
  this.tagName = (tag || "div").toUpperCase();
  this.attributes = {};
  this.children = [];
  this.style = {};
  this.parent = null;
  this.textContent = "";
  this.innerHTML = "";
  this.value = "";
  this.hidden = false;
  this.options = []; /* select stubs: applyLocale reads sml.options.length */
  this._listeners = {};
  /* The runtime sets a.rel / a.href / ld.type / ld.id as IDL properties;
     in a real browser those reflect to content attributes. Mirror that so
     getAttribute("rel") etc. see what updateSEO() assigned. */
  var self = this;
  ["rel", "href", "type", "id"].forEach(function (prop) {
    Object.defineProperty(self, prop, {
      get: function () { return self.attributes[prop] || ""; },
      set: function (v) { self.attributes[prop] = String(v); },
      configurable: true, enumerable: true
    });
  });
  var self = this;
  this.classList = {
    add: function () {}, remove: function () {}, toggle: function () {}, contains: function () { return false; }
  };
}
StubEl.prototype.setAttribute = function (k, v) { this.attributes[k] = String(v); };
StubEl.prototype.getAttribute = function (k) { return this.attributes.hasOwnProperty(k) ? this.attributes[k] : null; };
StubEl.prototype.hasAttribute = function (k) { return this.attributes.hasOwnProperty(k); };
StubEl.prototype.appendChild = function (c) { c.parent = this; this.children.push(c); return c; };
StubEl.prototype.remove = function () {
  if (!this.parent) return;
  var i = this.parent.children.indexOf(this);
  if (i > -1) this.parent.children.splice(i, 1);
  this.parent = null;
};
StubEl.prototype.addEventListener = function (ev, fn) { (this._listeners[ev] = this._listeners[ev] || []).push(fn); };
StubEl.prototype.querySelector = function () { return null; };
StubEl.prototype.querySelectorAll = function () { return []; };

var headEl = new StubEl("head");
var bodyEl = new StubEl("body");
var docEl = new StubEl("html");
var metaDesc = new StubEl("meta");
metaDesc.setAttribute("name", "description");
metaDesc.setAttribute("content", "");
var elById = {};
function stubElFor(selector) {
  var m = /^#([\w-]+)$/.exec(selector);
  if (m) {
    if (!elById[m[1]]) elById[m[1]] = new StubEl("div");
    return elById[m[1]];
  }
  return new StubEl("div"); /* generic truthy stub for any other selector */
}
var documentStub = {
  title: "",
  head: headEl,
  body: bodyEl,
  documentElement: docEl,
  createElement: function (tag) { return new StubEl(tag); },
  querySelector: function (sel) {
    if (sel === 'meta[name="description"]') return metaDesc;
    if (sel === "#ldjson") {
      for (var i = 0; i < headEl.children.length; i++)
        if (headEl.children[i].getAttribute("id") === "ldjson") return headEl.children[i];
      return null;
    }
    if (sel === ".brand") return stubElFor("#brand");
    return stubElFor(sel);
  },
  querySelectorAll: function () { return []; },
  addEventListener: function () {}
};
function stubDollar(sel) { return documentStub.querySelector(sel); }
function stubDollarAll(sel) {
  /* updateSEO removes old hreflang/canonical links via this selector. */
  if (sel.indexOf("link[data-hl]") > -1 || sel.indexOf("link[data-canon]") > -1) {
    return headEl.children.filter(function (c) {
      return c.tagName === "LINK" &&
        (c.getAttribute("data-hl") !== null || c.getAttribute("data-canon") !== null);
    });
  }
  return [];
}

/* ---------- load registry + shared SEO logic in a vm ---------- */
var ctx = {
  location: { hash: "" },
  document: documentStub,
  window: {},
  console: console,
  $: stubDollar,
  $all: stubDollarAll,
  el: function (tag, cls, html) {
    var e = new StubEl(tag);
    if (cls) e.setAttribute("class", cls);
    if (html != null) e.innerHTML = html;
    return e;
  },
  esc: esc,
  toast: function () {},
  downloadText: function () {},
  copyText: function () {},
  route: function () {},
  renderLiveCards: function () {},
  renderDirectory: function () {},
  renderSM: function () {},
  currentTool: null,
  currentCat: null,
  liveFilter: "all",
  favs: {},
  recent: []
};
ctx.window = ctx; /* scale.js touches window.scrollTo / window.__acceptDropped only inside view fns */
vm.createContext(ctx);
try {
  vm.runInContext(read("assets/js/data.js"), ctx, { filename: "assets/js/data.js" });
  vm.runInContext(read("assets/js/i18n.js"), ctx, { filename: "assets/js/i18n.js" });
  vm.runInContext(read("assets/js/scale.js"), ctx, { filename: "assets/js/scale.js" });
} catch (e) {
  console.error("FATAL: could not load registry/scale.js in vm: " + e.stack);
  process.exit(2);
}
var TOOLS = ctx.TOOLS, TOOLMAP = ctx.TOOLMAP, DIRECTORY = ctx.DIRECTORY,
    CAT_ORDER = ctx.CAT_ORDER, CATS = ctx.CATS, LOCALES = ctx.LOCALES,
    CAT_LISTINGS = ctx.CAT_LISTINGS, ICONS = ctx.ICONS, DIRMAP = ctx.DIRMAP,
    REAL_TOOL_COUNT = ctx.REAL_TOOL_COUNT;
var SEO_BASE = "https://alihalaji.github.io" + (BASE_PATH || "/PanKit"); ctx.SEO_BASE = SEO_BASE;
var LANG_CODES = LOCALES.map(function (l) { return l[0]; });
var LANGSET = ctx.LANGSET;

/* BCP 47 page language (Phase 3, locale identity — same mapping as
   bcp47Lang() in assets/js/scale.js): the URL locale stays the bare code
   (pt/zh — paths and hreflang are unchanged), but the generated
   <html lang="..."> attribute carries the full tag: pt is pt-BR and zh
   is Simplified (zh-Hans). */
function bcp47Lang(code) {
  return code === "pt" ? "pt-BR" : code === "zh" ? "zh-Hans" : code;
}

/* Translation memory: the per-language slices are the source of truth.
   scripts/tm-assemble.js builds the canonical TM object in memory; the
   former monolithic tm-pilot2.json is not a repository/build input.
   Fail loudly rather than silently emitting English pages. The assembled
   TM is injected into the vm as __TM so shared updateSEO() harvests the
   same meta descriptions as before. */
var TM = (function () {
  try {
    var tm = require("./tm-assemble.js").assembleTM(ROOT);
    if (!tm || !tm._languageFlags) throw new Error("TM has no _languageFlags");
    return tm;
  } catch (e) {
    console.error("FATAL: could not assemble TM from data/i18n/tm/*.json (" + e.message + ")");
    process.exit(2);
  }
})();
ctx.__TM = TM;
var LANG_FLAGS = TM._languageFlags;

/* Tool names (2026-12-12 names build): data/i18n/names/<lang>.json holds
   every tool's translated name in that language (559 slugs ->
   {name, srcHash of the English name}), translated with a unified
   vocabulary table per language. Required build input, like the TM:
   a missing file or slug is FATAL, never a silent word-dictionary page.
   The full {lang: {slug: name}} map is injected into the vm as __NAMES
   (__NAMESLang stays null = full map), so the shared locName/locTitle
   in i18n.js resolve exactly as the runtime does after its per-language
   fetch (loadNames in scale.js). English names are the registry names,
   untouched. scripts/check-names.js validates the files; verify-build
   G13 validates the generated pages. */
var NAMES = (function () {
  var out = {};
  LANG_CODES.forEach(function (lang) {
    if (lang === "en") return;
    var file;
    try {
      file = JSON.parse(read("data/i18n/names/" + lang + ".json"));
    } catch (e) {
      console.error("FATAL: could not read data/i18n/names/" + lang + ".json (" + e.message + ")");
      process.exit(2);
    }
    var map = {};
    TOOLS.forEach(function (t) {
      var e = file[t.slug];
      if (!e || !e.name) {
        console.error("FATAL: data/i18n/names/" + lang + ".json has no name for " + t.slug);
        process.exit(2);
      }
      map[t.slug] = e.name;
    });
    out[lang] = map;
  });
  return out;
})();
ctx.__NAMES = NAMES;
ctx.__NAMESLang = null;
ctx.__NAMESState = "ready";

/* How-steps model (2026-12-12 how-fix): every real tool maps to exactly
   one template ID (data/i18n/how-mapping.json) — a category template or
   an input/output sub-template from data/i18n/how-templates.json — or
   "no-how" (no How section rendered, any language). No implicit
   fallback: like the TM, both files are required build inputs and an
   unreadable/invalid one is FATAL, never a silent English page. The
   runtime carries the same mapping + English sub-template steps
   embedded in assets/js/scale.js (scripts/gen-how-map.js). */
var HOW = (function () {
  try {
    var mappingFile = JSON.parse(read("data/i18n/how-mapping.json"));
    var templatesFile = JSON.parse(read("data/i18n/how-templates.json"));
    var mapping = {};
    Object.keys(mappingFile).forEach(function (k) {
      if (k !== "_meta") mapping[k] = mappingFile[k];
    });
    if (!Object.keys(mapping).length) throw new Error("how-mapping.json maps no tools");
    var subEn = {};
    Object.keys(templatesFile.subTemplates || {}).forEach(function (id) {
      var steps = templatesFile.subTemplates[id] && templatesFile.subTemplates[id].steps;
      if (!Array.isArray(steps) || steps.length !== 3 ||
          steps.some(function (s) { return typeof s !== "string" || !s; }))
        throw new Error("how-templates.json subTemplate " + id + " does not have 3 English steps");
      subEn[id] = steps;
    });
    if (!Object.keys(subEn).length) throw new Error("how-templates.json has no subTemplates");
    var known = { "no-how": true };
    Object.keys(templatesFile.categories || {}).forEach(function (id) { known[id] = true; });
    Object.keys(subEn).forEach(function (id) { known[id] = true; });
    Object.keys(mapping).forEach(function (slug) {
      if (!known[mapping[slug]])
        throw new Error("how-mapping.json: " + slug + " -> unknown template " + mapping[slug]);
    });
    return { mapping: mapping, subEn: subEn };
  } catch (e) {
    console.error("FATAL: could not load the how-steps model (" + e.message + ")");
    process.exit(2);
  }
})();
var HOW_MAPPING = HOW.mapping;
var HOW_TEMPLATES_EN = HOW.subEn;

/* TM lookups for the generator. Aliases resolve to the real tool (the TM
   has no alias entries): an alias page's #toolDesc / meta description /
   how-steps are the REAL tool's TM strings in that language (how-steps
   via the real tool's mapped template), while its title/h1 stay
   alias-specific (approved q1 decision). English pages keep the
   registry English text exactly (tm*For returns null for en). */
function tmEntryFor(slug, lang) {
  if (!TM || lang === "en") return null;
  var real = resolveReal(slug);
  if (!real) return null;
  var e = TM[real.slug];
  return (e && e[lang]) || null;
}
function tmDescFor(slug, lang) { var e = tmEntryFor(slug, lang); return e ? e.desc : null; }
function tmPrivacyFor(slug, lang) {
  if (!TM || lang === "en") return null;
  var real = resolveReal(slug);
  if (real && real.slug === "http-client") {
    var hc = TM.privacyLines && TM.privacyLines.httpClient;
    return (hc && hc[lang] && hc[lang].text) || null;
  }
  var e = tmEntryFor(slug, lang);
  return e ? e.privacy : null;
}
log("registry loaded: " + TOOLS.length + " tools (" + REAL_TOOL_COUNT + " real), " +
  DIRECTORY.length + " directory entries, " + LOCALES.length + " locales, total URLs " +
  ctx.totalURLCount() + "; SEO_BASE=" + SEO_BASE);

/* sanity: pagePath() must keep the language prefix for page-type views
   (audit F3, fixed in Phase 2) — fail loudly if it regresses. */
(function checkPagePath() {
  var bad = [];
  LANG_CODES.forEach(function (code) {
    var p = ctx.pagePath(code, { type: "page", id: "tools" });
    var expect = (code === "en" ? "" : "/" + code) + "/tools/";
    if (p !== expect) bad.push(code + ": got " + p + ", want " + expect);
  });
  if (bad.length) { console.error("FATAL: pagePath() F3 regression: " + bad.join("; ")); process.exit(2); }
  log("pagePath() F3 check OK (language prefix kept for page-type views)");
})();

/* ---------- SEO harvest: run the shared updateSEO() per page ---------- */
function hashForPage(page, lang) {
  var pre = lang === "en" ? "" : lang + "/";
  if (page.type === "home") return "#/" + pre;
  if (page.type === "cat") return "#/" + pre + "cat/" + page.id;
  if (page.type === "tool") return "#/" + pre + "tool/" + page.id;
  return "#/" + pre + page.id;
}
function resolveReal(slug) {
  var t = TOOLMAP[slug], hops = 0;
  while (t && t.aliasOf && hops < 3) { t = TOOLMAP[t.aliasOf]; hops++; }
  return t || null;
}
function seoFor(page, lang) {
  headEl.children = [];
  metaDesc.setAttribute("content", "");
  documentStub.title = "";
  ctx.curLang = lang;
  ctx.location.hash = hashForPage(page, lang);
  ctx.updateSEO();
  var hreflang = [], canonical = null, ld = null;
  headEl.children.forEach(function (c) {
    if (c.tagName === "LINK" && c.getAttribute("rel") === "alternate")
      hreflang.push({ lang: c.getAttribute("hreflang"), href: c.getAttribute("href") });
    if (c.tagName === "LINK" && c.getAttribute("rel") === "canonical")
      canonical = c.getAttribute("href");
    if (c.tagName === "SCRIPT" && c.getAttribute("id") === "ldjson") ld = c.textContent;
  });
  var out = {
    title: documentStub.title,
    desc: metaDesc.getAttribute("content"),
    hreflang: hreflang,
    canonical: canonical,
    jsonLd: ld ? JSON.parse(ld) : null,
    pagePath: ctx.pagePath(lang, page)
  };
  /* Alias canonical override (plan §4.1): an alias page's canonical points
     at the real tool it resolves to, not at itself. The runtime updateSEO()
     does the same (Phase 3, fix 1), so this override now agrees with it
     exactly; it is kept so the generator stays correct on its own.
     JSON-LD url follows the canonical.
     Flagged languages (TM _languageFlags, e.g. bho/mai): the canonical
     points at the SAME page in the flag's canonicalTo language (hi) —
     for an alias page that is the hi version of the REAL tool — and the
     page is marked noindex (consumed by buildPage). */
  var canonPage = page;
  if (page.type === "tool") {
    var t = TOOLMAP[page.id];
    if (t && t.aliasOf) canonPage = { type: "tool", id: resolveReal(page.id).slug };
  }
  var flag = LANG_FLAGS[lang] || null;
  if (flag && flag.canonicalTo) {
    out.canonical = SEO_BASE + ctx.pagePath(flag.canonicalTo, canonPage);
  } else if (canonPage !== page) {
    out.canonical = SEO_BASE + ctx.pagePath(lang, canonPage);
  }
  if (out.jsonLd) out.jsonLd.url = out.canonical;
  out.noindex = !!(flag && flag.noindex);
  return out;
}

/* ---------- page list ---------- */
function pageList() {
  var pages = [];
  if (MODE === "full") {
    ctx.allPages().forEach(function (p) {
      LANG_CODES.forEach(function (code) { pages.push({ page: p, lang: code }); });
    });
    PAGE_VIEWS.forEach(function (id) {
      LANG_CODES.forEach(function (code) { pages.push({ page: { type: "page", id: id }, lang: code }); });
    });
    pages.push({ page: { type: "page", id: "contact" }, lang: "en" });
    pages.push({ page: { type: "page", id: "privacy" }, lang: "en" });
    return pages;
  }
  LANGS.forEach(function (code) {
    pages.push({ page: { type: "home" }, lang: code });
    SAMPLE_TOOLS.forEach(function (s) { pages.push({ page: { type: "tool", id: s }, lang: code }); });
    SAMPLE_CATS.forEach(function (c) { pages.push({ page: { type: "cat", id: c }, lang: code }); });
    PAGE_VIEWS.forEach(function (id) { pages.push({ page: { type: "page", id: id }, lang: code }); });
  });
  pages.push({ page: { type: "page", id: "contact" }, lang: "en" });
  pages.push({ page: { type: "page", id: "privacy" }, lang: "en" });
  return pages;
}

/* ---------- shell surgery ---------- */
var SHELL = read("index.html");
var VENDOR_SCRIPTS = [
  ["https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js", "assets/vendor/pdf-lib.min.js"],
  ["https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js", "assets/vendor/jszip.min.js"],
  ["https://cdn.jsdelivr.net/npm/qrcode@1.4.4/build/qrcode.min.js", "assets/vendor/qrcode.min.js"],
  ["https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js", "assets/vendor/jsbarcode.min.js"],
  ["https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js", "assets/vendor/jsqr.min.js"]
];
function mustReplace(html, from, to, what) {
  if (html.indexOf(from) === -1) throw new Error("shell marker missing: " + what + " :: " + from.slice(0, 80));
  return html.split(from).join(to);
}

/* ---------- Phase 4: content-hashed assets + trimmed precache ----------
   ASSET_FILES are emitted in dist under name.<sha256-12>.ext AND under
   their plain names (compatibility aliases: old cached HTML and open
   tabs from the previous deploy keep working; hashed HTML never
   references the plain names). Dynamic vendor engines (pdf.js,
   Tesseract, heic2any, OCR data) and the i18n JSON slices stay plain:
   their URLs are constructed at runtime / must stay deploy-coherent,
   and the SW serves them network-first. ASSETS is populated after the
   static tree + vendor copy, before any page is generated. */
var APP_SCRIPTS = [
  "assets/js/data.js", "assets/js/i18n.js", "assets/js/app.js",
  "assets/js/shared.js", "assets/js/tools-shared.js",
  "assets/js/tools/text.js", "assets/js/tools/data.js",
  "assets/js/tools/developer.js", "assets/js/tools/utilities.js",
  "assets/js/tools/images.js", "assets/js/tools/pdf.js",
  "assets/js/tools/files.js", "assets/js/tools/design.js",
  "assets/js/tools/business.js", "assets/js/tools/social.js",
  "assets/js/tools/security.js", "assets/js/tools/media.js",
  "assets/js/tools/leap-ocr.js", "assets/js/tools/leap-heic.js",
  "assets/js/tools/leap-resume.js", "assets/js/tools/leap-batch.js",
  "assets/js/lang-picker.js", "assets/js/scale.js"
];
var ASSET_FILES = ["assets/css/main.css", "assets/fonts/fonts.css"]
  .concat(VENDOR_SCRIPTS.map(function (v) { return v[1]; }))
  .concat(APP_SCRIPTS);
var ASSETS = {}; /* plain path -> {hashed, sha256, bytes} */
var PRECACHE = { core: [], optional: [], warm: [] };
function hashedName(rel, hash12) {
  return rel.replace(/(\.[^.]+)$/, "." + hash12 + "$1");
}
function assetRef(rel) {
  return ASSETS[rel] ? ASSETS[rel].hashed : rel;
}
/* Rewrite plain asset refs (already BASE_PATH-absolute) to hashed. */
function applyHashedRefs(html, base) {
  Object.keys(ASSETS).sort(function (a, b) { return b.length - a.length; })
    .forEach(function (rel) {
      html = html.split('"' + base + "/" + rel + '"')
        .join('"' + base + "/" + ASSETS[rel].hashed + '"');
    });
  return html;
}
/* Fonts + vendor swaps shared by buildPage and the 404 shell (the 404
   page previously bypassed them and still referenced CDNs — Phase 4
   fix; verify-build G14 now scans 404.html too). */
function swapFontsAndVendor(html, base) {
  html = mustReplace(html, '<link rel="preconnect" href="https://fonts.googleapis.com" />\n', "", "fonts preconnect 1");
  html = mustReplace(html, '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />\n', "", "fonts preconnect 2");
  html = mustReplace(html, '<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=IBM+Plex+Mono:wght@400;500;600&display=swap" rel="stylesheet" />\n',
    '<link rel="stylesheet" href="' + base + '/assets/fonts/fonts.css" />\n', "fonts stylesheet");
  VENDOR_SCRIPTS.forEach(function (v) {
    html = mustReplace(html, '<script defer src="' + v[0] + '"></script>',
      '<script defer src="' + base + "/" + v[1] + '"></script>', "vendor script " + v[1]);
  });
  return html;
}
function pathFor(lang, page) { return ctx.pagePath(lang, page); }
function urlFor(lang, page) { return SEO_BASE + pathFor(lang, page); }
/* href form: pagePath is base-relative, so internal links must carry
   BASE_PATH or they escape the project site (e.g. /how/ vs /PanKit/how/). */
function hrefFor(lang, page) { return (BASE_PATH || "") + pathFor(lang, page); }

function toolCardStatic(t, lang) {
  var p = hrefFor(lang, { type: "tool", id: t.slug });
  return '<a class="tcard" href="' + esc(p) + '" role="link" aria-label="' + esc(ctx.nameOverride(t.slug) || t.name) + ' — open tool">' +
    '<div class="tc-top"><span class="tc-icon" style="background:' + CATS[t.cat].tint + '">' + (ICONS[t.icon] || "") + '</span></div>' +
    '<h3>' + esc(ctx.locName(t)) + '</h3><p>' + esc(tmDescFor(t.slug, lang) || t.desc) + '</p>' +
    '<div class="tc-foot"><span class="chip live"><span class="dot"></span>' + esc(ctx.L("live")) + '</span>' +
    '<span class="chip"><span class="cat-dot" style="background:' + CATS[t.cat].color + '"></span>' + esc(ctx.locCat(t.cat)) + '</span>' +
    '<span class="tc-open">' + esc(ctx.L("openTool")) + '</span></div></a>';
}
function relatedTools(t, lang) {
  return TOOLS.filter(function (x) {
    return !x.aliasOf && x.slug !== t.slug &&
      (x.cat === t.cat || (DIRMAP[t.slug] || []).indexOf(x.cat) > -1);
  }).concat(TOOLS.filter(function (x) { return !x.aliasOf && x.slug !== t.slug; }))
    .filter(function (x, i, a) { return a.indexOf(x) === i; }).slice(0, 4);
}
/* Generic English steps for category-template tools — verbatim, the
   same text scale.js HOW_GENERIC_EN renders at runtime. */
var HOW_GENERIC_EN = [
  "Drop a file or type — everything is read locally, in this tab.",
  "Results update as you work. No upload wait, no “loading tool…” screen.",
  "Take the result with you. Nothing is kept on any server — there isn’t one."
];
function stepsStatic(t, lang) {
  /* Same step titles as the runtime (L step1t/2t/3t), steps resolved
     from the tool's mapped template (aliases resolve to the real tool).
     "no-how" -> null: the caller removes the section from the static
     HTML entirely. English: the English sub-template steps, or the
     generic steps for category-template tools. Non-English: the TM
     template steps — FATAL if missing, never a silent English
     fallback (that silent fallback was the full-run NO-GO). */
  var real = resolveReal(t.slug) || t;
  var tpl = HOW_MAPPING[real.slug];
  if (!tpl) {
    console.error("FATAL: how-mapping.json has no entry for " + real.slug);
    process.exit(2);
  }
  if (tpl === "no-how") return null;
  var steps;
  if (lang === "en") {
    steps = HOW_TEMPLATES_EN[tpl] || HOW_GENERIC_EN;
  } else {
    var entry = TM.templates && TM.templates[tpl] && TM.templates[tpl][lang];
    if (!entry || !Array.isArray(entry.steps) || entry.steps.length !== 3) {
      console.error("FATAL: TM has no how-template steps for " + tpl + "/" + lang +
        " (tool " + real.slug + ")");
      process.exit(2);
    }
    steps = entry.steps;
  }
  return '<div class="step"><b>' + esc(ctx.L("step1t")) + '</b><p>' + esc(steps[0] || "") + '</p></div>' +
    '<div class="step"><b>' + esc(ctx.L("step2t")) + '</b><p>' + esc(steps[1] || "") + '</p></div>' +
    '<div class="step"><b>' + esc(ctx.L("step3t")) + '</b><p>' + esc(steps[2] || "") + '</p></div>';
}
function privacyLine(t, lang) {
  /* Phase 3 fix round: the privacy line (#freeLine) comes from the TM —
     tm[realSlug][lang].privacy for every tool, except the HTTP Client,
     which uses tm.privacyLines.httpClient[lang].text ("nothing is
     uploaded" must never appear on it). English pages keep the registry
     text: L("freeLine") / L("freeLineHttp"). The runtime (scale.js
     applyLocale, app.js openTool) applies the same mapping, so the
     static page and the hydrated runtime agree in every language. */
  if (lang !== "en") {
    var p = tmPrivacyFor(t.slug, lang);
    if (p) return p;
  }
  if (t && t.slug === "http-client")
    return ctx.L("freeLineHttp");
  return ctx.L("freeLine");
}
function bridgeScript(page, lang) {
  /* Path-first routing + legacy #/ redirect. Runs before the app scripts.
     - Old #/ link on any generated page -> location.replace() to the path.
     - No hash on a prerendered page -> seed location.hash from this page's
       path (via history.replaceState, no extra history entry) so the SPA
       router, which reads the hash, opens this page. Skipped on file://. */
  var pageHash = hashForPage(page, lang);
  return '<script>\n/* PanKit prerender bridge (prototype): path-first routing + legacy #/ redirect. */\n' +
    '(function(){\n' +
    /* BASE is "" at root and "/PanKit" on GitHub Pages — never "/" — so
       the join BASE+"/"+... yields "/tools/..." at root, not the
       protocol-relative "//tools/..." the old BASE || "/" produced
       (that broke fresh legacy-hash loads and tool-page reloads on any
       root-served build: location.replace("//tools/x/") navigates to
       host "tools"). */
    '  var BASE=' + JSON.stringify(BASE_PATH) + ';\n' +
    '  var PAGE_HASH=' + JSON.stringify(pageHash) + ';\n' +
    '  var LANGS=' + JSON.stringify(LANG_CODES) + ';\n' +
    '  function hashToPath(h){\n' +
    '    var parts=h.replace(/^#\\//,"").split("/").filter(Boolean);\n' +
    '    var lang="en";\n' +
    '    if(parts.length&&LANGS.indexOf(parts[0])>-1){lang=parts[0];parts=parts.slice(1);}\n' +
    '    var pre=lang==="en"?"":lang+"/";\n' +
    '    if(!parts.length) return BASE+"/"+pre;\n' +
    '    if(parts[0]==="tool"&&parts[1]) return BASE+"/"+pre+"tools/"+parts[1]+"/";\n' +
    '    if(parts[0]==="cat"&&parts[1]) return BASE+"/"+pre+parts[1]+"/";\n' +
    '    if(parts[0]==="tools"||parts[0]==="languages"||parts[0]==="how"||parts[0]==="favorites"||parts[0]==="recent"||parts[0]==="contact"||parts[0]==="privacy") return BASE+"/"+pre+parts[0]+"/";\n' +
    '    return null;\n' +
    '  }\n' +
    '  if(location.protocol==="file:") return;\n' +
    '  var h=location.hash||"";\n' +
    '  if(h.indexOf("#/")===0){ var p=hashToPath(h); if(p&&p!==location.pathname) location.replace(p); return; }\n' +
    '  if(!h){ try{ history.replaceState(null,"",PAGE_HASH); }catch(e){ location.hash=PAGE_HASH; } }\n' +
    '})();\n</script>\n';
}
function guessBridgeScript() {
  /* 404.html variant: no fixed PAGE_HASH — guess the hash from the path. */
  return '<script>\n/* PanKit prerender bridge (404): guess the route from the path. */\n' +
    '(function(){\n' +
    /* Same normalisation as bridgeScript: BASE is "" at root, never "/". */
    '  var BASE=' + JSON.stringify(BASE_PATH) + ';\n' +
    '  var LANGS=' + JSON.stringify(LANG_CODES) + ';\n' +
    '  function pathToHash(p){\n' +
    '    if(p.slice(0,BASE.length)!==BASE) return "#/";\n' +
    '    var rest=p.slice(BASE.length).replace(/^\\/+|\\/+$/g,"");\n' +
    '    var seg=rest.split("/").filter(Boolean);\n' +
    '    var lang="en";\n' +
    '    if(seg.length&&LANGS.indexOf(seg[0])>-1){lang=seg[0];seg=seg.slice(1);}\n' +
    '    var pre=lang==="en"?"":lang+"/";\n' +
    '    if(!seg.length) return "#/"+pre;\n' +
    '    if(seg[0]==="tools"&&seg[1]) return "#/"+pre+"tool/"+seg[1];\n' +
    '    if(seg.length===1) return "#/"+pre+seg[0];\n' +
    '    return "#/"+pre;\n' +
    '  }\n' +
    '  if(location.protocol==="file:") return;\n' +
    '  if(!(location.hash||"").match(/^#\\//)){\n' +
    '    try{ history.replaceState(null,"",pathToHash(location.pathname)); }catch(e){ location.hash=pathToHash(location.pathname); }\n' +
    '  }\n' +
    '})();\n</script>\n';
}

function extractSection(html, id) {
  var re = new RegExp('<section class="blk[^>]* id="' + id + '"[\\s\\S]*?</section>');
  var m = html.match(re);
  if (!m) throw new Error("shell section missing: #" + id);
  return m[0];
}

function buildPage(page, lang, seo) {
  var html = SHELL;
  var dir = LANGSET[lang][3] || "ltr";
  var base = BASE_PATH || "";
  var homePath = hrefFor(lang, { type: "home" });

  /* <html> lang/dir — full BCP 47 tag (pt -> pt-BR, zh -> zh-Hans);
     URL paths and hreflang stay on the bare locale code. */
  html = html.replace('<html lang="en">', '<html lang="' + bcp47Lang(lang) + '" dir="' + dir + '">');

  /* title + description (from the shared updateSEO harvest) */
  html = html.replace(/<title>[^<]*<\/title>/, "<title>" + esc(seo.title) + "</title>");
  html = html.replace(/<meta name="description" content="[^"]*" \/>/,
    '<meta name="description" content="' + esc(seo.desc) + '" />');
  html = html.split('content="https://alihalaji.github.io/PanKit/assets/og.png"')
    .join('content="' + SEO_BASE + '/assets/og.png"');

  /* fonts + 5 eager CDN libs -> local paths (shared with 404 shell) */
  html = swapFontsAndVendor(html, base);

  /* No-third-party sentence (Support + Privacy bands) in the page
     language; runtime keeps it in sync on language switch. */
  html = mustReplace(html,
    '<span class="no-third-party">No third-party requests: libraries and fonts are served from this site.</span>',
    '<span class="no-third-party">' + esc(ctx.L("noThirdParty")) + "</span>", "noThirdParty");

  /* Generic chrome localisation (post-publish round): every element
     stamped data-i18n / data-i18n-html / data-i18n-aria / data-i18n-name
     in index.html is emitted in the page language on EVERY page type
     (the shell chrome is present site-wide), mirroring applyLocale()
     in scale.js so hydration is invisible. data-i18n elements carry
     plain text only by construction; data-i18n-html may carry <br/>. */
  html = html.replace(/<([a-zA-Z][\w-]*)([^>]*?) data-i18n="([A-Za-z0-9]+)"([^>]*?)>[^<]*<\/\1>/g,
    function (m, tag, pre, key, post) {
      return "<" + tag + pre + ' data-i18n="' + key + '"' + post + ">" + esc(ctx.L(key)) + "</" + tag + ">";
    });
  html = html.replace(/<([a-zA-Z][\w-]*)([^>]*?) data-i18n-html="([A-Za-z0-9]+)"([^>]*?)>[\s\S]*?<\/\1>/g,
    function (m, tag, pre, key, post) {
      return "<" + tag + pre + ' data-i18n-html="' + key + '"' + post + ">" + ctx.L(key) + "</" + tag + ">";
    });
  html = html.replace(/<[^>]*? data-i18n-aria="([A-Za-z0-9]+)"[^>]*?>/g, function (m, key) {
    return m.replace(/aria-label="[^"]*"/, 'aria-label="' + esc(ctx.L(key)) + '"');
  });
  html = html.replace(/<([a-zA-Z][\w-]*)([^>]*?) data-i18n-name="([a-z0-9-]+)"([^>]*?)>[^<]*<\/\1>/g,
    function (m, tag, pre, slug, post) {
      var t = TOOLMAP[slug];
      return "<" + tag + pre + ' data-i18n-name="' + slug + '"' + post + ">" +
        esc(t ? ctx.locName(t) : slug) + "</" + tag + ">";
    });
  html = html.replace(/<[^>]*? data-i18n-name-aria="([a-z0-9-]+)"[^>]*?>/g, function (m, slug) {
    var t = TOOLMAP[slug];
    return m.replace(/aria-label="[^"]*"/,
      'aria-label="' + esc((t ? ctx.locName(t) : slug) + " — " + ctx.L("openToolPlain")) + '"');
  });
  html = html.replace(/<span id="palFoot">[^<]*<\/span>/,
    '<span id="palFoot">★ = ' + esc(ctx.L("liveNow")) + " (" + REAL_TOOL_COUNT + " " +
    esc(ctx.L("toolsWord")) + " · 22)</span>");
  /* search placeholders, every page type (shell is site-wide) */
  [["heroSearch", "searchPh"], ["dirSearch", "dirPh"], ["smSearch", "smPh"], ["paletteInput", "palPh"]]
    .forEach(function (pair) {
      var re = new RegExp('(<input id="' + pair[0] + '"[^>]*placeholder=")[^"]*(")');
      html = html.replace(re, "$1" + esc(ctx.L(pair[1])) + "$2");
    });

  /* relative asset refs -> BASE_PATH-absolute (pages at depth break them) */
  html = html.split('href="assets/').join('href="' + base + '/assets/');
  html = html.split('src="assets/').join('src="' + base + '/assets/');
  html = html.split('href="manifest.webmanifest"').join('href="' + base + '/manifest.webmanifest"');

  /* Phase 4.1: plain asset refs -> content-hashed filenames */
  html = applyHashedRefs(html, base);

  /* internal #/ links -> path-form links (runtime click handlers still
     intercept them via data-route and navigate by hash, so no JS change).
     Longest hrefs first: "#/" is a prefix of "#/tools" etc. */
  var routeLinks = {
    "#/": homePath, "#/tools": hrefFor(lang, { type: "page", id: "tools" }),
    "#/recent": hrefFor(lang, { type: "page", id: "recent" }),
    "#/favorites": hrefFor(lang, { type: "page", id: "favorites" }),
    "#/how": hrefFor(lang, { type: "page", id: "how" }),
    "#/languages": hrefFor(lang, { type: "page", id: "languages" }),
    "#/privacy": base + "/privacy/", "#/contact": base + "/contact/"
  };
  Object.keys(routeLinks).sort(function (a, b) { return b.length - a.length; }).forEach(function (h) {
    html = html.split('href="' + h + '"').join('href="' + routeLinks[h] + '"');
  });

  /* SEO head block */
  var head = "";
  /* Flagged languages (TM _languageFlags, e.g. bho/mai): noindex. */
  if (seo.noindex) head += '<meta name="robots" content="noindex" />\n';
  seo.hreflang.forEach(function (h) {
    head += '<link rel="alternate" hreflang="' + h.lang + '" href="' + h.href + '" data-hl="1" />\n';
  });
  /* data-canon="1" on the static canonical and id="ldjson" on the static
     JSON-LD script: updateSEO()'s cleanup removes these static copies
     before appending fresh ones (same pattern as the hreflang links),
     so the live DOM holds exactly one canonical + one JSON-LD script
     after hydration instead of two identical copies. */
  head += '<link rel="canonical" href="' + seo.canonical + '" data-canon="1" />\n';
  /* Single localized OG/Twitter set: strip the shell's generic English
     og:/twitter: title/description/image first (platforms take the first
     occurrence, so duplicates made Arabic shares show English). */
  html = html.replace(/<meta (?:property="og:(?:title|description|image)"|name="twitter:(?:title|description|image)")[^>]*>\n/g, "");
  head += '<meta property="og:title" content="' + esc(seo.title) + '" />\n';
  head += '<meta property="og:description" content="' + esc(seo.desc) + '" />\n';
  head += '<meta property="og:url" content="' + seo.canonical + '" />\n';
  head += '<meta property="og:image" content="' + SEO_BASE + '/assets/og.png" />\n';
  head += '<meta name="twitter:title" content="' + esc(seo.title) + '" />\n';
  head += '<meta name="twitter:description" content="' + esc(seo.desc) + '" />\n';
  head += '<meta name="twitter:image" content="' + SEO_BASE + '/assets/og.png" />\n';
  head += '<script type="application/ld+json" id="ldjson">' + JSON.stringify(seo.jsonLd) + "</script>\n";
  html = html.replace("</head>", head + "</head>");

  /* routing bridge, first thing in <body> */
  html = html.replace("<body>", "<body>\n" + bridgeScript(page, lang));

  /* ---- per-type static content ---- */
  if (page.type === "tool") {
    var t = TOOLMAP[page.id];
    var real = resolveReal(page.id);
    html = mustReplace(html, '<div id="homeView">', '<div id="homeView" hidden>', "homeView");
    html = mustReplace(html, '<div id="toolView" hidden>', '<div id="toolView">', "toolView");
    html = mustReplace(html, '<span id="crumbCat"></span>',
      '<span id="crumbCat">' + esc(ctx.locCat(real.cat)) + " · " + esc(ctx.L("toolsWord")) + "</span>", "crumbCat");
    html = mustReplace(html, '<span id="freeLine">Free · No upload · No sign-up</span>',
      '<span id="freeLine">' + esc(privacyLine(real, lang)) + "</span>", "freeLine");
    html = mustReplace(html, '<span class="tc-icon" id="toolIcon"></span>',
      '<span class="tc-icon" id="toolIcon" style="background:' + CATS[real.cat].tint + '">' + (ICONS[real.icon] || "") + "</span>", "toolIcon");
    /* h1 + desc use the ALIAS's own name/desc (its registry entry); the
       mount point uses the REAL tool (openTool builds the survivor).
       #toolDesc: the TM desc in the page language — alias pages use the
       RESOLVED real tool's TM desc (the TM has no alias entries);
       English keeps the alias's own registry desc. */
    html = mustReplace(html, "<h1 id=\"toolName\"></h1>",
      '<h1 id="toolName">' + esc(ctx.locName(t)) + "</h1>", "toolName");
    html = mustReplace(html, "<p id=\"toolDesc\"></p>",
      '<p id="toolDesc">' + esc(tmDescFor(page.id, lang) || t.desc) + "</p>", "toolDesc");
    html = mustReplace(html, '<div id="toolBody"></div>',
      '<div id="toolBody" data-tool="' + real.slug + '" data-prerendered="1"></div>', "toolBody");
    /* How section: absent from the static HTML for "no-how" tools
       (stepsStatic returns null) — the runtime setToolSteps() removes /
       re-creates the same element on tool and language switches. */
    var stepsHtml = stepsStatic(real, lang);
    html = mustReplace(html, '<div class="steps" id="toolSteps"></div>',
      stepsHtml === null ? "" :
        '<div class="steps" id="toolSteps">' + stepsHtml + "</div>", "toolSteps");
    var rel = relatedTools(real, lang).map(function (x) { return toolCardStatic(x, lang); }).join("\n");
    html = mustReplace(html, '<div class="cards" id="relatedCards"></div>',
      '<div class="cards" id="relatedCards">\n' + rel + "\n</div>", "relatedCards");
  } else if (page.type === "cat") {
    var tools = DIRECTORY.filter(function (d) { return d[1].indexOf(page.id) > -1; })
      .map(function (d) { return TOOLMAP[d[0]]; })
      .filter(function (x) { return x && !x.aliasOf; });
    var count = tools.length;
    html = mustReplace(html, '<div id="homeView">', '<div id="homeView" hidden>', "homeView");
    html = mustReplace(html, '<div id="catView" hidden>', '<div id="catView">', "catView");
    html = mustReplace(html, '<span id="catCrumb"></span>',
      '<span id="catCrumb">' + esc(ctx.locCat(page.id)) + "</span>", "catCrumb");
    html = mustReplace(html, '<span class="tc-icon" id="catIcon"></span>',
      '<span class="tc-icon" id="catIcon" style="background:' + CATS[page.id].tint + '">' +
      (count && ICONS[tools[0].icon] ? ICONS[tools[0].icon] : "") + "</span>", "catIcon");
    html = mustReplace(html, "<h1 id=\"catName\"></h1>",
      '<h1 id="catName">' + esc(ctx.locCat(page.id)) + "</h1>", "catName");
    html = mustReplace(html, "<p id=\"catDesc\"></p>",
      '<p id="catDesc">' + esc(CATS[page.id].desc) + " " + count + " " + esc(ctx.L("catTools")) + "</p>", "catDesc");
    var cards = tools.map(function (x) { return toolCardStatic(x, lang); }).join("\n");
    html = mustReplace(html, '<div class="cards" id="catCards"></div>',
      '<div class="cards" id="catCards">\n' + cards + "\n</div>", "catCards");
  } else if (page.type === "home") {
    /* Localise the hero chrome statically (runtime applyLocale() rewrites
       the same strings on load, so hydration is invisible). */
    var hero = [
      ["brandSub", "brandSub"], ["navLive", "navLive"], ["navAll", "navAll"],
      ["navRoad", "navRoad"], ["sbLabel", "searchLabel"], ["heroH1", "heroH1"],
      ["heroLede", "lede"], ["heroGo", "go"], ["quickLabel", "popular"],
      ["dzT", "dzT"], ["dzD", "dzD"], ["dzBrowse", "dzB"],
      ["liveT", "liveT"], ["liveD", "liveD"], ["catsT", "catsT"], ["catsD", "catsD"]
    ];
    hero.forEach(function (pair) {
      /* Non-greedy to the element's closing tag: heroH1/lede/dzD contain
         <br/> and <strong> markup, so [^<]* would never match. */
      var re = new RegExp('(<[^>]*id="' + pair[0] + '"[^>]*>)[\\s\\S]*?(</\\w+>)', "");
      html = html.replace(re, function (m, a, c) { return a + ctx.L(pair[1]) + c; });
    });
    html = html.replace(/(<input id="heroSearch"[^>]*placeholder=")[^"]*(")/,
      "$1" + esc(ctx.L("searchPh")) + "$2");
    /* static bento (same markup renderBento10() produces, as real links) */
    var bento = CAT_ORDER.map(function (key) {
      return '<a class="cat-card" href="' + esc(hrefFor(lang, { type: "cat", id: key })) + '" aria-label="' +
        esc(ctx.locCat(key)) + " — " + CAT_LISTINGS[key] + " " + esc(ctx.L("toolsWord")) + '">' +
        '<span class="cat-ic" aria-hidden="true">' + (ICONS[{ images: "image", pdf: "pdf", data: "table", developer: "braces", text: "type", design: "palette", files: "zip", utilities: "sliders", business: "diff", social: "swap", security: "key", media: "convert" }[key]] || "") + "</span>" +
        '<span class="cc-text"><h3>' + esc(ctx.locCat(key)) + "</h3>" +
        '<span class="cc-count">' + CAT_LISTINGS[key] + " " + esc(ctx.L("toolsWord")) + "</span></span></a>";
    }).join("\n");
    html = mustReplace(html, '<div class="bento" id="bento"></div>',
      '<div class="bento" id="bento">\n' + bento + "\n</div>", "bento");
  } else if (page.type === "page") {
    var viewMap = {
      tools: "toolsView", languages: "moreView", how: "howView",
      favorites: "collectionView", recent: "collectionView",
      contact: "contactView", privacy: "privacyView"
    };
    var viewId = viewMap[page.id];
    html = mustReplace(html, '<div id="homeView">', '<div id="homeView" hidden>', "homeView");
    html = mustReplace(html, '<div id="' + viewId + '" hidden>', '<div id="' + viewId + '">', viewId);
    if (page.id === "tools") {
      /* Move the directory section out of the (hidden) home view into the
         tools slot — one node, no duplicate id. Runtime appendChild()s it
         again (no-op) and renderDirectory() fills #dirList on load. */
      var dirSec = extractSection(html, "directory");
      html = html.replace(dirSec, "");
      var rows = DIRECTORY.filter(function (d) { return !(TOOLMAP[d[0]] && TOOLMAP[d[0]].aliasOf); })
        .map(function (d) {
          var primary = d[1][0] || "utilities";
          return '<a class="dir-row" href="' + esc(hrefFor(lang, { type: "tool", id: d[0] })) + '">' +
            '<span class="cat-dot" style="background:' + (CATS[primary] ? CATS[primary].color : "var(--ink3)") + '"></span>' +
            '<span class="dr-name">' + esc(ctx.locTitle(d[0])) + "</span>" +
            '<span class="chip">' + esc(ctx.locCat(primary)) + "</span>" +
            (d[1].length > 1 ? '<span class="chip more">+' + (d[1].length - 1) + " " + esc(ctx.L("moreChip")) + "</span>" : "") +
            '<span class="dr-open">' + esc(ctx.L("openTool")) + "</span></a>";
        }).join("\n");
      dirSec = dirSec.replace('<div class="dir-list" id="dirList"></div>',
        '<div class="dir-list" id="dirList">\n' + rows + "\n</div>");
      dirSec = dirSec.replace(/(<span class="dir-count" id="dirCount"><\/span>)/,
        '<span class="dir-count" id="dirCount">' + REAL_TOOL_COUNT + " / " + REAL_TOOL_COUNT + " " + esc(ctx.L("toolsWord")) + "</span>");
      html = mustReplace(html, '<div id="toolsSlot"></div>',
        '<div id="toolsSlot">\n' + dirSec + "\n</div>", "toolsSlot");
    }
    if (page.id === "languages") {
      /* Same move for the languages + sitemap sections into #moreSlot.
         The interim hash clarification (#smNote) is kept verbatim — it is
         only deleted when prerendering lands (full build). */
      var langSec = extractSection(html, "languages");
      var seoSec = extractSection(html, "seo");
      html = html.replace(langSec, "").replace(seoSec, "");
      var grid = LANG_CODES.map(function (code) {
        var l = LANGSET[code];
        return '<a class="lang-card' + (code === lang ? " on" : "") + '" href="' + esc(hrefFor(code, { type: "home" })) + '">' +
          "<b>" + esc(l[2]) + "</b><span>" + esc(l[1]) + " · " + esc(code.toUpperCase()) + "</span>" +
          '<span class="lc-meta"><span class="chip">' + l[4] + " " + esc(ctx.L("urlsWord")) + "</span>" +
          (l[3] === "rtl" ? '<span class="chip">RTL</span>' : "") +
          (code === lang ? '<span class="chip live"><span class="dot"></span>' + esc(ctx.L("live")) + "</span>" : "") +
          "</span></a>";
      }).join("\n");
      langSec = langSec.replace('<div class="lang-grid" id="langGrid"></div>',
        '<div class="lang-grid" id="langGrid">\n' + grid + "\n</div>");
      html = mustReplace(html, '<div id="moreSlot"></div>',
        '<div id="moreSlot">\n' + langSec + "\n" + seoSec + "\n</div>", "moreSlot");
    }
    if (page.id === "favorites" || page.id === "recent") {
      var eyebrow = ctx.L(page.id === "recent" ? "collRecentEyebrow" : "collFavEyebrow");
      var title = ctx.L(page.id === "recent" ? "collRecentTitle" : "collFavTitle");
      var desc = ctx.L(page.id === "recent" ? "collRecentDesc" : "collFavDesc");
      /* generic data-i18n already emitted the favorites defaults;
         rewrite eyebrow/title for the actual collection kind */
      html = html.replace(/(<span class="eyebrow" id="collectionEyebrow"[^>]*>)[^<]*(<\/span>)/,
        "$1" + esc(eyebrow) + "$2");
      html = html.replace(/(<h1 id="collectionTitle"[^>]*>)[^<]*(<\/h1>)/,
        "$1" + esc(title) + "$2");
      html = mustReplace(html, '<p id="collectionDesc"></p>',
        '<p id="collectionDesc">' + esc(desc) + "</p>", "collectionDesc");
      html = mustReplace(html, '<div class="empty-note" id="collectionEmpty" hidden></div>',
        '<div class="empty-note" id="collectionEmpty">' +
        esc(ctx.L(page.id === "recent" ? "collRecentEmpty" : "collFavEmpty")) +
        "</div>", "collectionEmpty");
    }
  }
  return html;
}

/* ---------- output: copy static tree, then generate ---------- */
function copyTree(src, dst, skip) {
  fs.mkdirSync(dst, { recursive: true });
  fs.readdirSync(src).forEach(function (name) {
    if (skip.indexOf(name) > -1) return;
    var s = path.join(src, name), d = path.join(dst, name);
    var st = fs.statSync(s);
    if (st.isDirectory()) copyTree(s, d, []);
    else fs.copyFileSync(s, d);
  });
}
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
copyTree(ROOT, OUT, [".git", "scripts", ".github", "dist", "vendor-out", "node_modules", ".DS_Store", "assets-src"]);
/* Binary brand assets (PNG/ICO icons, OG/social images) are generated
   at build time by scripts/make-icons.js from committed SVGs, since
   binaries cannot be committed through the UTF-8-only push connector.
   Any legacy base64 assets under assets-src/ are still decoded here. */
(function decodeBinaryAssets(dir, rel) {
  if (!fs.existsSync(dir)) return;
  fs.readdirSync(dir).forEach(function (name) {
    var p = path.join(dir, name), r = rel ? rel + "/" + name : name;
    if (fs.statSync(p).isDirectory()) return decodeBinaryAssets(p, r);
    if (!/\.b64$/.test(name)) return;
    var out = path.join(OUT, r.replace(/\.b64$/, ""));
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, Buffer.from(fs.readFileSync(p, "utf8").replace(/\s+/g, ""), "base64"));
    log("binary asset decoded: " + r.replace(/\.b64$/, ""));
  });
})(path.join(ROOT, "assets-src"), "");
log("static tree copied to " + OUT);
var iconSizes = require("./make-icons.js").generateIcons(ROOT, OUT);
log("brand icons generated: " + JSON.stringify(iconSizes));

if (VENDOR_DIR) {
  var vSrc = path.resolve(VENDOR_DIR);
  /* vendor + fonts + ocr (Phase 3, fix 6): the OCR language data must be
     copied too, or the local langPath (assets/ocr/) 404s in the build. */
  [["vendor", "assets/vendor"], ["fonts", "assets/fonts"], ["ocr", "assets/ocr"]].forEach(function (pair) {
    var from = path.join(vSrc, pair[0]);
    if (!fs.existsSync(from)) { log("WARNING: vendor dir missing " + pair[0] + " — skipped"); return; }
    copyTree(from, path.join(OUT, pair[1]), []);
    log("vendor copied: " + pair[0] + " -> " + pair[1]);
  });
}

/* Phase 4.1/4.4/4.5: hash assets in dist, then emit the generated
   sw.js precache lists from the same manifest. Plain copies stay as
   compatibility aliases. Missing files (sample build without
   --vendor-dir: vendor5/fonts.css/jszip) are skipped, never fatal —
   the full CI build has them and verify-build G14 gates their
   presence there via the manifest. */
(function hashAssetsAndEmitSW() {
  ASSET_FILES.forEach(function (rel) {
    var p = path.join(OUT, rel);
    if (!fs.existsSync(p)) { log("WARNING: asset missing, not hashed: " + rel); return; }
    var buf = fs.readFileSync(p);
    var sha = crypto.createHash("sha256").update(buf).digest("hex");
    var hashed = hashedName(rel, sha.slice(0, 12));
    fs.writeFileSync(path.join(OUT, hashed), buf);
    ASSETS[rel] = { hashed: hashed, sha256: sha, bytes: buf.length };
  });
  log("hashed assets: " + Object.keys(ASSETS).length + " files (plain aliases retained)");

  function refIfExists(rel) {
    return fs.existsSync(path.join(OUT, rel)) ? assetRef(rel) : null;
  }
  function list(rels) {
    return rels.map(refIfExists).filter(Boolean);
  }
  /* First-paint shell + HEIC builder + JSZip (HEIC batch ZIP). */
  PRECACHE.core = ["./", "manifest.webmanifest",
    "assets/icons/icon.svg", "assets/icons/icon-maskable.svg",
    "assets/icons/favicon.svg", "assets/loading.svg", "assets/loading-dark.svg"]
    .concat(list([
      "assets/css/main.css", "assets/fonts/fonts.css",
      "assets/js/data.js", "assets/js/i18n.js", "assets/js/app.js",
      "assets/js/shared.js", "assets/js/tools/leap-heic.js",
      "assets/js/lang-picker.js", "assets/js/scale.js",
      "assets/vendor/jszip.min.js"
    ]));
  /* HEIC converter: precached, install-failure-isolated in sw.js. */
  PRECACHE.optional = list(["assets/vendor/heic2any.min.js"]);
  /* Warmed after registration: everything else the page loads eagerly. */
  PRECACHE.warm = list(["assets/js/tools-shared.js"]
    .concat(APP_SCRIPTS.filter(function (rel) {
      return rel.indexOf("assets/js/tools/") === 0 &&
        rel !== "assets/js/tools/leap-heic.js";
    }))
    .concat(VENDOR_SCRIPTS.map(function (v) { return v[1]; })
      .filter(function (rel) { return rel !== "assets/vendor/jszip.min.js"; })));

  var swPath = path.join(OUT, "sw.js");
  var sw = fs.readFileSync(swPath, "utf8");
  [["CORE", PRECACHE.core], ["OPTIONAL", PRECACHE.optional], ["WARM", PRECACHE.warm]]
    .forEach(function (pair) {
      var re = new RegExp("/\\*" + pair[0] + ":START\\*/[\\s\\S]*?/\\*" + pair[0] + ":END\\*/");
      if (!re.test(sw)) throw new Error("sw.js marker missing: " + pair[0]);
      sw = sw.replace(re, "/*" + pair[0] + ":START*/\nvar " + pair[0] + " = " +
        JSON.stringify(pair[1], null, 2) + ";\n/*" + pair[0] + ":END*/");
    });
  fs.writeFileSync(swPath, sw, "utf8");
  log("sw.js precache: core " + PRECACHE.core.length + ", optional " +
    PRECACHE.optional.length + ", warm " + PRECACHE.warm.length);
})();

/* visible h1 text + shown view id, recorded in the manifest so
   verify-build can check the right h1 is the visible one. */
function visibleH1(page, lang) {
  var strip = function (s) { return String(s).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(); };
  if (page.type === "tool") return { view: "toolView", h1: strip(ctx.locName(TOOLMAP[page.id])) };
  if (page.type === "cat") return { view: "catView", h1: strip(ctx.locCat(page.id)) };
  if (page.type === "home") return { view: "homeView", h1: strip(ctx.L("heroH1")) };
  var map = {
    tools: ["toolsView", strip(ctx.L("toolsH1"))],
    languages: ["moreView", strip(ctx.L("langH1"))],
    how: ["howView", strip(ctx.L("howH1"))],
    favorites: ["collectionView", strip(ctx.L("collFavTitle"))],
    recent: ["collectionView", strip(ctx.L("collRecentTitle"))],
    contact: ["contactView", strip(ctx.L("contactH1"))],
    privacy: ["privacyView", strip(ctx.L("privPageH1"))]
  };
  return { view: map[page.id][0], h1: map[page.id][1] };
}

var pages = pageList();
log("generating " + pages.length + " pages (" + MODE + " mode, langs: " + (MODE === "full" ? "all 22" : LANGS.join(",")) + ")");
var manifest = {
  mode: MODE, basePath: BASE_PATH, seoBase: SEO_BASE,
  generatedAt: new Date().toISOString(),
  langs: MODE === "full" ? LANG_CODES : LANGS,
  /* Languages excluded from every sitemap (TM _languageFlags
     inSitemap:false — bho/mai until a native speaker reviews). Their
     pages are still generated (noindex + canonical to hi); verify-build
     G9 checks that from this list and the TM. */
  excludedFromSitemap: Object.keys(LANG_FLAGS).filter(function (l) { return LANG_FLAGS[l].inSitemap === false; }),
  /* Phase 4: plain -> hashed asset map + SW precache lists, so
     verify-build G14 can prove every hashed reference and every
     precache URL resolves in dist. */
  assets: ASSETS, precache: PRECACHE,
  pages: [], aliases: [], sitemapUrls: []
};
var genT0 = Date.now();
pages.forEach(function (item) {
  var seo = seoFor(item.page, item.lang);
  var html = buildPage(item.page, item.lang, seo);
  var rel = seo.pagePath.replace(/^\//, "") + "index.html";
  var outPath = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html, "utf8");
  var vis = visibleH1(item.page, item.lang);
  var rec = { path: seo.pagePath, file: rel, lang: item.lang, type: item.page.type, id: item.page.id || null, canonical: seo.canonical, bytes: Buffer.byteLength(html), view: vis.view, h1: vis.h1, noindex: !!seo.noindex };
  /* Sitemap (plan §1.2/§4.4): home + categories + tool slugs (incl.
     aliases) + contact/privacy = 11,442 in full mode (12,586 before the
     bho/mai exclusion: 2 flagged languages x 572 URLs each). The 5
     page-type views are real paths but are NOT sitemap URLs.
     Flagged languages (TM _languageFlags inSitemap:false, e.g. bho/mai)
     never enter any sitemap. */
  var inSitemap = item.page.type !== "page" ||
    item.page.id === "contact" || item.page.id === "privacy";
  if (LANG_FLAGS[item.lang] && LANG_FLAGS[item.lang].inSitemap === false) inSitemap = false;
  rec.inSitemap = inSitemap;
  manifest.pages.push(rec);
  if (inSitemap) manifest.sitemapUrls.push(seo.pagePath);
  if (item.page.type === "tool" && TOOLMAP[item.page.id] && TOOLMAP[item.page.id].aliasOf)
    manifest.aliases.push({ path: seo.pagePath, canonical: seo.canonical, resolvesTo: resolveReal(item.page.id).slug });
});
var genMs = Date.now() - genT0;

/* ---------- sitemaps + robots + 404 + manifest ---------- */
function sitemapXml(urls) {
  var out = ['<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'];
  urls.forEach(function (u) {
    out.push("<url><loc>" + SEO_BASE + u + "</loc><lastmod>2026-12-06</lastmod></url>");
  });
  out.push("</urlset>");
  return out.join("\n") + "\n";
}
var byLang = {};
manifest.sitemapUrls.forEach(function (u) {
  var seg = u.split("/").filter(Boolean);
  var lang = "en";
  if (seg.length && LANGSET[seg[0]]) lang = seg[0];
  (byLang[lang] = byLang[lang] || []).push(u);
});
var indexParts = ['<?xml version="1.0" encoding="UTF-8"?>',
  '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'];
Object.keys(byLang).sort().forEach(function (code) {
  fs.writeFileSync(path.join(OUT, "sitemap-" + code + ".xml"), sitemapXml(byLang[code]), "utf8");
  indexParts.push("<sitemap><loc>" + SEO_BASE + "/sitemap-" + code + ".xml</loc><lastmod>2026-12-06</lastmod></sitemap>");
});
indexParts.push("</sitemapindex>");
fs.writeFileSync(path.join(OUT, "sitemap.xml"), indexParts.join("\n") + "\n", "utf8");
fs.writeFileSync(path.join(OUT, "robots.txt"),
  "User-agent: *\nAllow: /\n\nSitemap: " + SEO_BASE + "/sitemap.xml\n", "utf8");

/* 404.html: en home shell + path-guessing bridge (no fixed PAGE_HASH).
   Phase 4 fix: it now gets the same fonts/vendor/hashed-asset
   transforms as every generated page (it previously still referenced
   CDN scripts + Google Fonts). */
(function build404() {
  var seo = seoFor({ type: "home" }, "en");
  var html = SHELL;
  html = html.replace('<html lang="en">', '<html lang="en" dir="ltr">');
  html = html.replace(/<title>[^<]*<\/title>/, "<title>" + esc(seo.title) + "</title>");
  html = html.replace(/<meta name="description" content="[^"]*" \/>/,
    '<meta name="description" content="' + esc(seo.desc) + '" />');
  html = html.split('content="https://alihalaji.github.io/PanKit/assets/og.png"')
    .join('content="' + SEO_BASE + '/assets/og.png"');
  html = swapFontsAndVendor(html, BASE_PATH);
  html = html.split('href="assets/').join('href="' + BASE_PATH + '/assets/');
  html = html.split('src="assets/').join('src="' + BASE_PATH + '/assets/');
  html = html.split('href="manifest.webmanifest"').join('href="' + BASE_PATH + '/manifest.webmanifest"');
  html = applyHashedRefs(html, BASE_PATH);
  html = html.replace("</head>", '<link rel="canonical" href="' + seo.canonical + '" data-canon="1" />\n</head>');
  html = html.replace("<body>", "<body>\n" + guessBridgeScript());
  fs.writeFileSync(path.join(OUT, "404.html"), html, "utf8");
})();

manifest.counts = {
  pages: manifest.pages.length,
  sitemapUrls: manifest.sitemapUrls.length,
  aliases: manifest.aliases.length,
  bytesTotal: manifest.pages.reduce(function (s, p) { return s + p.bytes; }, 0)
};
/* Phase 4 precache byte totals ("./" stores the generated home page). */
function precacheBytes(list) {
  return list.reduce(function (s, rel) {
    var p = path.join(OUT, rel === "./" ? "index.html" : rel);
    return s + (fs.existsSync(p) ? fs.statSync(p).size : 0);
  }, 0);
}
manifest.precacheBytes = {
  core: precacheBytes(PRECACHE.core),
  optional: precacheBytes(PRECACHE.optional),
  warm: precacheBytes(PRECACHE.warm)
};
log("precache bytes: core " + manifest.precacheBytes.core + ", optional " +
  manifest.precacheBytes.optional + ", warm " + manifest.precacheBytes.warm);
manifest.genMs = genMs;
fs.writeFileSync(path.join(OUT, "build-manifest.json"), JSON.stringify(manifest, null, 2), "utf8");

log("done: " + manifest.pages.length + " pages, " + manifest.sitemapUrls.length +
  " sitemap URLs, " + manifest.aliases.length + " alias pages, " +
  (manifest.counts.bytesTotal / 1024).toFixed(1) + " KiB HTML, generation " + genMs +
  " ms (" + (genMs / manifest.pages.length).toFixed(2) + " ms/page), total " + (Date.now() - t0) + " ms");
log("output: " + OUT);
