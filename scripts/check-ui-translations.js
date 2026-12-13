#!/usr/bin/env node
/* Inside-tool stage A+B coverage: every source string in scripts/ui-source.json
   must exist (non-empty, same {…} placeholder count) in every
   data/i18n/ui/<lang>.json, and every panel-gap title in panels/<lang>.json. */
"use strict";
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const src = JSON.parse(fs.readFileSync(path.join(__dirname, "ui-source.json"), "utf8"));
const langs = ["ar","bho","bn","de","es","fr","hi","id","ja","kn","ko","mai","nl","pl","pt","ru","ta","te","ur","vi","zh"];
let bad = 0;
for (const lang of langs) {
  for (const [kind, keys] of [["ui", src.strings.concat(src.stageB || [])], ["panels", src.panelGap]]) {
    const file = path.join(root, "data/i18n", kind, lang + ".json");
    let data;
    try { data = JSON.parse(fs.readFileSync(file, "utf8")); }
    catch (e) { console.log("FAIL " + lang + " " + kind + " unreadable: " + e.message); bad++; continue; }
    if (kind === "ui" && Object.keys(data).length !== keys.length) {
      console.log("FAIL " + lang + " ui keys " + Object.keys(data).length + " != " + keys.length); bad++;
    }
    for (const k of keys) {
      if (!(k in data) || typeof data[k] !== "string" || !data[k]) { console.log("FAIL " + lang + " " + kind + " missing: " + k); bad++; }
      else if ((k.match(/\{…\}/g) || []).length !== (data[k].match(/\{…\}/g) || []).length) {
        console.log("FAIL " + lang + " " + kind + " placeholder count: " + k); bad++;
      }
    }
  }
}
if (bad) { console.log("\n" + bad + " problem(s)"); process.exit(1); }
console.log("PASS inside-tool stage A+B: " + (src.strings.length + (src.stageB || []).length) + " UI keys + " + src.panelGap.length +
  " panel-gap titles x " + langs.length + " languages");
