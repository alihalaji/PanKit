#!/usr/bin/env node
/* Toolnest — split the Phase 3 translation memory into per-language
   runtime payloads.
   Node, zero dependencies. Run: node scripts/split-tm.js
   Exit 0 on pass; non-zero with a failure list on fail.

   Reads the canonical TM (data/i18n/tm-pilot2.json — NEVER modified by
   this script; it stays the build-time source of truth for
   scripts/prerender.js and scripts/check-translations.js) and writes
   data/i18n/tm/<lang>.json for every language in _meta.languages.

   Each slice holds, for that language only:
     - every tool's entry for that language (375 tools; aliases have no
       entries in the TM and resolve to the real tool at runtime, exactly
       as the full TM works)
     - that language's templates (per template ID: 12 category +
       12 input/output sub-templates, resolved per tool through
       data/i18n/how-mapping.json; per-tool entries carry desc +
       privacy only, no how)
     - that language's privacyLines (standard + httpClient)
     - _languageFlags (the full object, unchanged)
     - minimal _meta (language, version, source, engine, tools)
   Slices are byte-faithful in content to the full TM for that language:
   entries are deep-copied verbatim — no re-translation, no edits.

   Re-run after any change to tm-pilot2.json, then run
   scripts/check-tm-slices.js (which fails loudly on any drift) before
   pushing. The runtime (assets/js/scale.js loadTM) fetches only the
   current language's slice; the full TM is never fetched by the browser.
*/
"use strict";

var fs = require("fs");
var path = require("path");

var ROOT = path.resolve(__dirname, "..");
var TM_PATH = path.join(ROOT, "data/i18n/tm-pilot2.json");
var OUT_DIR = path.join(ROOT, "data/i18n/tm");

var failures = [];

function fail(msg) { failures.push(msg); }

var tm;
try {
  tm = JSON.parse(fs.readFileSync(TM_PATH, "utf8"));
} catch (e) {
  console.error("FATAL: could not read data/i18n/tm-pilot2.json (" + e.message + ")");
  process.exit(2);
}

var langs = (tm._meta && tm._meta.languages) || [];
if (!langs.length) {
  console.error("FATAL: TM has no _meta.languages");
  process.exit(2);
}
if (!tm._languageFlags) {
  console.error("FATAL: TM has no _languageFlags");
  process.exit(2);
}
if (!tm.templates || !tm.privacyLines) {
  console.error("FATAL: TM is missing templates and/or privacyLines");
  process.exit(2);
}

var toolSlugs = Object.keys(tm).filter(function (k) {
  return k !== "_meta" && k !== "_languageFlags" && k !== "templates" && k !== "privacyLines";
});
if (toolSlugs.length !== 375) {
  console.error("FATAL: expected 375 tools in the TM, found " + toolSlugs.length);
  process.exit(2);
}

fs.mkdirSync(OUT_DIR, { recursive: true });

langs.forEach(function (lang) {
  var slice = {};
  slice._meta = {
    language: lang,
    version: tm._meta.version,
    source: "data/i18n/tm-pilot2.json",
    engine: tm._meta.engine,
    tools: toolSlugs.length
  };
  slice._languageFlags = JSON.parse(JSON.stringify(tm._languageFlags));

  slice.templates = {};
  Object.keys(tm.templates).forEach(function (cat) {
    var entry = tm.templates[cat] && tm.templates[cat][lang];
    if (!entry) { fail(lang + ": templates." + cat + " has no entry"); return; }
    slice.templates[cat] = JSON.parse(JSON.stringify(entry));
  });

  slice.privacyLines = {};
  Object.keys(tm.privacyLines).forEach(function (key) {
    var entry = tm.privacyLines[key] && tm.privacyLines[key][lang];
    if (!entry) { fail(lang + ": privacyLines." + key + " has no entry"); return; }
    slice.privacyLines[key] = JSON.parse(JSON.stringify(entry));
  });

  toolSlugs.forEach(function (slug) {
    var entry = tm[slug] && tm[slug][lang];
    if (!entry) { fail(lang + ": tool " + slug + " has no entry"); return; }
    slice[slug] = JSON.parse(JSON.stringify(entry));
  });

  fs.writeFileSync(
    path.join(OUT_DIR, lang + ".json"),
    JSON.stringify(slice, null, 2) + "\n",
    "utf8"
  );
  var bytes = fs.statSync(path.join(OUT_DIR, lang + ".json")).size;
  console.log("wrote data/i18n/tm/" + lang + ".json (" + bytes + " bytes)");
});

if (failures.length) {
  console.log("\nFAIL (" + failures.length + "):");
  failures.forEach(function (f) { console.log("  - " + f); });
  process.exit(1);
}
console.log("\nSplit complete: " + langs.length + " slices, " + toolSlugs.length +
  " tools each. data/i18n/tm-pilot2.json untouched.");
process.exit(0);
