"use strict";
/* Assemble the canonical translation-memory object in memory from the
   per-language source-of-truth slices in data/i18n/tm/<lang>.json.
   The former monolithic data/i18n/tm-pilot2.json is intentionally not a
   repository/build input. This module never writes the assembled object. */
var fs = require("fs");
var path = require("path");

var LANGUAGES = ["ar", "bho", "bn", "de", "es", "fr", "hi", "id", "ja",
  "kn", "ko", "mai", "nl", "pl", "pt", "ru", "ta", "te", "ur", "vi", "zh"];
var META_KEYS = ["_meta", "_languageFlags", "templates", "privacyLines"];

function sameJson(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
function keysOf(obj) { return Object.keys(obj || {}); }
function assertSameKeys(label, actual, expected) {
  if (!sameJson(actual, expected)) {
    throw new Error(label + " keys differ: got [" + actual.join(",") +
      "], expected [" + expected.join(",") + "]");
  }
}

function loadSlices(root) {
  var dir = path.join(root, "data/i18n/tm");
  var files = fs.readdirSync(dir).filter(function (f) { return /\.json$/.test(f); }).sort();
  var expectedFiles = LANGUAGES.map(function (lang) { return lang + ".json"; }).sort();
  assertSameKeys("TM slice files", files, expectedFiles);

  var slices = {};
  LANGUAGES.forEach(function (lang) {
    var rel = "data/i18n/tm/" + lang + ".json";
    var slice;
    try { slice = JSON.parse(fs.readFileSync(path.join(root, rel), "utf8")); }
    catch (e) { throw new Error("could not read " + rel + " (" + e.message + ")"); }
    if (!slice || typeof slice !== "object" || Array.isArray(slice))
      throw new Error(rel + " is not a JSON object");
    if (!slice._meta || slice._meta.language !== lang)
      throw new Error(rel + " _meta.language does not match its filename");
    if (!slice._languageFlags || !slice.templates || !slice.privacyLines)
      throw new Error(rel + " is missing _languageFlags/templates/privacyLines");
    slices[lang] = slice;
  });
  return slices;
}

function assembleTM(root) {
  root = root || path.resolve(__dirname, "..");
  var slices = loadSlices(root);
  var first = slices[LANGUAGES[0]];
  var tools = keysOf(first).filter(function (k) { return META_KEYS.indexOf(k) < 0; });
  var templateIds = keysOf(first.templates);
  var privacyKeys = keysOf(first.privacyLines);
  if (tools.length !== 375)
    throw new Error("TM slices: expected 375 tools, found " + tools.length);
  if (!templateIds.length || !privacyKeys.length)
    throw new Error("TM slices: templates/privacyLines must not be empty");

  LANGUAGES.forEach(function (lang) {
    var slice = slices[lang];
    assertSameKeys("TM slice " + lang + " tool", keysOf(slice).filter(function (k) {
      return META_KEYS.indexOf(k) < 0;
    }), tools);
    assertSameKeys("TM slice " + lang + " template", keysOf(slice.templates), templateIds);
    assertSameKeys("TM slice " + lang + " privacy", keysOf(slice.privacyLines), privacyKeys);
    if (!sameJson(slice._languageFlags, first._languageFlags))
      throw new Error("TM slice " + lang + " _languageFlags differs from " + LANGUAGES[0]);
    if (slice._meta.version !== first._meta.version ||
        slice._meta.engine !== first._meta.engine ||
        slice._meta.tools !== tools.length)
      throw new Error("TM slice " + lang + " _meta version/engine/tools is inconsistent");
    tools.forEach(function (slug) {
      if (!slice[slug] || typeof slice[slug] !== "object")
        throw new Error("TM slice " + lang + " has no entry for " + slug);
    });
  });

  var tm = {
    _meta: {
      version: first._meta.version,
      engine: first._meta.engine,
      localeTags: { pt: "pt-BR", zh: "zh-Hans" },
      languageFlags: first._languageFlags,
      languages: LANGUAGES.slice(),
      tools: tools.slice()
    },
    _languageFlags: first._languageFlags
  };
  tools.forEach(function (slug) {
    tm[slug] = {};
    LANGUAGES.forEach(function (lang) { tm[slug][lang] = slices[lang][slug]; });
  });
  tm.templates = {};
  templateIds.forEach(function (id) {
    tm.templates[id] = {};
    LANGUAGES.forEach(function (lang) { tm.templates[id][lang] = slices[lang].templates[id]; });
  });
  tm.privacyLines = {};
  privacyKeys.forEach(function (key) {
    tm.privacyLines[key] = {};
    LANGUAGES.forEach(function (lang) { tm.privacyLines[key][lang] = slices[lang].privacyLines[key]; });
  });
  return tm;
}

module.exports = {
  LANGUAGES: LANGUAGES,
  loadSlices: loadSlices,
  assembleTM: assembleTM
};
