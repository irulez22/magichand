/* Build js/art-masks/<category>.js - line masks for the colouring templates.

   Magic Painting's "stay inside the lines" help needs to know where each
   template's ink lines are. A canvas cannot read pixels from an image loaded
   over file:// (it is treated as cross-origin), so the line mask is built here
   ahead of time and shipped as a small script that the painting scene loads
   lazily, one category at a time, when a picture from it is chosen.

   Usage: node tools/build-art-masks.mjs
   Reads assets/art/<category>/*.png (PNG, non-interlaced, 8-bit RGBA/RGB/grey
   or 1/2/4/8-bit palette with tRNS) and writes one file per category:
     MG.ArtMasks["<category>/<file>"] = { w, h, rle: "<base64>" };
   rle is the row-major run lengths of alternating open/line pixels, starting
   with open, each as an unsigned LEB128 varint. A pixel is a line when it is
   mostly opaque and dark. Run again after adding or editing templates.
*/
import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const SRC = join(ROOT, 'assets', 'art');
const OUT = join(ROOT, 'js', 'art-masks');
const ALPHA_MIN = 110;
const LUMA_MAX = 200;

function decodePng(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG');
  let off = 8;
  let w = 0, h = 0, depth = 0, type = 0, interlace = 0;
  let palette = null, trns = null;
  const idat = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const kind = buf.toString('ascii', off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (kind === 'IHDR') {
      w = data.readUInt32BE(0); h = data.readUInt32BE(4);
      depth = data[8]; type = data[9]; interlace = data[12];
    } else if (kind === 'PLTE') palette = data;
    else if (kind === 'tRNS') trns = data;
    else if (kind === 'IDAT') idat.push(data);
    else if (kind === 'IEND') break;
    off += 12 + len;
  }
  if (interlace) throw new Error('interlaced PNG not supported');
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
  if (!channels) throw new Error('unsupported colour type ' + type);
  if (type !== 3 && depth !== 8) throw new Error('unsupported bit depth ' + depth);
  const bpp = Math.max(1, (channels * depth) >> 3);
  const stride = (w * channels * depth + 7) >> 3;
  const raw = inflateSync(Buffer.concat(idat));
  const px = Buffer.alloc(stride * h);
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const cur = px.subarray(y * stride, (y + 1) * stride);
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0;
      const b = prev[i];
      const c = i >= bpp ? prev[i - bpp] : 0;
      let v = line[i];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : (pb <= pc ? b : c);
      }
      cur[i] = v & 255;
    }
    prev = cur;
  }
  const rgba = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const row = px.subarray(y * stride, (y + 1) * stride);
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      if (type === 3) {
        const perByte = 8 / depth;
        const byte = row[Math.floor(x / perByte)];
        const shift = 8 - depth * ((x % perByte) + 1);
        const idx = (byte >> shift) & ((1 << depth) - 1);
        rgba[o] = palette[idx * 3]; rgba[o + 1] = palette[idx * 3 + 1]; rgba[o + 2] = palette[idx * 3 + 2];
        rgba[o + 3] = trns && idx < trns.length ? trns[idx] : 255;
      } else if (type === 6) {
        rgba.set(row.subarray(x * 4, x * 4 + 4), o);
      } else if (type === 2) {
        rgba[o] = row[x * 3]; rgba[o + 1] = row[x * 3 + 1]; rgba[o + 2] = row[x * 3 + 2]; rgba[o + 3] = 255;
      } else if (type === 4) {
        rgba[o] = rgba[o + 1] = rgba[o + 2] = row[x * 2]; rgba[o + 3] = row[x * 2 + 1];
      } else {
        rgba[o] = rgba[o + 1] = rgba[o + 2] = row[x]; rgba[o + 3] = 255;
      }
    }
  }
  return { w, h, rgba };
}

function varint(out, n) {
  while (n > 127) { out.push((n & 127) | 128); n >>>= 7; }
  out.push(n);
}

function encodeMask({ w, h, rgba }) {
  const out = [];
  let want = 0; // 0 = open, 1 = line
  let run = 0;
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    const luma = 0.299 * rgba[o] + 0.587 * rgba[o + 1] + 0.114 * rgba[o + 2];
    const line = rgba[o + 3] >= ALPHA_MIN && luma <= LUMA_MAX ? 1 : 0;
    if (line === want) run++;
    else { varint(out, run); want = line; run = 1; }
  }
  varint(out, run);
  return Buffer.from(out).toString('base64');
}

mkdirSync(OUT, { recursive: true });
let files = 0;
let bytes = 0;
const cats = [];
for (const cat of readdirSync(SRC).sort()) {
  const dir = join(SRC, cat);
  if (!statSync(dir).isDirectory()) continue;
  const masks = {};
  for (const f of readdirSync(dir).filter((n) => n.toLowerCase().endsWith('.png')).sort()) {
    const img = decodePng(readFileSync(join(dir, f)));
    masks[cat + '/' + f] = { w: img.w, h: img.h, rle: encodeMask(img) };
    files++;
  }
  const js = '/* Generated by tools/build-art-masks.mjs - do not hand-edit. */\n' +
    'window.MG = window.MG || {};\n' +
    'MG.ArtMasks = MG.ArtMasks || {};\n' +
    Object.keys(masks).map((k) => 'MG.ArtMasks[' + JSON.stringify(k) + '] = ' + JSON.stringify(masks[k]) + ';').join('\n') +
    '\n';
  writeFileSync(join(OUT, cat + '.js'), js);
  bytes += js.length;
  cats.push(cat);
}
console.log(JSON.stringify({ ok: true, categories: cats.length, files, kb: Math.round(bytes / 1024) }));
