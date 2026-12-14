#!/usr/bin/env node
/* Zero-dependency icon generator proof: parses our own SVG subset
   (path M/C/Z, fill / var() style, one translate group), rasterizes with
   scanline even-odd fill + 4x supersampling, encodes PNG with node:zlib. */
'use strict';
const fs = require('fs'), zlib = require('zlib'), path = require('path');

function parseTransform(str) {
  // affine [a,b,c,d,e,f]: x' = a*x + c*y + e, y' = b*x + d*y + f
  let m = [1, 0, 0, 1, 0, 0];
  if (!str) return m;
  const re = /(translate|scale)\(([^)]+)\)/g; let t;
  while ((t = re.exec(str))) {
    const v = t[2].split(/[\s,]+/).filter(Boolean).map(Number);
    const n = t[1] === 'translate' ? [1, 0, 0, 1, v[0] || 0, v[1] || 0]
                                   : [v[0], 0, 0, v.length > 1 ? v[1] : v[0], 0, 0];
    m = [m[0]*n[0] + m[2]*n[1], m[1]*n[0] + m[3]*n[1],
         m[0]*n[2] + m[2]*n[3], m[1]*n[2] + m[3]*n[3],
         m[0]*n[4] + m[2]*n[5] + m[4], m[1]*n[4] + m[3]*n[5] + m[5]];
  }
  return m;
}
function compose(m, n) {
  return [m[0]*n[0] + m[2]*n[1], m[1]*n[0] + m[3]*n[1],
          m[0]*n[2] + m[2]*n[3], m[1]*n[2] + m[3]*n[3],
          m[0]*n[4] + m[2]*n[5] + m[4], m[1]*n[4] + m[3]*n[5] + m[5]];
}

function parseSvg(file, theme) {
  const svg = fs.readFileSync(file, 'utf8');
  const vb = svg.match(/viewBox="([\d. -]+)"/)[1].split(/\s+/).map(Number);
  const shapes = [];
  const stack = [[1, 0, 0, 1, 0, 0]];
  const tagRe = /<g(?:\s[^>]*)?>|<\/g>|<path ([^>]+)\/>/g;
  let m;
  while ((m = tagRe.exec(svg))) {
    if (m[0] === '</g>') { if (stack.length > 1) stack.pop(); continue; }
    if (m[0].startsWith('<g')) {
      const tr = (m[0].match(/transform="([^"]+)"/) || [])[1];
      stack.push(compose(stack[stack.length - 1], parseTransform(tr)));
      continue;
    }
    const attrs = m[1];
    const d = attrs.match(/d="([^"]+)"/)[1];
    let fill = (attrs.match(/fill="([^"]+)"/) || [])[1];
    const style = (attrs.match(/style="fill:var\(--pankit-blade-(\d),([^)]+)\)"/) || []);
    if (style.length) fill = theme.blades[+style[1] - 1] || style[2];
    const varFill = (fill || '').match(/^var\(--pankit-blade-(\d),([^)]+)\)$/);
    if (varFill) fill = theme.blades[+varFill[1] - 1] || varFill[2];
    if (fill === 'currentColor') fill = theme.handle;
    const tr = (attrs.match(/transform="([^"]+)"/) || [])[1];
    shapes.push({ d, fill, m: compose(stack[stack.length - 1], parseTransform(tr)) });
  }
  return { vb, shapes };
}

