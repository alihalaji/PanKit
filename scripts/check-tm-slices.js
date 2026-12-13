#!/usr/bin/env node
/* Toolnest — per-language TM source-slice consistency check.
   The slices in data/i18n/tm/<lang>.json are the source of truth; the
   canonical TM object is assembled from them in memory by
   scripts/tm-assemble.js. The former monolithic tm-pilot2.json must not
   be required by the build or checks.
   This validates exact language/tool/template/privacy coverage, shared
   flags and metadata, entry shape, and that assembly round-trips every
   slice entry without loss. */
"use strict";
var fs = require("fs");
var path = require("path");
var ROOT = path.resolve(__dirname, "..");
var failures = [], passes = [];
function fail(m){ failures.push(m); }
function pass(m){ passes.push(m); }
function deepEqual(a,b){ return JSON.stringify(a) === JSON.stringify(b); }
var assembler = require("./tm-assemble.js");
var slices, tm;
try {
  slices = assembler.loadSlices(ROOT);
  tm = assembler.assembleTM(ROOT);
} catch (e) {
  console.error("FATAL: TM slices are inconsistent (" + e.message + ")");
  process.exit(2);
}
var langs = tm._meta.languages, tools = tm._meta.tools;
langs.forEach(function(lang){
  var slice = slices[lang], bad = [];
  if (slice._meta.tools !== tools.length) bad.push("_meta.tools");
  if (!deepEqual(slice._languageFlags, tm._languageFlags)) bad.push("_languageFlags");
  tools.forEach(function(slug){
    var e = slice[slug];
    if (!e || typeof e.desc !== "string" || !e.desc ||
        typeof e.privacy !== "string" || !e.privacy ||
        !deepEqual(e, tm[slug][lang])) bad.push(slug);
  });
  Object.keys(tm.templates).forEach(function(id){
    var e = slice.templates[id];
    if (!e || !Array.isArray(e.steps) || e.steps.length !== 3 ||
        e.steps.some(function(x){ return typeof x !== "string" || !x; }) ||
        !deepEqual(e, tm.templates[id][lang])) bad.push("templates." + id);
  });
  Object.keys(tm.privacyLines).forEach(function(key){
    var e = slice.privacyLines[key];
    if (!e || typeof e.text !== "string" || !e.text ||
        !deepEqual(e, tm.privacyLines[key][lang])) bad.push("privacyLines." + key);
  });
  if (bad.length) fail(lang + ": inconsistent slice entries: " + bad.slice(0,8).join(", "));
  else pass(lang + ": source slice complete, " + tools.length + " tools, templates " +
    Object.keys(tm.templates).length + ", privacyLines " + Object.keys(tm.privacyLines).length +
    ", assembly round-trip exact");
});
if (fs.existsSync(path.join(ROOT, "data/i18n/tm-pilot2.json")))
  fail("data/i18n/tm-pilot2.json still exists; slices must be the only TM source");
else pass("monolithic tm-pilot2.json absent; build/checks assemble TM from slices");
passes.forEach(function(p){ console.log("PASS " + p); });
if (failures.length) {
  console.log("\nFAIL (" + failures.length + "):");
  failures.forEach(function(f){ console.log("  - " + f); });
  process.exit(1);
}
console.log("\nAll TM slice checks passed (" + passes.length + " checks).");
