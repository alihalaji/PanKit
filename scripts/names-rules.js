/* Toolnest — shared tool-name rules (2026-12-12 names build).
   Single source for the Latin-keep list and the G13 name checks, used by
   scripts/check-names.js (source files) and scripts/verify-build.js
   (generated pages). User-approved 2026-12-12:
   - Non-Latin-script languages: no Latin word in a tool name except the
     keep-list below; financial/marketing abbreviations only with a
     local (non-Latin-script) name before them.
   - Latin-script languages: a name fails only if it is fully identical
     to the English name AND composed only of words outside the
     per-language cognate list + keep-list. The stricter count
     (identical, with >=1 non-cognate non-keep word) is reported as
     information. Cognate lists live in each names file's _meta.cognates.
   - Latin-script abbreviation rule (2026-12-12 pre-publish): where a
     local abbreviation differs from the Latin/English one, the name
     carries the local form first with the Latin abbreviation in
     parentheses after it, e.g. "Calculadora de IVA (VAT)",
     "Kalkulator NWD i NWW (GCD/LCM)" — only while the full name stays
     <= 40 chars. Parenthesized ALL-CAPS abbreviations must therefore
     be keep-list or financial abbreviations (checkParenthesizedAbbrevs);
     local-language parenthetical words ("(média)", "(wideo)") and
     mixed-case terms ("(Diff)", "clamp()") are not abbreviations and
     are not flagged.
*/
"use strict";

var NON_LATIN_LANGS = ["ar", "bn", "hi", "ja", "ko", "ru", "ta", "te", "kn", "ur", "zh", "bho", "mai"];
var LATIN_LANGS = ["de", "es", "fr", "id", "nl", "pl", "pt", "vi"];

/* Keep-list: file formats/technical, brands/tools/languages, glossary
   protected terms (data/i18n/glossary.json neverTranslate, 89). */
var KEEP = [
  /* formats / technical */
  "PDF","JPG","PNG","GIF","WebP","SVG","AVIF","BMP","ICO","HEIC","CSV","TSV",
  "JSON","XML","YAML","HTML","CSS","SQL","ZIP","DOCX","PPTX","EXIF","ASCII",
  "Base64","URL","HTTP","JWT","QR","IP","CIDR","UTM","OG","EAN","UPC","DTMF",
  "PX","REM",
  /* brands / tools / languages */
  "Instagram","YouTube","LinkedIn","GitHub","Git","macOS","Windows","X","cURL",
  "Axios","Fetch","HTTPie","JavaScript","TypeScript","Cron","chmod",".gitignore",
  "WiFi","vCard","Lorem","Ipsum","Favicon","Slug","Semver","Nano","ID","Markdown",
  "Regex","Hex","Hash",
  /* glossary protected terms */
  "AES-256","AES-256-GCM","API","ATS","Base32","CMYK","DPI","EAN-13","EAN-8",
  "ECDSA","FFT","FLAC","GCM","GPS","HEX","HS256","HS384","HS512","HSL","HTTPS",
  "IEC","IPv6","ISO","ITF-14","JPEG","JSONPath","JWK","LaTeX","M4A","MD5","MIME",
  "MP3","MP4","MPG","OCR","OGG","PEM","PPI","RGB","RMS","ROT13","RSA",
  "SHA-1","SHA-256","SHA-384","SHA-512","SI","SSH","TOTP","UPC-A","UTF-16",
  "UTF-8","UUID","Unicode","WAV","WCAG","XOR"
];

/* Financial/marketing abbreviations: allowed in non-Latin-script names
   only with a local name before them. */
var FINANCIAL = ["BMI","CPC","CPM","CTR","EMI","ROI","ROAS","VAT","SIP","CAGR",
  "PIN","GCD","LCM","IN","INSERT"];

function normSet(list) {
  var s = {};
  list.forEach(function (w) { s[String(w).toLowerCase()] = true; });
  return s;
}
var KEEP_SET = normSet(KEEP);
var FINANCIAL_SET = normSet(FINANCIAL);

