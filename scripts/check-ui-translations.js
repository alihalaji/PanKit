#!/usr/bin/env node
/* Inside-tool stage A+B+C coverage: every source string in
   scripts/ui-source.json must exist (non-empty, same placeholder count)
   in its split payload (stage A: data/i18n/ui/<lang>.json; stages B+C:
   data/i18n/ui-tool/<lang>.json), and every panel-gap title in
   panels/<lang>.json. Stage-C keys containing {n} must carry a CLDR
   plural-form object with exactly the categories Intl.PluralRules
   selects for that language (pt = pt-BR, zh = zh-Hans; mai falls back
   to en-US rules in current ICU, which is what the runtime will do). */
"use strict";
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const src = JSON.parse(fs.readFileSync(path.join(__dirname, "ui-source.json"), "utf8"));
const langs = ["ar","bho","bn","de","es","fr","hi","id","ja","kn","ko","mai","nl","pl","pt","ru","ta","te","ur","vi","zh"];
function pluralCats(lang) {
  const tag = lang === "pt" ? "pt-BR" : lang === "zh" ? "zh-Hans" : lang;
  return new Intl.PluralRules(tag).resolvedOptions().pluralCategories;
}
function placeholders(s) { return (s.match(/\{n\}|\{…\}/g) || []).length; }
const stageCSet = new Set(src.stageC || []);
let bad = 0;
for (const lang of langs) {
  const cats = pluralCats(lang);
  for (const [kind, keys] of [["ui", src.strings], ["ui-tool", (src.stageB || []).concat(src.stageC || [])], ["panels", src.panelGap]]) {
    const file = path.join(root, "data/i18n", kind, lang + ".json");
    let data;
    try { data = JSON.parse(fs.readFileSync(file, "utf8")); }
    catch (e) { console.log("FAIL " + lang + " " + kind + " unreadable: " + e.message); bad++; continue; }
    if ((kind === "ui" || kind === "ui-tool") && Object.keys(data).length !== keys.length) {
      console.log("FAIL " + lang + " ui keys " + Object.keys(data).length + " != " + keys.length); bad++;
    }
    for (const k of keys) {
      if (!(k in data)) { console.log("FAIL " + lang + " " + kind + " missing: " + k); bad++; continue; }
      const v = data[k];
      /* Plural objects only for stage-C keys: two stage A/B strings
         contain a literal {n} (rename-pattern documentation). */
      if (kind === "ui-tool" && stageCSet.has(k) && k.indexOf("{n}") > -1) {
        if (!v || typeof v !== "object") { console.log("FAIL " + lang + " plural not object: " + k); bad++; continue; }
        const got = Object.keys(v).sort().join(",");
        if (got !== cats.slice().sort().join(",")) {
          console.log("FAIL " + lang + " plural cats " + got + " != " + cats.join(",") + ": " + k); bad++;
        }
        for (const c of cats) {
          const form = v[c];
          if (typeof form !== "string" || !form) { console.log("FAIL " + lang + " plural empty " + c + ": " + k); bad++; }
          else if (placeholders(form) !== placeholders(k) || form.indexOf("{n}") < 0) {
            console.log("FAIL " + lang + " plural placeholder count " + c + ": " + k); bad++;
          }
        }
      } else if (typeof v !== "string" || !v) {
        console.log("FAIL " + lang + " " + kind + " not non-empty string: " + k); bad++;
      } else if (placeholders(k) !== placeholders(v)) {
        console.log("FAIL " + lang + " " + kind + " placeholder count: " + k); bad++;
      }
    }
  }
}
if (bad) { console.log("\n" + bad + " problem(s)"); process.exit(1); }
console.log("PASS inside-tool stage A+B+C: " + (src.strings.length + (src.stageB || []).length + (src.stageC || []).length) + " UI keys split A/B+C (" +
  (src.stageC || []).filter(k => k.indexOf("{n}") > -1).length + " plural) + " + src.panelGap.length +
  " panel-gap titles x " + langs.length + " languages");
