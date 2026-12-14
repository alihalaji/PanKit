#!/usr/bin/env node
/* PanKit — 375-tool mount sweep (Phase 5, item 5.3). Pre-push gate.
 *
 * Serves a built staging directory locally and opens every real tool
 * (375 at the current catalogue size; aliases excluded unless --aliases)
 * in headless Chromium, asserting for each tool that:
 *   - openTool(slug) does not throw and produces no pageerror
 *     (console errors also fail the gate; see --no-strict-console),
 *   - #toolBody mounts with at least one child element,
 *   - #toolName shows the tool's own name,
 *   - no request leaves the local server (zero third-party requests).
 *
 * This promotes the ad-hoc sweep that used to live inside the inside-*
 * translation suites into a standalone, documented gate. Unlike that
 * version it drives one tool at a time from Node, so a pageerror is
 * attributed to the exact slug, and it waits a short settle window
 * after each mount so asynchronous builder errors are caught too.
 *
 * Usage:
 *   node scripts/mount-sweep.cjs [--dir DIR] [--base /PanKit]
 *        [--port N] [--settle MS] [--expect N] [--aliases]
 *        [--pages [--jobs N]] [--only slug,slug] [--no-strict-console]
 *
 *   --dir     Built staging dir to serve. Default: ./dist if it exists,
 *             else ../pankit-staging relative to the repo root.
 *   --base    URL base path the build was prerendered for. Default:
 *             build-manifest.json's basePath in --dir, else /PanKit.
 *   --settle  Ms to wait after each mount before checking errors
 *             (default 60; raise if a builder gets slower to fail).
 *   --expect  Expected real-tool count (default 375; update together
 *             with scripts/check-registry.js when the catalogue grows).
 *   --aliases Also mount the 184 alias slugs (survivor + preset).
 *   --pages   Stronger, slower mode: navigate to each prerendered
 *             /tools/<slug>/ page instead of calling openTool() in one
 *             page. Catches per-page hydration/prerender breakage the
 *             in-page sweep cannot. Measured 2026-12-13 against the
 *             PanKit staging build: in-page 375 tools in ~38 s
 *             (~51 s with --aliases); --pages 375/375 in ~5.5 min
 *             with --jobs 4 on a busy 1.5-CPU box (~1 s/page
 *             sequential unloaded), so --pages is a pre-release
 *             check, not the every-push gate.
 *   --only    Comma-separated slugs, for reproducing a single failure.
 *
 * Playwright is the only dependency and is NOT vendored in this repo
 * (the site itself stays dependency-free). Resolution order:
 * $PLAYWRIGHT_PATH, a plain require('playwright'), then
 * ~/workspace/.pwtest/node_modules/playwright (this project's test
 * sandbox). Chromium: $CHROMIUM_PATH, else the newest
 * ~/.cache/ms-playwright/chromium-* build, else Playwright's default.
 *
 * Exit 0 when every tool mounts cleanly, 1 on any failure, 2 on setup
 * errors (missing dir / Playwright / Chromium).
 *
 * CI note: this gate is local-only for now. It could run in GitHub
 * Actions (the deploy job already has Node 24 on ubuntu-latest; add
 * `npm i playwright` + `npx playwright install --with-deps chromium`,
 * ~170 MB download, roughly 1-3 min uncached — cacheable via
 * actions/cache on ~/.cache/ms-playwright keyed by Playwright
 * version, after which it is just the ~40 s sweep, ideally as a step
 * between verify-build and upload-pages-artifact so a mount failure
 * blocks the deploy), but the deploy
 * workflow already prerenders 12,696 pages and runs verify-build's
 * G1-G16 gates on every push; adding a browser install to every push
 * buys little while the catalogue only changes in reviewed batches
 * that already run this sweep locally before pushing. Revisit if
 * tool builders start changing without a local pre-push run. The
 * workflow file is intentionally not edited here.
 */
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");

const ROOT = path.resolve(__dirname, "..");
const argv = process.argv.slice(2);
function arg(name, dflt) {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : dflt;
}
function flag(name) { return argv.includes(name); }

let DIR = arg("--dir", null);
if (!DIR) {
  if (fs.existsSync(path.join(ROOT, "dist", "index.html"))) DIR = path.join(ROOT, "dist");
  else if (fs.existsSync(path.join(ROOT, "..", "pankit-staging", "index.html")))
    DIR = path.join(ROOT, "..", "pankit-staging");
}
if (!DIR || !fs.existsSync(path.join(DIR, "index.html"))) {
  console.error("FATAL: no built staging dir (pass --dir DIR). Tried: " + (DIR || "./dist, ../pankit-staging"));
  process.exit(2);
}
DIR = path.resolve(DIR);

