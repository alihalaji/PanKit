#!/usr/bin/env node
/* Toolnest — vendor fetcher (Phase 3 prototype, q2).
   Node, zero external dependencies. Run:
     node scripts/fetch-vendor.js [--out DIR] [--hashes FILE]
   Defaults: --out /tmp/vendor-out, --hashes scripts/vendor-hashes.json.

   Downloads the pinned self-hosted assets (5 eager CDN libs + pdf.js +
   heic2any + Tesseract core + Google Fonts woff2 + all 31 OCR languages
   in the _int variant — every language the OCR selector offers) and
   verifies each file's SHA-256 against
   scripts/vendor-hashes.json. Behaviour:
   - hash recorded in vendor-hashes.json and file matches  -> OK
   - hash recorded and file differs                         -> FAIL (exit 1,
     file kept for inspection, recorded hash NOT overwritten)
   - no hash recorded yet                                   -> file is
     recorded (first run) with a NEW warning; sizes are checked against
     the plan's measured sizes where known and a mismatch warns.
   The recorded hashes therefore come from the first download and were
   re-verified against a second source on 2026-12-09 (Phase 3, fix 4):
   all 14 npm assets match unpkg.com byte-for-byte (0 mismatches); the
   22 font woff2 files were re-fetched from fonts.gstatic.com and match
   (no byte-identical independent origin exists for them). The verified
   hashes + second-source URLs are recorded in vendor-hashes.json
   (secondSourceVerified / secondSource fields).

   Layout under --out (mirrors the future dist/assets/ layout):
     vendor/  pdf-lib.min.js, jszip.min.js, qrcode.min.js, jsbarcode.min.js,
              jsqr.min.js, pdf.min.js, pdf.worker.min.js, heic2any.min.js,
              tesseract.min.js, worker.min.js, tesseract-core.wasm.js,
              tesseract-core.wasm
     ocr/     all 31 UI languages as <lang>.traineddata.gz (_int variant,
              same list as the LANGS selector in assets/js/tools/leap-ocr.js)
     fonts/   *.woff2 + fonts.css (Google Fonts css2 rewritten to local
              relative src URLs)

   Google Fonts: the css2 API only serves woff2 to a browser UA, so the
   request carries a Chrome UA. All subsets are fetched (latin, latin-ext,
   cyrillic, cyrillic-ext, greek, greek-ext, vietnamese, symbols2) so
   rendering matches for all 22 locales.
*/
"use strict";

var fs = require("fs");
var path = require("path");
var crypto = require("crypto");
var https = require("https");
var http = require("http");

var ROOT = path.resolve(__dirname, "..");
var argv = process.argv.slice(2);
function arg(name, def) {
  var i = argv.indexOf(name);
  return i > -1 && argv[i + 1] ? argv[i + 1] : def;
}
var OUT = path.resolve(arg("--out", "/tmp/vendor-out"));
var HASHES_FILE = path.resolve(arg("--hashes", path.join(ROOT, "scripts/vendor-hashes.json")));

var CHROME_UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

/* name, url, dest (relative to OUT), expected bytes from the prerender plan
   §1.4 where measured (null = no measured size; warn only on mismatch). */
