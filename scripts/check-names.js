#!/usr/bin/env node
/* Toolnest — tool-names source check (2026-12-12 names build).
   Validates data/i18n/names/<lang>.json for all 21 non-English
   languages: every one of the 559 catalogue slugs present (no extras),
   srcHash == sha256(English name), name non-empty, Latin rules
   (scripts/names-rules.js — same rules as verify-build G13, applied to
   the source files), incl. the 2026-12-12 pre-publish abbreviation
   rule: Latin-script names carry the local abbreviation with the Latin
   one parenthesized ("Calculadora de IVA (VAT)") and stay <= 40 chars
   (> 40 fails for Latin-script languages; reported as information for
   the others, where te/mai gcd-lcm already exceed it). Duplicate names
   are information. Exit 0 = pass, 1 = fail. Run before every push. */
"use strict";
var fs = require("fs");
var path = require("path");
var crypto = require("crypto");
var rules = require("./names-rules.js");

var ROOT = path.join(__dirname, "..");
function readJson(rel) { return JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8")); }
function sha(s) { return crypto.createHash("sha256").update(s, "utf8").digest("hex"); }

var tools = readJson("data/tools.json").tools;
var LANGS = rules.NON_LATIN_LANGS.concat(rules.LATIN_LANGS);
var failures = [], info = [];

LANGS.forEach(function (lang) {
  var file;
  try {
    file = readJson("data/i18n/names/" + lang + ".json");
  } catch (e) {
    failures.push(lang + ": cannot read data/i18n/names/" + lang + ".json (" + e.message + ")");
    return;
  }
  var cognates = (file._meta && file._meta.cognates) || [];
  if (rules.LATIN_LANGS.indexOf(lang) > -1 && !cognates.length)
    failures.push(lang + ": _meta.cognates missing (Latin-script language needs its cognate list)");
  var seen = {}, dups = [], long = [], latinCount = 0, strictCount = 0;
  tools.forEach(function (t) {
    var e = file[t.slug];
    if (!e || !e.name) { failures.push(lang + "/" + t.slug + ": missing name"); return; }
    if (e.srcHash !== sha(t.name))
      failures.push(lang + "/" + t.slug + ": srcHash mismatch (English name changed since translation?)");
    if (seen[e.name] && seen[e.name] !== t.slug) dups.push(e.name + " (" + seen[e.name] + ", " + t.slug + ")");
    seen[e.name] = t.slug;
    if ([...e.name].length > 40) long.push(t.slug + " (" + [...e.name].length + "): " + e.name);
    if (/[A-Za-z]/.test(e.name)) latinCount++;
    if (rules.NON_LATIN_LANGS.indexOf(lang) > -1) {
      var bad = rules.checkNonLatinName(e.name);
      if (bad.length)
        failures.push(lang + "/" + t.slug + ": non-keep Latin " + JSON.stringify(bad) + " in " + JSON.stringify(e.name));
    } else {
      var r = rules.checkLatinName(e.name, t.name, cognates);
      if (r.fail)
        failures.push(lang + "/" + t.slug + ": name identical to English, composed only of non-cognate words: " + JSON.stringify(e.name));
      if (r.strict) strictCount++;
      var badParen = rules.checkParenthesizedAbbrevs(e.name);
      if (badParen.length)
        failures.push(lang + "/" + t.slug + ": parenthesized abbreviation not keep/financial " + JSON.stringify(badParen) + " in " + JSON.stringify(e.name));
      if ([...e.name].length > 40)
        failures.push(lang + "/" + t.slug + ": name >40 chars (" + [...e.name].length + "): " + JSON.stringify(e.name));
    }
  });
  Object.keys(file).forEach(function (k) {
    if (k === "_meta") return;
    if (!tools.some(function (t) { return t.slug === k; }))
      failures.push(lang + "/" + k + ": slug not in catalogue");
  });
  info.push(lang + ": 559 names, " + latinCount + " contain Latin" +
    (rules.LATIN_LANGS.indexOf(lang) > -1 ? ", " + strictCount + " identical-to-English with non-cognate word (info)" : "") +
    (long.length ? ", >40 chars: " + long.join("; ") : ", none >40 chars") +
    (dups.length ? ", duplicates: " + dups.join("; ") : ", no duplicates"));
});

info.forEach(function (l) { console.log("  " + l); });
if (failures.length) {
  console.error("check-names FAIL (" + failures.length + "):");
  failures.slice(0, 40).forEach(function (f) { console.error("  " + f); });
  if (failures.length > 40) console.error("  … and " + (failures.length - 40) + " more");
  process.exit(1);
}
console.log("check-names PASS: 21 languages × 559 names, srcHashes match, Latin rules clean");