/* Maximal Latin sequences in a name (EAN-13, AES-256, UTF-8, IPv6,
   Base64, cURL, macOS, .gitignore stay whole). Works for spaceless
   scripts too: "JPGからPNGへの変換" yields JPG, PNG. */
function latinSequences(name) {
  var out = [], re = /\.gitignore|[A-Za-z][A-Za-z0-9]*(?:[-.][A-Za-z0-9]+)*/g, m;
  while ((m = re.exec(String(name))) !== null)
    out.push({ tok: m[0], index: m.index });
  return out;
}
function tokens(name) {
  return latinSequences(name).map(function (s) { return s.tok; });
}
function hasLatin(tok) { return /[A-Za-z]/.test(tok); }
function isKeep(tok) { return !!KEEP_SET[tok.toLowerCase()]; }
function isFinancial(tok) { return !!FINANCIAL_SET[tok.toLowerCase()]; }

/* Non-Latin-script check. Returns list of offending tokens (empty = pass).
   A financial abbreviation offends unless local (non-Latin) text
   precedes it in the name. */
function checkNonLatinName(name) {
  var bad = [];
  latinSequences(name).forEach(function (s) {
    if (isKeep(s.tok)) return;
    /* SQL keywords IN / INSERT are syntax, not abbreviations: allowed
       directly after SQL (e.g. "SQL IN ..."). */
    if ((s.tok === "IN" || s.tok === "INSERT") &&
        /SQL\s*$/.test(String(name).slice(0, s.index))) return;
    /* Diff kept in JSON/Markdown Diff names (user amendment, ar; same
       pattern applied where translator kept it, e.g. bho). */
    if (s.tok === "Diff" && /(JSON|Markdown)\s*$/.test(String(name).slice(0, s.index))) return;
    /* SNS is the user-approved Japanese rendering of "social". */
    if (s.tok === "SNS") return;
    if (isFinancial(s.tok) && /[^\x00-\x7F]/.test(String(name).slice(0, s.index))) return;
    bad.push(s.tok);
  });
  return bad;
}

/* Latin-script check. cognates: array of allowed same-spelling words.
   Returns {identical, fail, strict} — fail per the user rule (identical
   AND composed only of words outside cognate+keep+financial); strict =
   identical with >=1 word outside cognate+keep+financial (information). */
function checkLatinName(name, englishName, cognates) {
  var identical = name === englishName;
  if (!identical) return { identical: false, fail: false, strict: false };
  var cog = normSet(cognates || []);
  var toks = tokens(name).filter(hasLatin);
  var outside = toks.filter(function (t) {
    return !isKeep(t) && !isFinancial(t) && !cog[t.toLowerCase()];
  });
  return {
    identical: true,
    fail: toks.length > 0 && outside.length === toks.length,
    strict: outside.length > 0,
    outside: outside
  };
}

/* Parenthesized-abbreviation check (Latin-script languages, 2026-12-12
   pre-publish): an ALL-CAPS token inside parentheses is read as the
   Latin abbreviation trailing a local form — "(VAT)", "(BMI)",
   "(GCD/LCM)" — and must be a keep-list or financial abbreviation.
   Returns offending tokens (empty = pass). */
function checkParenthesizedAbbrevs(name) {
  var bad = [], re = /\(([^()]*)\)/g, m;
  while ((m = re.exec(String(name))) !== null) {
    tokens(m[1]).forEach(function (t) {
      if (/^[A-Z][A-Z0-9-]*$/.test(t) && t.length >= 2 &&
          !isKeep(t) && !isFinancial(t)) bad.push(t);
    });
  }
  return bad;
}

module.exports = {
  NON_LATIN_LANGS: NON_LATIN_LANGS,
  LATIN_LANGS: LATIN_LANGS,
  KEEP: KEEP,
  FINANCIAL: FINANCIAL,
  tokens: tokens,
  hasLatin: hasLatin,
  isKeep: isKeep,
  isFinancial: isFinancial,
  checkNonLatinName: checkNonLatinName,
  checkLatinName: checkLatinName,
  checkParenthesizedAbbrevs: checkParenthesizedAbbrevs
};
