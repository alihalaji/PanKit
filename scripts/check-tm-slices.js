#!/usr/bin/env node
/* Toolnest — per-language TM slice consistency check.
   Node, zero dependencies. Run: node scripts/check-tm-slices.js
   (run before push, like scripts/check-registry.js).
   Exit 0 on pass; non-zero with a failure list on fail.
   Checks, for every language in the full TM's _meta.languages:
     (a) data/i18n/tm/<lang>.json exists and parses
     (b) the slice covers all 375 tools (no missing, no extra tool keys)
     (c) every tool entry deep-equals the full TM's entry for that language
     (d) templates (per template ID: 12 category + 12 sub-templates)
         and privacyLines (standard + httpClient) deep-equal the full
         TM's entries for that language
     (e) _languageFlags deep-equals the full TM's _languageFlags
     (f) slice _meta.language matches the file, and _meta.source names the
         canonical TM
   Any mismatch fails loudly — a stale or hand-edited slice must never
   ship. Re-run scripts/split-tm.js to regenerate slices from the
   canonical TM (data/i18n/tm-pilot2.json, never modified).
*/
"use strict";

var fs = require("fs");
var path = require("path");

var ROOT = path.resolve(__dirname, "..");
var failures = [];
var passes = [];

function fail(msg) { failures.push(msg); }
function pass(msg) { passes.push(msg); }
function deepEqual(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

var tm;
try {
  tm = JSON.parse(fs.readFileSync(path.join(ROOT, "data/i18n/tm-pilot2.json"), "utf8"));
} catch (e) {
  console.error("FATAL: could not read data/i18n/tm-pilot2.json (" + e.message + ")");
  process.exit(2);
}

var langs = (tm._meta && tm._meta.languages) || [];
if (!langs.length) {
  console.error("FATAL: TM has no _meta.languages");
  process.exit(2);
}

var toolSlugs = Object.keys(tm).filter(function (k) {
  return k !== "_meta" && k !== "_languageFlags" && k !== "templates" && k !== "privacyLines";
});
var toolSet = new Set(toolSlugs);
var metaKeys = ["_meta", "_languageFlags", "templates", "privacyLines"];

/* ---------- per-language slice checks ---------- */
langs.forEach(function (lang) {
  var rel = "data/i18n/tm/" + lang + ".json";
  var slice;
  try {
    slice = JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));
  } catch (e) {
    fail("(a) " + rel + " missing or unparseable: " + e.message);
    return;
  }

  /* (f) slice _meta */
  if (!slice._meta || slice._meta.language !== lang) {
    fail("(f) " + rel + ": _meta.language is " +
      (slice._meta && slice._meta.language) + ", expected " + lang);
  } else if (slice._meta.source !== "data/i18n/tm-pilot2.json") {
    fail("(f) " + rel + ": _meta.source is " + slice._meta.source +
      ", expected data/i18n/tm-pilot2.json");
  }

  /* (e) _languageFlags */
  if (!deepEqual(slice._languageFlags, tm._languageFlags)) {
    fail("(e) " + rel + ": _languageFlags differs from the full TM");
  }

  /* (b) tool coverage */
  var sliceTools = Object.keys(slice).filter(function (k) { return metaKeys.indexOf(k) < 0; });
  var missing = toolSlugs.filter(function (s) { return sliceTools.indexOf(s) < 0; });
  var extra = sliceTools.filter(function (s) { return !toolSet.has(s); });
  if (missing.length) fail("(b) " + rel + ": missing " + missing.length + " tools: " + missing.slice(0, 5).join(", ") + (missing.length > 5 ? " …" : ""));
  if (extra.length) fail("(b) " + rel + ": extra tool keys: " + extra.join(", "));

  /* (c) tool entries deep-equal the full TM */
  var badTools = [];
  toolSlugs.forEach(function (slug) {
    if (slice[slug] && !deepEqual(slice[slug], tm[slug][lang])) badTools.push(slug);
  });
  if (badTools.length) fail("(c) " + rel + ": " + badTools.length + " tool entries differ from the full TM: " + badTools.slice(0, 5).join(", ") + (badTools.length > 5 ? " …" : ""));

  /* (d) templates + privacyLines */
  var badTemplates = [];
  Object.keys(tm.templates).forEach(function (cat) {
    if (!slice.templates || !deepEqual(slice.templates[cat], tm.templates[cat][lang])) badTemplates.push(cat);
  });
  if (badTemplates.length) fail("(d) " + rel + ": templates differ for: " + badTemplates.join(", "));
  var badPrivacy = [];
  Object.keys(tm.privacyLines).forEach(function (key) {
    if (!slice.privacyLines || !deepEqual(slice.privacyLines[key], tm.privacyLines[key][lang])) badPrivacy.push(key);
  });
  if (badPrivacy.length) fail("(d) " + rel + ": privacyLines differ for: " + badPrivacy.join(", "));

  if (!missing.length && !extra.length && !badTools.length &&
      !badTemplates.length && !badPrivacy.length) {
    pass(lang + ": slice parses, " + sliceTools.length + " tools, all entries " +
      "== full TM (templates " + Object.keys(tm.templates).length +
      ", privacyLines " + Object.keys(tm.privacyLines).length + ")");
  }
});

/* ---------- no stray slices ---------- */
(function () {
  var dir = path.join(ROOT, "data/i18n/tm");
  var files = [];
  try { files = fs.readdirSync(dir).filter(function (f) { return /\.json$/.test(f); }); } catch (e) { /* missing dir: already failed per language above */ }
  var stray = files.filter(function (f) { return langs.indexOf(f.replace(/\.json$/, "")) < 0; });
  if (stray.length) fail("stray slice files (no language in the full TM): " + stray.join(", "));
  if (files.length !== langs.length) {
    fail("expected " + langs.length + " slice files, found " + files.length);
  } else if (!stray.length) {
    pass("exactly " + langs.length + " slice files, one per language in _meta.languages");
  }
})();

passes.forEach(function (p) { console.log("PASS " + p); });
if (failures.length) {
  console.log("\nFAIL (" + failures.length + "):");
  failures.forEach(function (f) { console.log("  - " + f); });
  process.exit(1);
}
console.log("\nAll TM slice checks passed.");
process.exit(0);