var ASSETS = [
  ["pdf-lib", "https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js", "vendor/pdf-lib.min.js", 525099],
  ["jszip", "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js", "vendor/jszip.min.js", 97630],
  ["qrcode", "https://cdn.jsdelivr.net/npm/qrcode@1.4.4/build/qrcode.min.js", "vendor/qrcode.min.js", 55131],
  ["jsbarcode", "https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js", "vendor/jsbarcode.min.js", 60817],
  ["jsqr", "https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js", "vendor/jsqr.min.js", 256885],
  ["pdfjs", "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js", "vendor/pdf.min.js", 320004],
  ["pdfjs-worker", "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js", "vendor/pdf.worker.min.js", 1087212],
  ["heic2any", "https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js", "vendor/heic2any.min.js", null],
  ["tesseract", "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js", "vendor/tesseract.min.js", 66695],
  ["tesseract-worker", "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js", "vendor/worker.min.js", 123724],
  ["tesseract-core-js", "https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1/tesseract-core.wasm.js", "vendor/tesseract-core.wasm.js", 4734777],
  ["tesseract-core-wasm", "https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1/tesseract-core.wasm", "vendor/tesseract-core.wasm", 3457035],
  ["ocr-eng-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", "ocr/eng.traineddata.gz", 2952873],
  ["ocr-ara-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/ara/4.0.0_best_int/ara.traineddata.gz", "ocr/ara.traineddata.gz", null],
  /* All 31 OCR languages (Phase 3 full run): the full LANGS selector in
     assets/js/tools/leap-ocr.js. Same pinned jsDelivr source and _int
     variant as eng/ara. Sizes verified live 2026-12-10 for deu/jpn/
     chi_sim (curl HEAD + full GET, byte counts match); the rest are null
     until a full run records them — a size mismatch only warns, never
     fails. Total for all 31 _int languages ≈ 52.7 MiB (prerender plan). */
  ["ocr-chi_sim-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/chi_sim/4.0.0_best_int/chi_sim.traineddata.gz", "ocr/chi_sim.traineddata.gz", 1718768],
  ["ocr-chi_tra-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/chi_tra/4.0.0_best_int/chi_tra.traineddata.gz", "ocr/chi_tra.traineddata.gz", null],
  ["ocr-deu-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/deu/4.0.0_best_int/deu.traineddata.gz", "ocr/deu.traineddata.gz", 1333102],
  ["ocr-fra-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/fra/4.0.0_best_int/fra.traineddata.gz", "ocr/fra.traineddata.gz", null],
  ["ocr-spa-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz", "ocr/spa.traineddata.gz", null],
  ["ocr-ita-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/ita/4.0.0_best_int/ita.traineddata.gz", "ocr/ita.traineddata.gz", null],
  ["ocr-por-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/por/4.0.0_best_int/por.traineddata.gz", "ocr/por.traineddata.gz", null],
  ["ocr-rus-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/rus/4.0.0_best_int/rus.traineddata.gz", "ocr/rus.traineddata.gz", null],
  ["ocr-ukr-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/ukr/4.0.0_best_int/ukr.traineddata.gz", "ocr/ukr.traineddata.gz", null],
  ["ocr-pol-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/pol/4.0.0_best_int/pol.traineddata.gz", "ocr/pol.traineddata.gz", null],
  ["ocr-ces-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/ces/4.0.0_best_int/ces.traineddata.gz", "ocr/ces.traineddata.gz", null],
  ["ocr-ell-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/ell/4.0.0_best_int/ell.traineddata.gz", "ocr/ell.traineddata.gz", null],
  ["ocr-tur-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/tur/4.0.0_best_int/tur.traineddata.gz", "ocr/tur.traineddata.gz", null],
  ["ocr-fas-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/fas/4.0.0_best_int/fas.traineddata.gz", "ocr/fas.traineddata.gz", null],
  ["ocr-heb-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/heb/4.0.0_best_int/heb.traineddata.gz", "ocr/heb.traineddata.gz", null],
  ["ocr-hin-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/hin/4.0.0_best_int/hin.traineddata.gz", "ocr/hin.traineddata.gz", null],
  ["ocr-ben-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/ben/4.0.0_best_int/ben.traineddata.gz", "ocr/ben.traineddata.gz", null],
  ["ocr-tam-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/tam/4.0.0_best_int/tam.traineddata.gz", "ocr/tam.traineddata.gz", null],
  ["ocr-urd-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/urd/4.0.0_best_int/urd.traineddata.gz", "ocr/urd.traineddata.gz", null],
  ["ocr-jpn-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/jpn/4.0.0_best_int/jpn.traineddata.gz", "ocr/jpn.traineddata.gz", 2030256],
  ["ocr-kor-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/kor/4.0.0_best_int/kor.traineddata.gz", "ocr/kor.traineddata.gz", null],
  ["ocr-vie-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/vie/4.0.0_best_int/vie.traineddata.gz", "ocr/vie.traineddata.gz", null],
  ["ocr-tha-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/tha/4.0.0_best_int/tha.traineddata.gz", "ocr/tha.traineddata.gz", null],
  ["ocr-ind-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/ind/4.0.0_best_int/ind.traineddata.gz", "ocr/ind.traineddata.gz", null],
  ["ocr-nld-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/nld/4.0.0_best_int/nld.traineddata.gz", "ocr/nld.traineddata.gz", null],
  ["ocr-swe-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/swe/4.0.0_best_int/swe.traineddata.gz", "ocr/swe.traineddata.gz", null],
  ["ocr-nor-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/nor/4.0.0_best_int/nor.traineddata.gz", "ocr/nor.traineddata.gz", null],
  ["ocr-dan-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/dan/4.0.0_best_int/dan.traineddata.gz", "ocr/dan.traineddata.gz", null],
  ["ocr-fin-int", "https://cdn.jsdelivr.net/npm/@tesseract.js-data/fin/4.0.0_best_int/fin.traineddata.gz", "ocr/fin.traineddata.gz", null]
];
var FONTS_CSS_URL = "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=IBM+Plex+Mono:wght@400;500;600&display=swap";