function flatten(d, m) {
  const toks = d.match(/[MLHVCQZmlhvcqz]|-?\d*\.?\d+(?:e-?\d+)?/g);
  const polys = []; let poly = null, cur = null, start = null, i = 0;
  const num = () => parseFloat(toks[i++]);
  const pt = (x, y) => [m[0]*x + m[2]*y + m[4], m[1]*x + m[3]*y + m[5]];
  while (i < toks.length) {
    let t = toks[i];
    if (/^-?[\d.]/.test(t)) t = 'L'; else i++;
    if (t === 'M') { cur = [num(), num()]; start = cur; poly = [pt(cur[0], cur[1])]; polys.push(poly); }
    else if (t === 'L') { cur = [num(), num()]; poly.push(pt(cur[0], cur[1])); }
    else if (t === 'H') { cur = [num(), cur[1]]; poly.push(pt(cur[0], cur[1])); }
    else if (t === 'V') { cur = [cur[0], num()]; poly.push(pt(cur[0], cur[1])); }
    else if (t === 'C') {
      const p0 = cur, p1 = [num(), num()], p2 = [num(), num()], p3 = [num(), num()];
      const N = 20;
      for (let k = 1; k <= N; k++) {
        const u = k / N, v = 1 - u;
        poly.push(pt(v*v*v*p0[0] + 3*v*v*u*p1[0] + 3*v*u*u*p2[0] + u*u*u*p3[0],
                     v*v*v*p0[1] + 3*v*v*u*p1[1] + 3*v*u*u*p2[1] + u*u*u*p3[1]));
      }
      cur = p3;
    } else if (t === 'Q') {
      const p0 = cur, p1 = [num(), num()], p2 = [num(), num()];
      const N = 16;
      for (let k = 1; k <= N; k++) {
        const u = k / N, v = 1 - u;
        poly.push(pt(v*v*p0[0] + 2*v*u*p1[0] + u*u*p2[0],
                     v*v*p0[1] + 2*v*u*p1[1] + u*u*p2[1]));
      }
      cur = p2;
    } else if (t === 'Z' || t === 'z') { cur = start; }
  }
  return polys;
}

const hex = h => [1, 3, 5].map(o => parseInt(h.substr(o, 2), 16));

