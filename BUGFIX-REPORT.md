# Toolnest — Bug-fix verification (2026-12-05)

Six bugs found in the live test (`TEST-REPORT.md`) were fixed in this project and
re-verified in a real headless browser against the local project served over HTTP.
All six pass. The regression smoke checks pass too, with zero console errors.

## 1. QR tools broken — FIXED
- **Cause:** the QR library URL pointed at a file that does not exist.
  `qrcode@1.5.3/lib/browser.min.js` is a CommonJS module (it calls `require()`),
  so loading it as a plain script threw `ReferenceError: require is not defined`
  and `window.QRCode` stayed undefined.
- **Fix:** `index.html` now loads the browser bundle that actually ships a
  global: `https://cdn.jsdelivr.net/npm/qrcode@1.4.4/build/qrcode.min.js`
  (verified in the jsDelivr package listing for 1.4.4).
- **Verified:** `typeof window.QRCode` is `object`. QR Code Generator draws a
  512×512 canvas with 100,167 dark + 161,977 light opaque pixels; WiFi QR
  101,343 dark pixels; vCard QR 104,091 dark pixels.

## 2. PDF to Text returned garbage — FIXED
- **Cause:** `assets/js/tools/pdf.js` regex-extracted `(…)` strings from raw PDF
  bytes; modern PDFs store text compressed, so the output was binary garbage.
- **Fix:** the tool now reads the text layer through the existing pdf.js loader
  (`p7TextPages` / `p6LoadPdfJs`). If a PDF has no readable text it says so
  instead of showing bytes.
- **Verified:** a real generated PDF containing "Hello from PDF A" and
  "Second line of real text." extracts exactly those lines; no `endstream` /
  `ObjStm` / `FlateDecode` in the output.

## 3. CSV Cleaner threw "ctx is not defined" — FIXED
- **Cause:** the cleaner's transform used a bare `ctx` variable that does not
  exist in its scope; the workbench passes the context as `api.ctx`.
- **Fix:** `assets/js/tools/data.js` — the transform now reads
  `api.ctx.options`.
- **Verified:** input `a,b` / `1,2` / `1,2` / `,` returns `a,b` / `1,2` / `1,2`
  (4 rows in, 3 rows out, 0 duplicates removed). No error.

## 4. World Clock showed "—" for every named zone — FIXED
- **Cause:** the zone list stores `[IANA zone, display label]`, but the clock
  used the label ("London") as the time-zone name, so `Intl` threw for every
  named zone and the catch showed "—".
- **Fix:** `assets/js/tools/utilities.js` — the IANA zone now comes from the
  first item and the display label from the second.
- **Verified:** all 24 rows show real times, e.g. London 12:27:18, Tokyo
  21:27:18, New York 07:27:18, Auckland 01:27:18 next day.

## 5. Deep links threw a console error — FIXED
- **Cause:** `assets/js/app.js` called `route()` before `shared.js` defined
  `BUILDERS`, so a fresh load of `#/tool/…` threw
  `ReferenceError: BUILDERS is not defined`.
- **Fix:** the first `route()` call is now guarded (`typeof BUILDERS !==
  "undefined"`), and `openTool` returns early if the builders are not loaded
  yet. `scale.js` (loaded last) calls `route()` again once everything exists.
- **Verified:** fresh loads of `#/tool/json-formatter` and `#/tool/pdf-merge`
  render the tools with **0 console errors** each.

## 6. Downloaded sitemap/robots used a placeholder domain — FIXED
- **Cause:** `SEO_BASE` in `assets/js/scale.js` was `https://toolnest.example`.
- **Fix:** it is now `https://alihalaji.github.io/Toolnest`, and the note on the
  Languages page was updated to say the URLs use the live site address.
- **Verified:** a downloaded `sitemap.xml` starts with
  `https://alihalaji.github.io/Toolnest/` and contains no placeholder domain;
  `robots.txt` reads `Sitemap:
  https://alihalaji.github.io/Toolnest/sitemap.xml`.

## Regression smoke checks (all pass)
- Homepage loads, hero present, **0 console errors**.
- Directory search "json formatter" → "1 / 547 tools".
- JSON Formatter: valid `{"b":2,"a":[1,2,3]}` → pretty-printed + "Valid JSON";
  invalid `{"a": }` → "Invalid JSON".
- Merge PDF: 2 real PDFs → `merged.pdf`, 1,079 bytes, valid `%PDF-` file.
- Image Compressor: real 400×300 PNG, 90.3 KB → 2.8 KB (−97%), download present.
- Arabic: `dir=rtl`, `lang=ar`, localized hero. Dark mode: white → black background.

## Changed files (ready to push)
- `index.html` — QR library URL; Languages-page sitemap note
- `assets/js/scale.js` — `SEO_BASE` live domain
- `assets/js/app.js` — guarded first `route()` call; `openTool` guard
- `assets/js/tools/data.js` — CSV Cleaner `api.ctx.options`
- `assets/js/tools/pdf.js` — PDF to Text via pdf.js
- `assets/js/tools/utilities.js` — World Clock zone/label fix

## Not verified
- Camera/mic/screen tools (same as the live test — need real hardware).
- The live deployed site still serves the pre-fix build until this is pushed.