let BASE = arg("--base", null);
if (!BASE) {
  try { BASE = JSON.parse(fs.readFileSync(path.join(DIR, "build-manifest.json"), "utf8")).basePath; }
  catch (e) { /* fall through */ }
}
BASE = (BASE || "/PanKit").replace(/\/$/, "");
const PORT = parseInt(arg("--port", "18933"), 10);
const SETTLE = parseInt(arg("--settle", "60"), 10);
const EXPECT = parseInt(arg("--expect", "375"), 10);
const PAGES_MODE = flag("--pages");
const JOBS = Math.max(1, parseInt(arg("--jobs", "1"), 10));
const WITH_ALIASES = flag("--aliases");
const STRICT_CONSOLE = !flag("--no-strict-console");
const ONLY = arg("--only", null) ? arg("--only", "").split(",").map(s => s.trim()).filter(Boolean) : null;

/* ---------- Playwright + Chromium resolution ---------- */
function loadPlaywright() {
  const candidates = [];
  if (process.env.PLAYWRIGHT_PATH) candidates.push(process.env.PLAYWRIGHT_PATH);
  candidates.push("playwright");
  candidates.push(path.join(os.homedir(), "workspace", ".pwtest", "node_modules", "playwright"));
  for (const c of candidates) {
    try { return require(c); } catch (e) { /* try next */ }
  }
  console.error("FATAL: Playwright not found. Install it (npm i playwright) or set PLAYWRIGHT_PATH.");
  process.exit(2);
}
function findChromium() {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  const cache = path.join(os.homedir(), ".cache", "ms-playwright");
  try {
    const builds = fs.readdirSync(cache)
      .filter(d => /^chromium-\d+$/.test(d))
      .sort((a, b) => parseInt(b.split("-")[1], 10) - parseInt(a.split("-")[1], 10));
    for (const b of builds) {
      const exe = path.join(cache, b, "chrome-linux64", "chrome");
      if (fs.existsSync(exe)) return exe;
    }
  } catch (e) { /* no cache dir */ }
  return undefined; // Playwright's bundled default
}

/* ---------- static server for the staging dir under BASE ---------- */
const MIME = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json", ".xml": "application/xml",
  ".txt": "text/plain", ".woff2": "font/woff2", ".wasm": "application/wasm",
  ".gz": "application/gzip", ".png": "image/png", ".jpg": "image/jpeg",
  ".gif": "image/gif", ".ico": "image/x-icon"
};
const server = http.createServer((req, res) => {
  let p;
  try { p = decodeURIComponent(new URL(req.url, "http://x").pathname); }
  catch (e) { res.writeHead(400); return res.end(); }
  if (BASE && p !== BASE && !p.startsWith(BASE + "/")) { res.writeHead(404); return res.end("nf"); }
  p = p.slice(BASE.length) || "/";
  let f = path.join(DIR, p);
  if (!f.startsWith(DIR)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, "index.html");
  if (!fs.existsSync(f)) {
    const nf = path.join(DIR, "404.html");
    res.writeHead(404, { "Content-Type": "text/html" });
    return fs.existsSync(nf) ? fs.createReadStream(nf).pipe(res) : res.end("nf");
  }
  res.writeHead(200, {
    "Content-Type": MIME[path.extname(f)] || "application/octet-stream",
    "Cache-Control": "no-cache"
  });
  fs.createReadStream(f).pipe(res);
});