function render(shapes, vb, W, H, bg, fitH) {
  const SS = 4, w = W * SS, h = H * SS;
  const buf = new Float32Array(w * h * 4); // premultiplied RGBA 0..1
  const [vx, vy, vw, vh] = vb;
  const scale = (H * fitH) / vh;
  const ox = (W - vw * scale) / 2 - vx * scale, oy = (H - vh * scale) / 2 - vy * scale;
  const paint = (polys, rgb) => {
    // edges in supersampled pixel coords
    const edges = [];
    for (const poly of polys) for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      edges.push([(a[0] * scale + ox) * SS, (a[1] * scale + oy) * SS,
                  (b[0] * scale + ox) * SS, (b[1] * scale + oy) * SS]);
    }
    for (let y = 0; y < h; y++) {
      const yc = y + 0.5, xs = [];
      for (const [x1, y1, x2, y2] of edges) {
        if ((y1 <= yc && y2 > yc) || (y2 <= yc && y1 > yc))
          xs.push(x1 + (yc - y1) / (y2 - y1) * (x2 - x1));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const xa = Math.max(0, Math.ceil(xs[k] - 0.5)), xb = Math.min(w - 1, Math.floor(xs[k + 1] - 0.5));
        for (let x = xa; x <= xb; x++) {
          const o = (y * w + x) * 4;
          buf[o] = rgb[0] / 255; buf[o + 1] = rgb[1] / 255; buf[o + 2] = rgb[2] / 255; buf[o + 3] = 1;
        }
      }
    }
  };
  if (bg) { const c = hex(bg); for (let i = 0; i < w * h; i++) { buf[i*4]=c[0]/255; buf[i*4+1]=c[1]/255; buf[i*4+2]=c[2]/255; buf[i*4+3]=1; } }
  for (const s of shapes) paint(flatten(s.d, s.m), hex(s.fill));
  // box downsample
  const out = Buffer.alloc(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let dy = 0; dy < SS; dy++) for (let dx = 0; dx < SS; dx++) {
      const o = ((y * SS + dy) * w + x * SS + dx) * 4;
      r += buf[o]; g += buf[o + 1]; b += buf[o + 2]; a += buf[o + 3];
    }
    const n = SS * SS, o = (y * W + x) * 4;
    out[o + 3] = Math.round(a / n * 255);
    if (a > 0) { out[o] = Math.round(r / a * 255); out[o + 1] = Math.round(g / a * 255); out[o + 2] = Math.round(b / a * 255); }
  }
  return out;
}

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function crc32(buf) { let c = 0xFFFFFFFF; for (const b of buf) c = crcTable[(c ^ b) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function encodePng(rgba, W, H) {
  const raw = Buffer.alloc(H * (1 + W * 4));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 4)] = 1; // Sub filter
    for (let x = 0; x < W * 4; x++) {
      const v = rgba[y * W * 4 + x], left = x >= 4 ? rgba[y * W * 4 + x - 4] : 0;
      raw[y * (1 + W * 4) + 1 + x] = (v - left) & 0xFF;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
function encodeIco(pngs) { // pngs: [{size, data}]
  const head = Buffer.alloc(6 + pngs.length * 16);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(pngs.length, 4);
  let off = head.length;
  pngs.forEach((p, i) => {
    const o = 6 + i * 16;
    head[o] = p.size >= 256 ? 0 : p.size; head[o + 1] = head[o];
    head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6);
    head.writeUInt32LE(p.data.length, o + 8); head.writeUInt32LE(off, o + 12);
    off += p.data.length;
  });
  return Buffer.concat([head, ...pngs.map(p => p.data)]);
}

const DARK = { handle: '#f5f7fa', blades: ['#95a4b9', '#ccd4e1', '#f0f3f8'], bg: '#0b0c0f' };
const LIGHT = { handle: '#0c0d11', blades: ['#313640', '#5e6673', '#a4acb7'], bg: '#ffffff' };
/* Generate binary brand icons into the build output. Zero committed
   binaries (UTF-8-only push connector): PNG/ICO are rasterized here
   from the committed SVGs with Node built-ins only. */
function generateIcons(root, out) {
  const iconsDir = path.join(out, 'assets', 'icons');
  fs.mkdirSync(iconsDir, { recursive: true });
  const symbol = parseSvg(path.join(root, 'assets', 'icons', 'symbol.svg'), DARK);
    const jobs = [
    ['apple-touch-icon.png', symbol, 180, 180, DARK.bg, 0.84],
    ['icon-192.png', symbol, 192, 192, DARK.bg, 0.84],
    ['icon-512.png', symbol, 512, 512, DARK.bg, 0.84],
    ['maskable-512.png', symbol, 512, 512, DARK.bg, 0.70],
  ];
  const sizes = {};
  for (const [name, src, W, H, bg, fit] of jobs) {
    const png = encodePng(render(src.shapes, src.vb, W, H, bg, fit), W, H);
    fs.writeFileSync(path.join(iconsDir, name), png);
    sizes[name] = png.length;
  }
  /* Social share cards (1200x630 OG/Twitter + 1080 square), light and
     dark, rasterized from the committed card SVGs (logo + outlined
     tagline). Platforms do not theme-switch og:image, so the light
     card stays the wired default; dark/square are published for
     manual posting. */
  const cardLight = parseSvg(path.join(root, 'assets', 'icons', 'social-card.svg'), LIGHT);
  const cardDark = parseSvg(path.join(root, 'assets', 'icons', 'social-card.svg'), DARK);
  const sqLight = parseSvg(path.join(root, 'assets', 'icons', 'social-square.svg'), LIGHT);
  const sqDark = parseSvg(path.join(root, 'assets', 'icons', 'social-square.svg'), DARK);
  [['og.png', cardLight, 1200, 630, LIGHT.bg],
   ['og-dark.png', cardDark, 1200, 630, DARK.bg],
   ['social-square.png', sqLight, 1080, 1080, LIGHT.bg],
   ['social-square-dark.png', sqDark, 1080, 1080, DARK.bg]
  ].forEach(([name, src, W, H, bg]) => {
    const png = encodePng(render(src.shapes, src.vb, W, H, bg, 1), W, H);
    fs.writeFileSync(path.join(out, 'assets', name), png);
    sizes[name] = png.length;
  });
  /* Favicon ICO: transparent, symbol only (no tile). Light/dark pair
     wired with media queries in index.html; apple-touch/manifest
     icons keep the dark tile by platform convention. */
  const symbolLight = parseSvg(path.join(root, 'assets', 'icons', 'symbol.svg'), LIGHT);
  [['favicon.ico', symbolLight], ['favicon-dark.ico', symbol]].forEach(([name, src]) => {
    const icoPngs = [16, 32, 48].map(size => ({
      size, data: encodePng(render(src.shapes, src.vb, size, size, null, 0.96), size, size)
    }));
    const ico = encodeIco(icoPngs);
    fs.writeFileSync(path.join(iconsDir, name), ico);
    sizes[name] = ico.length;
  });
  return sizes;
}
module.exports = { generateIcons };
