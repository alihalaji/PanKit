#!/usr/bin/env node
/* Legacy name retained for discoverability. The per-language files in
   data/i18n/tm/ are now the source of truth, so there is nothing to split.
   With no arguments this validates slice assembly. With --out PATH it
   writes an assembled canonical TM only to that explicit path (for a
   one-off comparison); it refuses to recreate the removed repository
   monolith data/i18n/tm-pilot2.json. */
"use strict";
var fs = require("fs");
var path = require("path");
var ROOT = path.resolve(__dirname, "..");
var tm = require("./tm-assemble.js").assembleTM(ROOT);
var i = process.argv.indexOf("--out");
if (i < 0) {
  console.log("TM slices are the source of truth; assembled " +
    tm._meta.tools.length + " tools x " + tm._meta.languages.length +
    " languages in memory. Nothing written.");
  process.exit(0);
}
var out = process.argv[i + 1];
if (!out) { console.error("FATAL: --out requires a path"); process.exit(2); }
var resolved = path.resolve(out);
if (resolved === path.join(ROOT, "data/i18n/tm-pilot2.json")) {
  console.error("FATAL: refusing to recreate removed data/i18n/tm-pilot2.json");
  process.exit(2);
}
fs.writeFileSync(resolved, JSON.stringify(tm, null, 2) + "\n", "utf8");
console.log("Wrote assembled TM to " + resolved);
