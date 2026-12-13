#!/usr/bin/env node
/* Zero-dependency icon generator proof: parses our own SVG subset
   (path M/C/Z, fill / var() style, one translate group), rasterizes with
   scanline even-odd fill + 4x supersampling, encodes PNG with node:zlib. */
'use strict';
const fs = require('fs'), zlib = require('zlib'), path = require('path');

function parseSvg(file, theme) {
  const svg = fs.readFileSync(file, 'utf8');
  const vb = svg.match(/viewBox="([\d. -]+)"/)[1].split(/\s+/).map(Number);
  const shapes = [];
  // walk tags keeping current group translate
  let tx = 0, ty = 0;
  const tagRe = /<g transform="translate\(([\d. -]+)\)">|<\/g>|<path ([^>]+)\/>/g;
  let m;
  while ((m = tagRe.exec(svg))) {
    if (m[1]) { [tx, ty] = m[1].split(/\s+/).map(Number); continue; }
    if (m[0] === '</g>') { tx = ty = 0; continue; }
    const attrs = m[2];
    const d = attrs.match(/d="([^"]+)"/)[1];
    let fill = (attrs.match(/fill="([^"]+)"/) || [])[1];
    const style = (attrs.match(/style="fill:var\(--pankit-blade-(\d),([^)]+)\)"/) || []);
    if (style.length) fill = theme.blades[+style[1] - 1] || style[2];
    if (fill === 'currentColor') fill = theme.handle;
    shapes.push({ d, fill, tx, ty });
  }
  return { vb, shapes };
}

function flatten(d, tx, ty) {
  const toks = d.match(/[MCZ]|-?\d*\.?\d+/g);
  const polys = []; let poly = null, cur = null, i = 0;
  const num = () => parseFloat(toks[i++]);
  while (i < toks.length) {
    const t = toks[i++];
    if (t === 'M') { cur = [num() + tx, num() + ty]; poly = [cur]; polys.push(poly); }
    else if (t === 'C') {
      const p0 = cur, p1 = [num() + tx, num() + ty], p2 = [num() + tx, num() + ty], p3 = [num() + tx, num() + ty];
      const N = 20;
      for (let k = 1; k <= N; k++) {
        const u = k / N, v = 1 - u;
        poly.push([v*v*v*p0[0] + 3*v*v*u*p1[0] + 3*v*u*u*p2[0] + u*u*u*p3[0],
                   v*v*v*p0[1] + 3*v*v*u*p1[1] + 3*v*u*u*p2[1] + u*u*u*p3[1]]);
      }
      cur = p3;
    } else if (t === 'Z') { /* closed implicitly */ }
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
  for (const s of shapes) paint(flatten(s.d, s.tx, s.ty), hex(s.fill));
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
  const logoLight = parseSvg(path.join(root, 'assets', 'icons', 'logo-outlined.svg'), LIGHT);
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
  const og = encodePng(render(logoLight.shapes, logoLight.vb, 1200, 630, LIGHT.bg, 0.86), 1200, 630);
  fs.writeFileSync(path.join(out, 'assets', 'og.png'), og);
  sizes['og.png'] = og.length;
  const icoPngs = [16, 32, 48].map(size => ({
    size, data: encodePng(render(symbol.shapes, symbol.vb, size, size, DARK.bg, 0.92), size, size)
  }));
  const ico = encodeIco(icoPngs);
  fs.writeFileSync(path.join(iconsDir, 'favicon.ico'), ico);
  sizes['favicon.ico'] = ico.length;
  return sizes;
}
module.exports = { generateIcons };
