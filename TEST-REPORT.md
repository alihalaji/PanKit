# Toolnest — Live Test Report

**Site tested:** https://alihalaji.github.io/Toolnest/ (multi-file split version, commit `30cfb126`, 44 files)
**Original compared against:** https://jellykit.site/
**Test date:** 2026-12-05 (Asia/Damascus)
**Method:** Headless Chrome (Muse Browser 158.0.8127.123) via Playwright-core 1.49, real browser driving — every one of the 547 tools opened, plus end-to-end spot checks with real generated files. Testing only; no code, repo, artifact or deployment was modified.
**Test harness:** `/tmp/livetest/` (`phase1.js`, `sweep*.js`, `spot.js`, `spot2.js`, `compare.js`, `deeplink.js`, `lib.js`)

---

## 1. Live-site status

| Check | Result |
|---|---|
| HTTP status | 200 |
| Load to `networkidle` (homepage) | 4,320 ms |
| Title | "Toolnest — 547 tools · English · 12,322 URLs" |
| Console errors on homepage load | 0 |
| Console warnings | 0 |
| Page errors | 0 |
| Failed requests on homepage load | 1 — `https://cdn.jsdelivr.net/npm/qrcode@1.5.3/build/qrcode.min.js` → `net::ERR_BLOCKED_BY_ORB` (see §5, Bug 1 — the file 404s) |
| Header at 1440×900 | No overlap — Favorites x613–724, How it works x829–932 |
| Mobile 390 px | 0 px horizontal overflow, hero present |
| Hero | "Less busywork. More possibility." present |
| Search pill, Try links (Compress image / Merge PDFs / Format JSON), drop card, trust line, 6 showcase cards, privacy section, 12-category panel, footer | All present |
| Routes | `#/`, `#/tools` (547/547), `#/recent`, `#/favorites`, `#/how`, `#/languages` (12,322) all render |
| Directory search "json formatter" | "1 / 547 tools" |
| Ctrl+K palette | Opens, filters ("merge pdf" → Merge PDF), Enter opens `#/tool/pdf-merge` |
| Category pages (12) | Counts exact: Images 99, PDF 61, Developer 134, Text 68, Design 45, Files 17, Utilities 91, Business 32, Social 33, Security 36, Media 41 — 695 listings total |

---

## 2. Full 547-tool sweep (by primary category)

Every tool slug was opened at its live route and driven with a generic smoke test (text in → output out, file tools opened/rendered, generators generated, converters converted a sample). Tools needing a real file, camera, mic or a CDN library that the generic harness could not drive are recorded as NOT_DRIVEN, not as passed.

| Category (primary) | Tools | Smoke-pass | Pass w/ error | Not driven | Smoke-fail |
|---|---|---|---|---|---|
| Business | 20 | 20 | 0 | 0 | 0 |
| Data | 38 | 37 | 0 | 0 | 1 |
| Design | 20 | 15 | 0 | 5 | 0 |
| Developer | 108 | 98 | 2 | 4 | 4 |
| Files | 12 | 12 | 0 | 0 | 0 |
| Images | 99 | 88 | 0 | 11 | 0 |
| Media | 35 | 28 | 0 | 6 | 1 |
| PDF | 58 | 53 | 0 | 3 | 2 |
| Security | 8 | 6 | 0 | 1 | 1 |
| Social | 16 | 16 | 0 | 0 | 0 |
| Text | 50 | 49 | 0 | 0 | 1 |
| Utilities | 83 | 77 | 0 | 2 | 4 |
| **Total** | **547** | **499** | **2** | **32** | **14** |

Render failures: **0** — every tool page renders with its controls and no console error on open (except the deep-link race in §5, Bug 5).

### 2.1 The 14 sweep failures — re-verified one by one

12 of the 14 were **harness artifacts** (the generic smoke test could not see the output); re-tested individually, all 12 work:

| Slug | Re-test result |
|---|---|
| `shuffle-lines` | Works — input lines shuffled (output order four/five/two/one/three) |
| `html-playground` | Works — preview iframe has `srcdoc` set to the entered HTML |
| `css-playground` | Works — preview iframe present and renders |
| `ip-converter` | Works — 192.168.1.1 → integer 3232235777, hex 0xC0A80101 |
| `chmod-calculator` | Works — result 755, rwxr-xr-x |
| `date-difference` | Works — 2024-01-01 → 2024-02-01 = 31 days, 23 weekdays |
| `working-days` | Works — 7 working days for the tested range |
| `iso-8601-formatter` | Works — datetime-local input 2024-01-15T10:30 → `2024-01-15T10:30:00.000Z`, ISO week 2024-W03-1 |
| `age-calculator` | Works — born 1990-06-15 → 36 years, 5 months, 20 days |
| `pdf-presentation` | Works with a real PDF — "Presenting test-a.pdf — 1 slides", Slide 1/1 |
| `exif-remover` | Works with a real PNG — "No metadata blocks found — this file was already clean", cleaned copy ready |
| `dtmf-generator` | Works — plays, no console/page errors |

**2 of the 14 are real bugs** (see §5):

| Slug | Error |
|---|---|
| `csv-cleaner` | Output literally reads "ctx is not defined" — the tool throws a ReferenceError when cleaning |
| `pdf-to-text` | Uploading a real text-layer PDF outputs raw PDF bytes (garbled binary, `endstream`, `ObjStm`) instead of extracted text |

### 2.2 The 2 "pass with error" — both resolved on re-test

| Slug | First run | Re-test |
|---|---|---|
| `curl-converter` | One 404 resource error | No error; `curl https://example.com` converts to fetch code correctly. Earlier 404 not reproduced (transient). |
| `javascript-playground` | SyntaxError from the harness's own invalid sample ("Hello World 123") | `console.log(1 + 1)` → console shows `2`. Works. |

### 2.3 NOT_DRIVEN (32) — what they are, and re-checks done

Mostly file tools (need a real file), hardware tools (camera/mic/screen/keyboard), or visual generators the generic harness could not assert on. Re-checked individually where possible:

- **Verified working on re-test:** `image-metadata` (real PNG → 400×300, 96.0 KB, PNG chunks listed), `browser-info` (live Chrome/Linux UA, 1440×900), `css-shadow`, `glassmorphism-generator` (blur slider 14px → 40px, CSS updates), `neumorphism-generator` (background #00ff00 applied), `neo-brutalism-generator` (CSS shows #00ff00), `font-inspector` (range/color inputs, live preview).
- **Real bug found on re-test:** `world-clock` — only "This device" and "UTC" show times; all ~23 named zones (Europe/London, Asia/Tokyo, America/New_York, …) show "—" even after 3 s. See §5, Bug 4.
- **Render only, not driven (reason):** `keyboard-tester` (needs physical keypresses), `qr-scanner` (needs camera; jsQR lib loads), `webcam-photo`, `screen-recorder`, `webcam-recorder`, `voice-recorder` (camera/mic/screen), `hex-viewer`, `file-hash`, `screenshot-studio`, `image-palette`, `image-dimensions`, `image-viewer`, `screenshot-stitch-vertical`, `screenshot-stitch-horizontal`, `phone-mockup`, `laptop-mockup`, `color-blindness-simulator`, `pdf-viewer`, `pdf-screenshot`, `pdf-restrict`, `exif-viewer`, `audio-inspector`, `normalize-audio`, `extract-audio` (file-in tools; pages render with file inputs, no console errors).
- **Misclassified by the harness, actually working:** the five design generators listed above and `pdf-restrict`/`screenshot-studio` etc. are file tools, not hardware tools.

---

## 3. End-to-end spot checks (exact inputs and outputs)

| Check | Input | Output | Verdict |
|---|---|---|---|
| JSON Formatter (valid) | `{"b":2,"a":[1,2,3]}` + Format | Pretty-printed with 2-space indent; banner "Valid JSON — formatted." | **PASS** |
| JSON Formatter (invalid) | `{"a": }` + Format | Banner "Invalid JSON: Unexpected token '}', "{\"a\": }" is not valid JSON" | **PASS** |
| Base64 encode | `Hello Toolnest` + Encode → | `SGVsbG8gVG9vbG5lc3Q=` | **PASS** |
| MD5 | `hello` in Hash Generator | `5d41402abc4b2a76b9719d911017c592` (correct) | **PASS** — note: there is no dedicated `md5-hash` slug; MD5 lives inside `hash-generator` |
| QR Generator | `https://example.com` + Generate | Canvas present (300×150) but **empty** — `window.QRCode` is `undefined`; pixel sample found no QR modules | **FAIL** (Bug 1) |
| WiFi QR / vCard QR | Opened | Canvas present but same missing library; no QR drawn | **FAIL** (Bug 1) |
| Barcode Generator | `123456789012` + Generate | Canvas 226×134, fully opaque, 2,543 dark pixels — real bars drawn | **PASS** |
| Image Compressor | Real generated PNG, 400×300, 96.0 KB | Output 5.8 KB, −94% saving, download present | **PASS** |
| Merge PDF | 2 real PDFs (pdf-lib generated, 863 B each) | Download `merged.pdf`, 1,077 bytes, starts `%PDF-1.7`, "Merged 2 files into 2 pages — 1.1 KB" | **PASS** |
| CSV to JSON | `name,age\nAda,36\nBob,41` | `[{"name":"Ada","age":36},{"name":"Bob","age":41}]` | **PASS** |
| Word Counter | `Hello world, this is a test.` | 6 words, 28 characters | **PASS** |
| Colour Picker | `#FF0000` in Colour Tools | `rgb(255, 0, 0)`, `hsl(0, 100%, 50%)`, WCAG contrast 4.00:1 on white / 5.25:1 on black | **PASS** — note: there is no `color-picker` slug; the tool is `color-tools` |
| Password Generator | Generate, 20 chars | `hS12{EKT.o5N4o2qJ6Ih`, ≈129 bits entropy | **PASS** |
| JS Playground | `console.log(1 + 1)` + Run | Console shows `2` | **PASS** |
| ISO 8601 Formatter | datetime-local 2024-01-15T10:30 | `2024-01-15T10:30:00.000Z`, ISO week 2024-W03-1 | **PASS** |
| Glassmorphism | Blur slider to max | `backdrop-filter: blur(14px)` → `blur(40px)` | **PASS** |

---

## 4. Languages & themes

| Check | Result |
|---|---|
| Arabic | `dir=rtl`, `lang=ar`, localized hero and tool names, hash `#/ar/` — fully mirrored, no overlap |
| Spanish | Localized tool names and UI |
| Dark mode | Toggles light → dark (background rgb(0,0,0)) → light, including after a language switch |
| Languages page | 22 languages, sitemap explorer shows 12,322 URLs |
| Sitemap | English 562 URLs + 21 locales × 560 = 12,322 total (matches the original's sitemap exactly — see §6) |
| Known caveat | The downloadable sitemap/robots use placeholder base `https://toolnest.example` — on the live domain `alihalaji.github.io/Toolnest` the downloaded files point at the wrong domain (§5, Bug 6) |

---

## 5. Real bugs found (ordered by priority)

### Bug 1 — QR library 404: QR Code Generator, WiFi QR Generator, vCard QR Generator are broken
`index.html:390` loads `https://cdn.jsdelivr.net/npm/qrcode@1.5.3/build/qrcode.min.js`. That file **does not exist**: qrcode@1.5.3 has no `build/` directory at all (verified against the jsDelivr package listing; its browser entry is `/lib/browser.min.js`). The URL returns **404, `Content-Type: text/plain`, `x-content-type-options: nosniff`**, so Chrome blocks it with `ERR_BLOCKED_BY_ORB` and `window.QRCode` stays `undefined`. All three QR tools render a canvas but draw nothing. The sweep's generic check missed this because it only verified the canvas exists. **Fix:** point the script tag at a real file (e.g. `qrcode@1.5.3/lib/browser.min.js`) or another CDN/version that ships a browser build, and add a visible "library failed to load" message if it ever fails again.

### Bug 2 — PDF to Text extracts garbage from real PDFs
The `pdf-to-text` builder (`assets/js/tools/pdf.js:220`) does **not** use pdf.js at all: it regex-extracts literal `(…)` strings from the raw PDF bytes. Modern PDFs (including pdf-lib output) store text in compressed object streams (`/FlateDecode`, `/ObjStm`), so the regex matches compressed binary and the tool displays garbled bytes as "extracted text". Reproduced with a valid text-layer PDF containing "Hello from PDF A": output was raw bytes (`%.P"8 ý×$¹‰…`, `endstream`, `ObjStm`). The tool's own hint promises text-layer extraction. **Fix:** route extraction through the pdf.js loader already in the codebase (`p6LoadPdfJs` / `p7TextPages`) and, if no text is found, show the "no readable text layer" message instead of raw bytes.

### Bug 3 — CSV Cleaner throws "ctx is not defined"
Cleaning any CSV shows the literal error text `ctx is not defined` in the "Cleaned CSV" output instead of cleaned data. Reproduced with input `a,b\n1,2\n1,2\n,`. **Fix:** find the undefined `ctx` reference in the csv-cleaner builder and fix the variable name/scope.

### Bug 4 — World Clock shows "—" for every named zone
Only "This device" and "UTC" render times; all ~23 named zones (Europe/London, Europe/Berlin, Asia/Tokyo, America/New_York, Australia/Sydney, …) show "—" even after waiting 3 seconds. **Fix:** the per-zone time formatting (likely `Intl.DateTimeFormat` with `timeZone`) is failing or never updating — debug and render the zone times.

### Bug 5 — Direct deep links to tools throw a console error (tools still render)
`assets/js/app.js:402` calls `route()` at the top level, but `app.js` loads **before** `shared.js` (which defines `BUILDERS`) and before all `assets/js/tools/*.js`. Opening a tool URL directly (e.g. `…/Toolnest/#/tool/json-formatter`) throws `ReferenceError: BUILDERS is not defined` on first render. The page recovers because `scale.js:361` calls `route()` a second time after all scripts have loaded — the tool does render — but every direct tool link, bookmark and search-engine landing produces a console page error. Reproduced on fresh loads of `#/tool/json-formatter` and `#/tool/pdf-merge`; homepage and `#/cat/images` deep links are clean. **Fix:** move the initial `route()` call to after the builder scripts load, or guard `openTool` until `BUILDERS` exists.

### Bug 6 — Downloaded sitemap/robots point at a placeholder domain
The Languages page's downloadable sitemap.xml and robots.txt use base `https://toolnest.example` instead of the live domain. Cosmetic for users, wrong for anyone deploying the files. **Fix:** generate the sitemap with the actual deployment origin (or make the base configurable).

### Not bugs (verified clean)
- The earlier single 404 seen during `curl-converter` did **not** reproduce; the tool converts correctly.
- The header overlap reported in the earlier trial is fixed (Favorites x613–724, How it works x829–933, no overlap at 1440×900).
- `md5-hash` and `color-picker` slugs do not exist — the task's spot list assumed them. The functionality exists as `hash-generator` (MD5) and `color-tools` (colour picker); both pass. No action needed unless those slugs are wanted as aliases.

---

## 6. Comparison with the original (jellykit.site)

Coverage check done properly: the original's `sitemap.xml` (12,322 URLs) was downloaded and its 547 `/tools/<slug>/` slugs compared against Toolnest's catalogue — **identical sets: 0 missing, 0 extra**. Both sites have 12,322 URLs (English 562 + 21 locales × 560).

| Dimension | Verdict | Concrete reason |
|---|---|---|
| Tool count & coverage | **Tie** | Both have exactly the same 547 tools (slug sets verified identical). The original even contradicts itself, saying "546 free tools" in one place and "547 tools" in another; Toolnest says 547 consistently. |
| Design cleanliness | **Toolnest better** | White canvas, centred hero, generous whitespace, one blue accent `#0071e3`, no ads. The original is a beige (`#f7f5f0`) dashboard with a left sidebar and a large sponsored-ads column (HydraDB, Doomers AI, Context.dev, Mojoz, CodeCrafters, Epic Desk, …) taking ~⅓ of the viewport, plus a "Want one of these slots?" ad-sales card. |
| Search experience | **Tie** | Both have Cmd/Ctrl+K palettes that filter and open tools. Toolnest's directory search shows an explicit "1 / 547 tools" count; the original's sidebar gives one-click category access. Neither is clearly ahead. |
| Speed / load | **Original better** | Original homepage DOMContentLoaded 1,515 ms; original tool page 514 ms. Toolnest homepage 4,320 ms to networkidle; Toolnest tool page 2,761 ms (it loads all builder JS up front). Caveat: the original never reached `networkidle` within 90 s in one attempt (keeps network busy, likely analytics), so the comparison uses DOMContentLoaded for it. |
| Privacy (no upload / account) | **Tie** | Both run tools locally with no sign-up. Toolnest has no ads or trackers visible; the original carries sponsored placements and analytics. |
| Languages | **Tie** | Both cover the same 22 locales (English + 21) with 12,322 URLs. Toolnest's in-app language switcher with RTL (Arabic/Urdu) was verified working; the original's locales are separate routes. |
| Per-tool depth | **Original better** | Example: the original's JSON Formatter is a full JSON Studio with Raw / Tree / Table / Schema / YAML / CSV views, Copy/Export and samples. Toolnest's formatter is a single format/minify panel. Several Toolnest tools are similarly single-purpose where the original's are richer workbenches. |
| Ads | **Toolnest better** | Zero ads on Toolnest. The original's homepage is ~⅓ sponsored listings. |
| Reliability of the tools themselves | **Original better (today)** | Toolnest has 6 tools actually broken right now (3 QR tools, PDF to Text, CSV Cleaner, World Clock) plus the deep-link console error. The original's equivalents were not all driven, but its homepage itself shows a console error too: "A bad HTTP response code (404) was received when fetching the script" (service-worker script fetch), on both its homepage and a tool page. |
| Navigation structure | **Tie, different trade-offs** | Original: persistent sidebar with all categories (including a "Career 1" sidebar grouping — the tool itself exists in Toolnest under Business; only the grouping differs). Toolnest: clean top bar + separate pages per section, per the user's design brief. |

### Overall verdict
**Not yet better than the original — but very close.** Toolnest wins clearly on design cleanliness and on having zero ads, and matches the original exactly on tool coverage (547/547 slugs), languages (22 locales, 12,322 URLs), search, and privacy. It loses today on two things that matter more than looks: **6 tools are actually broken** (QR Code Generator, WiFi QR Generator, vCard QR Generator, PDF to Text, CSV Cleaner, World Clock) and **it loads noticeably slower** (tool pages ~2.8 s vs ~0.5 s). The original also leads on per-tool depth in places (JSON Studio). Fix Bugs 1–4 and the deep-link error, and Toolnest would be better than the original on every dimension except load speed and a few deep workbench-style tools.

**Fix order (priority):**
1. QR library URL (Bug 1) — 3 tools broken, one-line fix, highest user visibility.
2. PDF to Text via pdf.js (Bug 2) — a flagship PDF tool returning garbage is worse than a missing tool.
3. CSV Cleaner `ctx` error (Bug 3) — one-variable fix, a core Data tool.
4. World Clock zones (Bug 4).
5. Deep-link `BUILDERS` race (Bug 5) — console error on every shared/bookmarked tool link.
6. Sitemap placeholder domain (Bug 6) — only matters on deployment.
7. Then: load-speed work (defer/lazy-load builder scripts) and richer workbench views for the most-used tools (JSON Formatter first).

---

## 7. What could not be tested, and why

- **Camera/mic/screen tools** (`qr-scanner`, `webcam-photo`, `screen-recorder`, `webcam-recorder`, `voice-recorder`): need real hardware/permissions in the test browser. They render without errors; the QR scanner's library (jsQR) loads, but no scan was performed.
- **File-in tools in the NOT_DRIVEN list** (hex-viewer, file-hash, screenshot-studio, image-palette, image-dimensions, image-viewer, screenshot-stitch, phone/laptop mockups, color-blindness-simulator, pdf-viewer, pdf-screenshot, pdf-restrict, exif-viewer, audio-inspector, normalize-audio, extract-audio): pages render with file inputs and no console errors, but no file was driven through each one — only `image-metadata`, `pdf-presentation`, `exif-remover` and `pdf-to-text` were driven with real files.
- **Video re-encoding / MediaRecorder paths**: real-time and browser-dependent; not driven end-to-end.
- **Favourites/recents persistence**: session-only by design (stated in the footer); cross-session behaviour is out of scope for a static page.
- **The original's individual tools** were not driven end-to-end (only its homepage and JSON Formatter page were loaded in Chrome, plus the sitemap slug comparison). Comparison verdicts on per-tool depth rest on the JSON Formatter example and the homepage, not a full sweep of jellykit.site.
- **Load-time comparison caveat:** Toolnest was measured to `networkidle`; the original never reached `networkidle` within 90 s in one attempt, so its figure is DOMContentLoaded. The direction (original faster) is consistent across both tool-page loads (514 ms vs 2,761 ms), but the exact gap should not be quoted as precise.