(async () => {
  const t0 = Date.now();
  const { chromium } = loadPlaywright();
  await new Promise(r => server.listen(PORT, "127.0.0.1", r));
  const origin = "http://127.0.0.1:" + PORT;
  const home = origin + BASE + "/";
  console.log("mount-sweep: dir=" + DIR + " base=" + (BASE || "/") +
    " mode=" + (PAGES_MODE ? "pages(jobs=" + JOBS + ")" : "in-page") +
    " settle=" + SETTLE + "ms expect=" + EXPECT + (WITH_ALIASES ? " +aliases" : ""));

  const browser = await chromium.launch({
    executablePath: findChromium(),
    args: ["--no-sandbox"]
  });

  const failures = [];   // {slug, why}
  const external = [];   // urls that tried to leave the local server

  function wirePage(page, bucket) {
    page.on("pageerror", e => bucket.pageErrors.push(String(e.message || e)));
    page.on("console", m => {
      if (m.type() === "error") bucket.consoleErrors.push(m.text());
    });
    page.on("request", r => {
      const u = new URL(r.url());
      if (u.hostname !== "127.0.0.1" && u.protocol !== "data:" && u.protocol !== "blob:")
        external.push(r.url());
    });
  }

  /* Catalogue from the build itself: TOOLS is the registry the pages ship. */
  const probeCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const probe = await probeCtx.newPage();
  const probeBucket = { pageErrors: [], consoleErrors: [] };
  wirePage(probe, probeBucket);
  await probe.goto(home, { waitUntil: "load", timeout: 60000 });
  await probe.waitForTimeout(1000);
  const catalogue = await probe.evaluate(() => ({
    real: TOOLS.filter(t => !t.aliasOf).map(t => ({ slug: t.slug, name: t.name })),
    aliases: TOOLS.filter(t => t.aliasOf).map(t => ({ slug: t.slug, name: t.name })),
    realCount: window.REAL_TOOL_COUNT
  }));
  if (probeBucket.pageErrors.length)
    failures.push({ slug: "(home)", why: "pageerror on home: " + probeBucket.pageErrors[0] });
  if (!ONLY && catalogue.real.length !== EXPECT)
    failures.push({ slug: "(catalogue)", why: "real tools=" + catalogue.real.length + ", expected " + EXPECT + " (pass --expect if the catalogue changed)" });
  if (catalogue.realCount !== catalogue.real.length)
    failures.push({ slug: "(catalogue)", why: "REAL_TOOL_COUNT=" + catalogue.realCount + " != real slugs " + catalogue.real.length });

  let tools = WITH_ALIASES ? catalogue.real.concat(catalogue.aliases) : catalogue.real;
  if (ONLY) tools = tools.filter(t => ONLY.includes(t.slug));
  console.log("mount-sweep: " + tools.length + " tools to mount (" +
    catalogue.real.length + " real, " + catalogue.aliases.length + " aliases in catalogue)");

  async function checkMounted(page, tool, bucket) {
    const state = await page.evaluate(() => {
      const body = document.querySelector("#toolBody");
      const name = document.querySelector("#toolName");
      return {
        kids: body ? body.children.length : -1,
        name: name ? name.textContent.trim() : ""
      };
    }).catch(e => ({ kids: -1, name: "", evalErr: String(e.message || e) }));
    if (state.evalErr) failures.push({ slug: tool.slug, why: "evaluate failed: " + state.evalErr });
    else if (state.kids <= 0) failures.push({ slug: tool.slug, why: "#toolBody empty (kids=" + state.kids + ")" });
    else if (state.name !== tool.name)
      failures.push({ slug: tool.slug, why: "#toolName=" + JSON.stringify(state.name) + ", expected " + JSON.stringify(tool.name) });
    for (const e of bucket.pageErrors) failures.push({ slug: tool.slug, why: "pageerror: " + e });
    if (STRICT_CONSOLE)
      for (const e of bucket.consoleErrors) failures.push({ slug: tool.slug, why: "console error: " + e });
    else if (bucket.consoleErrors.length)
      console.log("  warn " + tool.slug + ": console error(s): " + bucket.consoleErrors[0]);
  }

  if (!PAGES_MODE) {
    /* In-page sweep: one page, openTool() per slug, errors attributed. */
    const bucket = { pageErrors: [], consoleErrors: [] };
    wirePage(probe, bucket);
    let done = 0;
    for (const tool of tools) {
      bucket.pageErrors.length = 0;
      bucket.consoleErrors.length = 0;
      const thrown = await probe.evaluate(slug => {
        try { openTool(slug); return null; }
        catch (e) { return String((e && e.message) || e); }
      }, tool.slug).catch(e => String(e.message || e));
      if (thrown) failures.push({ slug: tool.slug, why: "openTool threw: " + thrown });
      if (SETTLE) await probe.waitForTimeout(SETTLE);
      await checkMounted(probe, tool, bucket);
      if (++done % 75 === 0) console.log("  ..." + done + "/" + tools.length);
    }
  } else {
    /* Pages sweep: navigate each prerendered tool page, JOBS in parallel. */
    let next = 0, done = 0;
    async function worker() {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
      const page = await ctx.newPage();
      const bucket = { pageErrors: [], consoleErrors: [] };
      wirePage(page, bucket);
      while (next < tools.length) {
        const tool = tools[next++];
        bucket.pageErrors.length = 0;
        bucket.consoleErrors.length = 0;
        try {
          await page.goto(origin + BASE + "/tools/" + tool.slug + "/",
            { waitUntil: "load", timeout: 60000 });
        } catch (e) {
          failures.push({ slug: tool.slug, why: "navigation failed: " + e.message });
          continue;
        }
        if (SETTLE) await page.waitForTimeout(SETTLE);
        await checkMounted(page, tool, bucket);
        if (++done % 75 === 0) console.log("  ..." + done + "/" + tools.length);
      }
      await ctx.close();
    }
    await Promise.all(Array.from({ length: JOBS }, worker));
  }

  await browser.close();
  server.close();

  if (external.length)
    failures.push({ slug: "(network)", why: external.length + " external request(s), first: " + external[0] });

  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  if (failures.length) {
    console.log("FAIL mount-sweep: " + failures.length + " failure(s) over " +
      tools.length + " tools in " + secs + "s");
    for (const f of failures.slice(0, 40)) console.log("  FAIL " + f.slug + " :: " + f.why);
    if (failures.length > 40) console.log("  ... and " + (failures.length - 40) + " more");
    process.exit(1);
  }
  console.log("PASS mount-sweep: " + tools.length + "/" + tools.length +
    " tools mounted cleanly (0 page errors, 0 external requests) in " + secs + "s");
})().catch(e => { console.error("FATAL", e); try { server.close(); } catch (_) {} process.exit(2); });
