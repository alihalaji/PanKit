#!/usr/bin/env node
/* Inside-tool stage A+B+C coverage: every source string in
   scripts/ui-source.json must exist (non-empty, same placeholder count)
   in the single tool-only payload data/i18n/ui/<lang>.json, and every
   panel-gap title in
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
  for (const [kind, keys] of [["ui", src.strings.concat(src.stageB || [], src.stageC || [])], ["panels", src.panelGap]]) {
    const file = path.join(root, "data/i18n", kind, lang + ".json");
    let data;
    try { data = JSON.parse(fs.readFileSync(file, "utf8")); }
    catch (e) { console.log("FAIL " + lang + " " + kind + " unreadable: " + e.message); bad++; continue; }
    if (kind === "ui" && Object.keys(data).length !== keys.length) {
      console.log("FAIL " + lang + " ui keys " + Object.keys(data).length + " != " + keys.length); bad++;
    }
    for (const k of keys) {
      if (!(k in data)) { console.log("FAIL " + lang + " " + kind + " missing: " + k); bad++; continue; }
      const v = data[k];
      /* Plural objects only for stage-C keys: two stage A/B strings
         contain a literal {n} (rename-pattern documentation). */
      if (kind === "ui" && stageCSet.has(k) && k.indexOf("{n}") > -1) {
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
/* Placeholder-order guard. All {…} tokens are identical, so a swapped
   order in a translation cannot be detected semantically from the
   strings alone. Strongest sound approximation: every multi-placeholder
   pattern is registered in ui-source.json placeholderOrder with typed
   roles per slot and a hash of each language's order-verified value.
   Any edit to a registered value (incl. a placeholder swap) fails here
   until a human re-verifies slot order against the builder call site
   and updates the hash. New multi-placeholder patterns without a
   registry entry also fail. */
const crypto = require("crypto");
const orderReg = src.placeholderOrder || {};
const allKeys = src.strings.concat(src.stageB || [], src.stageC || []);
for (const k of allKeys) {
  if (placeholders(k) >= 2 && !orderReg[k]) {
    console.log("FAIL placeholderOrder missing registry entry: " + k); bad++;
  }
}
const uiCache = {};
for (const lang of langs)
  uiCache[lang] = JSON.parse(fs.readFileSync(path.join(root, "data/i18n/ui", lang + ".json"), "utf8"));
for (const [k, entry] of Object.entries(orderReg)) {
  if (!allKeys.includes(k)) { console.log("FAIL placeholderOrder stale entry: " + k); bad++; continue; }
  if (!entry.roles || entry.roles.length !== placeholders(k)) {
    console.log("FAIL placeholderOrder roles length: " + k); bad++; continue;
  }
  for (const lang of langs) {
    const data = uiCache[lang];
    const h2 = crypto.createHash("sha256")
      .update(typeof data[k] === "object"
        ? JSON.stringify(Object.fromEntries(Object.entries(data[k]).sort()))
        : JSON.stringify(data[k]))
      .digest("hex").slice(0, 12);
    if (h2 !== entry.verified[lang]) {
      console.log("FAIL placeholderOrder unverified change " + lang + ": " + k +
        " (re-verify slot order vs builder call site, then update hash)"); bad++;
    }
  }
}
if (bad) { console.log("\n" + bad + " problem(s)"); process.exit(1); }
console.log("PASS inside-tool stage A+B+C: " + (src.strings.length + (src.stageB || []).length + (src.stageC || []).length) + " UI keys in single tool-only file (" +
  (src.stageC || []).filter(k => k.indexOf("{n}") > -1).length + " plural) + " + src.panelGap.length +
  " panel-gap titles x " + langs.length + " languages");