var failures = [], warnings = [], recorded = 0, verified = 0;

function sha256(buf) { return crypto.createHash("sha256").update(buf).digest("hex"); }

function fetchBuffer(url, headers) {
  return new Promise(function (resolve, reject) {
    var lib = url.indexOf("https:") === 0 ? https : http;
    var req = lib.get(url, { headers: headers || {} }, function (res) {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        fetchBuffer(new URL(res.headers.location, url).toString(), headers).then(resolve, reject);
        return;
      }
      if (res.statusCode !== 200) {
        reject(new Error("HTTP " + res.statusCode + " for " + url));
        return;
      }
      var chunks = [];
      res.on("data", function (c) { chunks.push(c); });
      res.on("end", function () { resolve(Buffer.concat(chunks)); });
      res.on("error", reject);
    });
    req.on("error", reject);
    req.setTimeout(120000, function () { req.destroy(new Error("timeout for " + url)); });
  });
}

var hashes = {};
try {
  hashes = JSON.parse(fs.readFileSync(HASHES_FILE, "utf8"));
  if (!hashes.files) hashes = { files: {} };
} catch (e) {
  hashes = { generated: null, files: {} };
}

function checkAndWrite(dest, buf, url, expectedBytes, label) {
  var rel = dest;
  var hash = sha256(buf);
  var prev = hashes.files[rel];
  if (prev) {
    if (prev.sha256 !== hash) {
      failures.push(label + ": SHA-256 MISMATCH for " + rel +
        "\n    recorded " + prev.sha256 + " (" + prev.url + ")" +
        "\n    fetched  " + hash + " (" + url + ")");
      fs.writeFileSync(path.join(OUT, rel), buf);
      return false;
    }
    if (prev.url !== url) warnings.push(label + ": URL changed for " + rel + " (recorded " + prev.url + ")");
    verified++;
    console.log("OK   " + label + "  " + rel + "  " + buf.length + " B  sha256:" + hash.slice(0, 12) + "…");
  } else {
    hashes.files[rel] = { url: url, sha256: hash, bytes: buf.length };
    recorded++;
    console.log("NEW  " + label + "  " + rel + "  " + buf.length + " B  sha256:" + hash.slice(0, 12) + "… (recorded — verify against a second source before trusting)");
  }
  if (expectedBytes != null && buf.length !== expectedBytes)
    warnings.push(label + ": size " + buf.length + " B, plan measured " + expectedBytes + " B");
  fs.mkdirSync(path.dirname(path.join(OUT, rel)), { recursive: true });
  fs.writeFileSync(path.join(OUT, rel), buf);
  return true;
}

