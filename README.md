# PanKit

Less busywork. More possibility.

PanKit is a small, everyday toolkit that lives in your browser. 375 free tools for images, PDFs, data, code, text, design, files, business, social, security and media — everything in one place, so you can get a small task done and move on with your day.

No sign-up. No uploads. Just get it done.

The catalogue used to list 547 separate tools; many were one-button variants of the same job, so they were consolidated into 375 fuller tools — one Image Converter instead of ten format pairs, one Case Converter instead of eleven single-case tools, and so on. Old links still work: every former tool opens its workbench with the right option already selected.

## How it works

Open `index.html` in any modern browser and start typing what you need to do — "compress image", "merge PDFs", "format JSON" — or press Cmd/Ctrl+K to search all 375 tools.

You can also drop a file anywhere on the page. PanKit looks at the file and points you to the tools that work with it. Your files stay on your device the whole time; nothing you process is sent anywhere.

## What you can do here

- **Images** — compress, resize, convert, crop, rotate, add filters and watermarks, pull out colours, and more.
- **PDFs** — merge, split, compress, rotate, extract text, protect and convert.
- **Text & Data** — count words, change case, clean up lines, sort and filter CSVs, format and check JSON, and compare files.
- **Developer** — encode and decode, hash, format code, generate UUIDs and passwords, check a JWT, test a regex.
- **Design & Business** — pick colours, make a palette or gradient, build an invoice, a quote or a receipt.
- **Security & Media** — check a password, generate keys, trim audio, convert video, make a GIF.

There is a full directory of all 375 tools on the All tools page, grouped into 12 categories.

## Privacy, by design

- Your files never leave your device.
- There is no account to create and nothing to install.
- Favourites, recent tools and your theme choice are saved on this device only.
- Most of it works offline once the page has loaded.

## Languages

PanKit is available in 22 languages, including Arabic, English, Spanish, French, German, Hindi, Japanese, Portuguese, Russian, Turkish and Urdu. Arabic and Urdu read right-to-left.

You can switch language from the menu at the top of the page.

## Running it yourself

No build step, no server needed to develop — just open the folder with any static server, or publish it as it is. To run it locally:

```sh
python3 -m http.server
```

then open <http://localhost:8000>.

To put it online with GitHub Pages:

1. Go to Settings → Pages in this repository.
2. Under "Build and deployment", choose **GitHub Actions** as the source.
3. Push to `main` (or `staging`) — the deploy workflow prerenders the
   full site, verifies it, and publishes it.
4. The site is live at <https://alihalaji.github.io/PanKit/>.

## Project layout

```text
index.html            Small shell: page structure, styles and scripts, nothing else.
assets/
  css/main.css        All styles.
  js/
    data.js           The tool catalogue, categories and directory (375 tools).
    i18n.js           Languages, UI strings and word dictionaries (22 languages).
    app.js            Search, command palette, routing, favourites and recents.
    shared.js         Shared helpers for building tool panels.
    tools-shared.js   Shared engines (images, PDF, audio/video, text/data).
    tools/            One file per category: text, data, developer, utilities,
                      images, pdf, files, design, business, social, security,
                      media — each holds that category's tools.
    scale.js          Localised pages, sitemap and robots downloads.
data/
  tools.json          The 375-tool catalogue as data (same values as data.js).
  i18n/<code>.json    One file per language: UI strings, category names, words.
```

The files under `data/` are the canonical data: the JavaScript data files carry the same values so the app loads synchronously, with no fetch and no build step. No third-party requests: libraries and fonts are served from this site. The heavier engines (PDF.js for PDF text extraction, Tesseract.js for OCR) load from this site on first use and are then cached by your browser, so the tools keep working offline once loaded.

## A few honest notes

A couple of tools have limits, and they say so inside the tool itself — for example, PDF to Text reads the text layer of a PDF, so a scanned page may come back partial, and business documents download as a page you can print to PDF from your browser. Encrypt Text is simple XOR + Base64 obfuscation, not real encryption; audio exports are WAV only; and video re-encoding happens in real time, so converting takes as long as the video itself.

If something does not work the way you expect, open an issue here and describe what you tried — what file, what tool, and what happened.

## Checking a build before you push

The deploy workflow prerenders the site and verifies the output on every push, but the same checks run locally first — that is the pre-push checklist:

```sh
node scripts/check-registry.js                       # catalogue consistency (559 entries, 375 real tools)
node scripts/prerender.js --full --out dist --vendor-dir vendor-out
node scripts/verify-build.js --dir dist              # build gates G1–G16
node scripts/mount-sweep.cjs --dir dist              # opens all 375 tools in headless Chromium
```

The mount sweep serves the built folder locally and opens every tool, failing if any tool throws, renders empty, shows the wrong name, or makes a request to another origin. It needs Playwright (`npm i playwright`, then `npx playwright install chromium`) and takes under a minute; `--aliases` also mounts the 184 old-link aliases, and `--pages` navigates each prerendered tool page instead (slower, stronger). All flags are documented in the script header. It is a local gate for now: the workflow already runs the registry and build gates on every push, and a browser install in CI is not worth it while tool changes are reviewed in batches that run this sweep before pushing.

