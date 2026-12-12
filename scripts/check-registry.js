#!/usr/bin/env node
/* Toolnest — registry consistency check (Phase 2, item 2.5).
   Zero dependencies. Run: node scripts/check-registry.js
   Exit 0 on pass; non-zero with a failure list on fail.
   Checks:
     (a) data/tools.json tools[] == data.js TOOLS (slug sets + every field)
         and tools.json directory[] == data.js DIRECTORY
     (b) exactly 559 unique BUILDERS definitions (definition-only regex)
     (c) 0 real slugs without a builder
     (d) 0 orphan builders (a builder whose slug is in neither tools nor aliases;
         alias slugs intentionally keep BUILDERS definitions, so they are not orphans)
     (e) every alias resolves in <= 3 hops to a real tool
     (f) CAT_LISTINGS == DIRECTORY-derived counts == tools.json listingCounts
     (g) LOCALES counts == sitemap formula (574 en / 572 others; total 12,586)
*/
"use strict";

var fs = require("fs");
var path = require("path");
var vm = require("vm");

var ROOT = path.resolve(__dirname, "..");
var failures = [];
var passes = [];

function fail(msg) { failures.push(msg); }
function pass(msg) { passes.push(msg); }
function read(rel) { return fs.readFileSync(path.join(ROOT, rel), "utf8"); }
function deepEqual(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

/* ---------- load the registry in a vm (same order as index.html) ---------- */
var ctx = { location: { hash: "" } }; /* i18n.js reads location.hash once at top level */
vm.createContext(ctx);
try {
  vm.runInContext(read("assets/js/data.js"), ctx, { filename: "assets/js/data.js" });
  vm.runInContext(read("assets/js/i18n.js"), ctx, { filename: "assets/js/i18n.js" });
} catch (e) {
  console.error("FATAL: could not load data.js / i18n.js in vm: " + e.message);
  process.exit(2);
}
var TOOLS = ctx.TOOLS, DIRECTORY = ctx.DIRECTORY, CAT_LISTINGS = ctx.CAT_LISTINGS,
    CAT_ORDER = ctx.CAT_ORDER, LOCALES = ctx.LOCALES;

var toolsJson;
try {
  toolsJson = JSON.parse(read("data/tools.json"));
} catch (e) {
  console.error("FATAL: could not parse data/tools.json: " + e.message);
  process.exit(2);
}

/* ---------- (a) tools.json tools[] == data.js TOOLS ---------- */
(function checkToolsJson() {
  var jsonTools = toolsJson.tools;
  var bySlug = {};
  var dupJson = [];
  jsonTools.forEach(function (t) {
    if (bySlug[t.slug]) dupJson.push(t.slug); else bySlug[t.slug] = t;
  });
  if (dupJson.length) fail("(a) duplicate slugs in tools.json tools[]: " + dupJson.join(", "));

  var dataSlugs = TOOLS.map(function (t) { return t.slug; });
  var jsonSlugs = jsonTools.map(function (t) { return t.slug; });
  var dataSet = new Set(dataSlugs), jsonSet = new Set(jsonSlugs);
  var onlyData = dataSlugs.filter(function (s) { return !jsonSet.has(s); });
  var onlyJson = jsonSlugs.filter(function (s) { return !dataSet.has(s); });
  if (onlyData.length) fail("(a) slugs in data.js TOOLS but not tools.json: " + onlyData.join(", "));
  if (onlyJson.length) fail("(a) slugs in tools.json but not data.js TOOLS: " + onlyJson.join(", "));

  var fieldDiffs = [];
  TOOLS.forEach(function (t) {
    var o = bySlug[t.slug];
    if (!o) return;
    var keys = new Set(Object.keys(t).concat(Object.keys(o)));
    keys.forEach(function (k) {
      if (!deepEqual(t[k], o[k])) {
        fieldDiffs.push(t.slug + "." + k + " (data.js=" + JSON.stringify(t[k]) +
          " tools.json=" + JSON.stringify(o[k]) + ")");
      }
    });
  });
  if (fieldDiffs.length) fail("(a) field diffs tools.json vs data.js TOOLS:\n    - " + fieldDiffs.join("\n    - "));

  var orderDiff = TOOLS.some(function (t, i) { return jsonTools[i] && t.slug !== jsonTools[i].slug; });
  if (orderDiff) fail("(a) tools.json tools[] order differs from data.js TOOLS order");

  if (!deepEqual(toolsJson.directory, DIRECTORY)) {
    fail("(a) tools.json directory[] differs from data.js DIRECTORY");
  }
  if (!onlyData.length && !onlyJson.length && !fieldDiffs.length && !orderDiff &&
      deepEqual(toolsJson.directory, DIRECTORY) && !dupJson.length) {
    pass("(a) tools.json tools[] (559) == data.js TOOLS, slug sets + all fields + order; directory[] matches");
  }
})();

/* ---------- (b) BUILDERS definitions (definition-only regex) ---------- */
/* Definition syntax: BUILDERS["slug"] = function(...) — at any indent.
   Excluded by construction: internal workbench calls BUILDERS["slug"](...)
   (no "= function"), computed keys BUILDERS[expr], and comments. */
var builderSlugs = [];
var builderFiles = {};
(function checkBuilders() {
  var dir = path.join(ROOT, "assets/js");
  var files = [];
  (function walk(d) {
    fs.readdirSync(d).forEach(function (name) {
      var p = path.join(d, name);
      if (fs.statSync(p).isDirectory()) walk(p);
      else if (/\.js$/.test(name)) files.push(p);
    });
  })(dir);
  var defRe = /BUILDERS\["([a-z0-9-]+)"\]\s*=\s*function/g;
  var rawRe = /BUILDERS\[/g;
  var rawHits = 0, dupDefs = [];
  var seen = new Set();
  files.forEach(function (f) {
    var src = fs.readFileSync(f, "utf8");
    rawHits += (src.match(rawRe) || []).length;
    var m;
    while ((m = defRe.exec(src)) !== null) {
      if (seen.has(m[1])) dupDefs.push(m[1]); else seen.add(m[1]);
      builderSlugs.push(m[1]);
      builderFiles[m[1]] = path.relative(ROOT, f);
    }
  });
  if (builderSlugs.length !== 559) {
    fail("(b) expected 559 BUILDERS definitions, found " + builderSlugs.length);
  }
  if (dupDefs.length) fail("(b) duplicate BUILDERS definitions: " + dupDefs.join(", "));
  if (builderSlugs.length === 559 && !dupDefs.length) {
    pass("(b) 559 unique BUILDERS definitions (" + rawHits +
      " raw BUILDERS[ hits scanned; the rest are internal workbench calls / comments, excluded by the definition-only regex)");
  }
})();

var builderSet = new Set(builderSlugs);
var realSlugs = TOOLS.filter(function (t) { return !t.aliasOf; }).map(function (t) { return t.slug; });
var aliasMap = {};
TOOLS.filter(function (t) { return t.aliasOf; }).forEach(function (t) { aliasMap[t.slug] = t.aliasOf; });
var allSlugs = new Set(TOOLS.map(function (t) { return t.slug; }));

/* ---------- (c) real slugs without a builder ---------- */
(function () {
  var missing = realSlugs.filter(function (s) { return !builderSet.has(s); });
  if (missing.length) fail("(c) real slugs without a builder (" + missing.length + "): " + missing.join(", "));
  else pass("(c) 0 real slugs without a builder (" + realSlugs.length + " real tools)");
})();

/* ---------- (d) orphan builders ---------- */
(function () {
  var orphans = builderSlugs.filter(function (s) { return !allSlugs.has(s); });
  if (orphans.length) fail("(d) orphan builders (" + orphans.length + "): " + orphans.join(", "));
  else pass("(d) 0 orphan builders (alias slugs with builders are workbench sub-components, not orphans)");
})();

/* ---------- (e) aliases resolve in <= 3 hops ---------- */
(function () {
  var bad = [];
  Object.keys(aliasMap).forEach(function (slug) {
    var hops = 0, cur = slug, seen = new Set([slug]);
    while (aliasMap[cur]) {
      cur = aliasMap[cur];
      hops++;
      if (seen.has(cur)) { bad.push(slug + " (cycle at " + cur + ")"); return; }
      seen.add(cur);
      if (hops > 3) { bad.push(slug + " (>3 hops)"); return; }
    }
    if (!allSlugs.has(cur)) bad.push(slug + " (target missing: " + cur + ")");
    else if (aliasMap[cur]) bad.push(slug + " (resolves to alias, not a real tool)");
  });
  var n = Object.keys(aliasMap).length;
  if (bad.length) fail("(e) aliases failing to resolve in <=3 hops (" + bad.length + "): " + bad.join("; "));
  else pass("(e) all " + n + " aliases resolve in <=3 hops to a real tool");
})();

/* ---------- (f) CAT_LISTINGS == DIRECTORY-derived == tools.json listingCounts ---------- */
(function () {
  var derived = {};
  DIRECTORY.forEach(function (d) {
    d[1].forEach(function (c) { derived[c] = (derived[c] || 0) + 1; });
  });
  var total = Object.keys(derived).reduce(function (s, k) { return s + derived[k]; }, 0);
  var cats = CAT_ORDER.slice().sort();
  var derivedCats = Object.keys(derived).sort();
  if (!deepEqual(cats, derivedCats)) {
    fail("(f) category keys mismatch: CAT_ORDER=" + cats.join(",") + " derived=" + derivedCats.join(","));
  }
  CAT_ORDER.forEach(function (c) {
    if (CAT_LISTINGS[c] !== derived[c]) {
      fail("(f) CAT_LISTINGS." + c + "=" + CAT_LISTINGS[c] + ", DIRECTORY-derived=" + derived[c]);
    }
    if (!toolsJson.listingCounts || toolsJson.listingCounts[c] !== derived[c]) {
      fail("(f) tools.json listingCounts." + c + "=" +
        (toolsJson.listingCounts ? toolsJson.listingCounts[c] : "missing") + ", DIRECTORY-derived=" + derived[c]);
    }
  });
  var extraJson = toolsJson.listingCounts ?
    Object.keys(toolsJson.listingCounts).filter(function (c) { return CAT_ORDER.indexOf(c) < 0; }) : [];
  if (extraJson.length) fail("(f) extra keys in tools.json listingCounts: " + extraJson.join(", "));
  if (total !== 707) fail("(f) DIRECTORY-derived listing total is " + total + ", expected 707");
  var catTotal = CAT_ORDER.reduce(function (s, c) { return s + (CAT_LISTINGS[c] || 0); }, 0);
  if (catTotal !== 707) fail("(f) CAT_LISTINGS total is " + catTotal + ", expected 707");
  if (!failures.some(function (f) { return f.indexOf("(f)") === 0; })) {
    pass("(f) CAT_LISTINGS == DIRECTORY-derived counts == tools.json listingCounts; total 707 listings");
  }
})();

/* ---------- (g) LOCALES counts == sitemap formula ---------- */
(function () {
  var perLocale = 1 + CAT_ORDER.length + DIRECTORY.length; // 1 home + 12 cats + 559 entries
  var expectedTotal = 0, bad = [];
  if (LOCALES.length !== 22) bad.push("expected 22 locales, found " + LOCALES.length);
  LOCALES.forEach(function (l) {
    var expected = perLocale + (l[0] === "en" ? 2 : 0); // en also carries contact & privacy
    expectedTotal += expected;
    if (l[4] !== expected) bad.push(l[0] + ": LOCALES count " + l[4] + ", expected " + expected);
  });
  if (expectedTotal !== 12586) bad.push("formula total is " + expectedTotal + ", expected 12586");
  if (bad.length) fail("(g) " + bad.join("; "));
  else pass("(g) LOCALES counts == sitemap formula: en 574, 21 others 572; total 12,586 " +
    "((1+12+559)*22+2)");
})();

/* ---------- report ---------- */
passes.forEach(function (p) { console.log("PASS " + p); });
if (failures.length) {
  console.log("\nFAIL (" + failures.length + "):");
  failures.forEach(function (f) { console.log("  - " + f); });
  process.exit(1);
}
console.log("\nAll registry checks passed.");
process.exit(0);