(async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  for (var i = 0; i < ASSETS.length; i++) {
    var a = ASSETS[i];
    try {
      var buf = await fetchBuffer(a[1]);
      checkAndWrite(a[2], buf, a[1], a[3], a[0]);
    } catch (e) {
      failures.push(a[0] + ": download failed: " + e.message);
    }
  }

  /* heic2any cross-check: the repo already self-hosts it. The fetched copy
     must be byte-identical to the repo copy, or something changed upstream. */
  try {
    var repoHeic = fs.readFileSync(path.join(ROOT, "assets/vendor/heic2any.min.js"));
    var gotHeic = fs.readFileSync(path.join(OUT, "vendor/heic2any.min.js"));
    if (sha256(repoHeic) === sha256(gotHeic))
      console.log("OK   heic2any matches the repo self-hosted copy (assets/vendor/heic2any.min.js)");
    else
      warnings.push("heic2any: fetched copy differs from the repo copy assets/vendor/heic2any.min.js (upstream re-published 0.0.4?)");
  } catch (e) { warnings.push("heic2any: repo copy comparison skipped (" + e.message + ")"); }

  /* ---- Google Fonts (all subsets, woff2) ----
     The css2 response is not deterministic: some responses serve the
     Inter blocks without woff2 URLs (observed 2026-12-12 in CI and
     locally; the same request minutes later returns all 60 blocks with
     woff2). Silently skipping those blocks produced a fonts.css missing
     Inter and a G7 failure downstream. So: retry the CSS fetch until
     every block carries a woff2 URL and every font file recorded in
     vendor-hashes.json is present; fail loudly if it never completes. */
  try {
    var recordedFonts = Object.keys(hashes.files).filter(function (k) {
      return k.indexOf("fonts/") === 0 && k !== "fonts/fonts.css";
    });
    var urls = {}, rewritten = [], complete = false, lastProblem = "";
    for (var attempt = 1; attempt <= 5 && !complete; attempt++) {
      var css = (await fetchBuffer(FONTS_CSS_URL, { "User-Agent": CHROME_UA })).toString("utf8");
      var blocks = css.match(/\/\* [a-z0-9-]+ \*\/\s*@font-face\s*{[^}]*}/g) || [];
      if (!blocks.length) { lastProblem = "no @font-face blocks parsed from css2 response"; continue; }
      urls = {}; rewritten = [];
      var noWoff2 = 0;
      blocks.forEach(function (b) {
        var m = b.match(/url\((https:[^)]+\.woff2)\)/);
        if (!m) { noWoff2++; return; }
        var file = path.basename(new URL(m[1]).pathname);
        urls[file] = m[1];
        rewritten.push(b.replace(m[1], file));
      });
      var missing = recordedFonts.filter(function (k) { return !urls[path.basename(k)]; });
      if (noWoff2 === 0 && missing.length === 0) {
        complete = true;
      } else {
        lastProblem = noWoff2 + " block(s) without woff2 URL, " +
          missing.length + " recorded font file(s) absent";
        console.log("fonts: css2 attempt " + attempt + " incomplete (" + lastProblem + ")" +
          (attempt < 5 ? " — retrying" : ""));
      }
    }
    if (!complete)
      throw new Error("css2 response incomplete after 5 attempts (" + lastProblem + ")");
    var files = Object.keys(urls).sort();
    for (var j = 0; j < files.length; j++) {
      var fb = await fetchBuffer(urls[files[j]], { "User-Agent": CHROME_UA });
      checkAndWrite("fonts/" + files[j], fb, urls[files[j]], null, "font-" + files[j]);
    }
    var fontsCss = "/* Toolnest — self-hosted fonts (Inter + IBM Plex Mono, all subsets).\n" +
      "   Generated by scripts/fetch-vendor.js from " + FONTS_CSS_URL + " — src URLs rewritten to local files. */\n" +
      rewritten.join("\n\n") + "\n";
    fs.writeFileSync(path.join(OUT, "fonts/fonts.css"), fontsCss, "utf8");
    console.log("OK   fonts.css written (" + files.length + " woff2 files, " + rewritten.length + " @font-face blocks)");
    hashes.files["fonts/fonts.css"] = {
      url: FONTS_CSS_URL, sha256: sha256(Buffer.from(fontsCss, "utf8")),
      bytes: Buffer.byteLength(fontsCss), note: "generated file — hash covers the rewritten css, not the upstream response"
    };
  } catch (e) {
    failures.push("fonts: " + e.message);
  }

  hashes.generated = new Date().toISOString();
  hashes.note = "Pinned vendor URLs + SHA-256. Files fetched by scripts/fetch-vendor.js. " +
    "OCR languages: all 31 UI languages (_int), same list as the LANGS selector in assets/js/tools/leap-ocr.js.";
  fs.mkdirSync(path.dirname(HASHES_FILE), { recursive: true });
  fs.writeFileSync(HASHES_FILE, JSON.stringify(hashes, null, 2) + "\n", "utf8");

  console.log("\nvendor-out: " + OUT);
  console.log("hashes: " + HASHES_FILE + " (" + verified + " verified, " + recorded + " newly recorded)");
  if (warnings.length) { console.log("WARNINGS (" + warnings.length + "):"); warnings.forEach(function (w) { console.log("  - " + w); }); }
  if (failures.length) {
    console.log("FAILURES (" + failures.length + "):");
    failures.forEach(function (f) { console.log("  - " + f); });
    process.exit(1);
  }
  console.log("fetch-vendor: all assets fetched and hash-checked.");
})().catch(function (e) { console.error("FATAL: " + e.stack); process.exit(2); });
