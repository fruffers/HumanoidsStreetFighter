// Converts the stage backgrounds in Resources/Backgrounds into web-friendly
// WebP files (full size + a small thumbnail) under public/backgrounds/.
//
// The camera zooms in on part of each picture (to keep the robots at true scale), so
// any softness in the artwork gets enlarged on screen. Two treatments help:
//  - Pictures shorter than TARGET_HEIGHT are upscaled here with a high-quality
//    Lanczos filter and a touch of sharpening (cleaner than the GPU's quick stretch).
//  - A painterly clean-up (Kuwahara filter, PAINT_RADIUS): smeary, upscaled texture
//    becomes clean flat shapes with crisp edges – like an anime background painting –
//    which suits the game's comic look. Set PAINT_RADIUS to 0 to use pictures untouched.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'Resources', 'Backgrounds');
const outDir = path.join(root, 'public', 'backgrounds');
fs.mkdirSync(outDir, { recursive: true });

/** Pictures shorter than this are upscaled to it (0 = never upscale: use pictures as made). */
const TARGET_HEIGHT = 0;
/** Browsers/GPUs commonly cap textures at 8192 px; stay safely inside that. */
const MAX_WIDTH = 8192;
const QUALITY = 92;
/** Painterly clean-up strength (Kuwahara radius in pixels); 0 = off. */
const PAINT_RADIUS = 0;
/** Changing any setting re-converts every background. */
const SETTINGS = JSON.stringify({ TARGET_HEIGHT, MAX_WIDTH, QUALITY, PAINT_RADIUS, v: 3 });
const settingsFile = path.join(outDir, '.settings.json');
const settingsChanged = !fs.existsSync(settingsFile) || fs.readFileSync(settingsFile, 'utf8') !== SETTINGS;

/**
 * Kuwahara filter on raw RGB: each pixel takes the average colour of whichever of its
 * four surrounding (r+1)x(r+1) quadrants is the most uniform. Smooths texture and
 * noise but keeps edges sharp. Summed-area tables make it fast; the picture is
 * processed in horizontal strips to keep memory small on very large images.
 */
function kuwahara(data, w, h, r) {
  const out = Buffer.alloc(data.length);
  const STRIP = 256;
  const W1 = w + 1;
  for (let sy = 0; sy < h; sy += STRIP) {
    const y0s = Math.max(0, sy - r);
    const y1s = Math.min(h - 1, sy + STRIP - 1 + r);
    const sh = y1s - y0s + 1;
    const size = W1 * (sh + 1);
    const R = new Float64Array(size), G = new Float64Array(size), B = new Float64Array(size);
    const L = new Float64Array(size), L2 = new Float64Array(size);
    for (let y = 0; y < sh; y++) {
      let rr = 0, rg = 0, rb = 0, rl = 0, rl2 = 0;
      const row = (y + y0s) * w;
      for (let x = 0; x < w; x++) {
        const i = (row + x) * 3;
        const cr = data[i], cg = data[i + 1], cb = data[i + 2];
        const lum = 0.299 * cr + 0.587 * cg + 0.114 * cb;
        rr += cr; rg += cg; rb += cb; rl += lum; rl2 += lum * lum;
        const o = (y + 1) * W1 + (x + 1), up = y * W1 + (x + 1);
        R[o] = R[up] + rr; G[o] = G[up] + rg; B[o] = B[up] + rb; L[o] = L[up] + rl; L2[o] = L2[up] + rl2;
      }
    }
    const box = (A, x0, y0, x1, y1) => A[(y1 + 1) * W1 + (x1 + 1)] - A[y0 * W1 + (x1 + 1)] - A[(y1 + 1) * W1 + x0] + A[y0 * W1 + x0];
    const yEnd = Math.min(h, sy + STRIP);
    for (let y = sy; y < yEnd; y++) {
      const ly = y - y0s; // row within the strip tables
      for (let x = 0; x < w; x++) {
        let best = Infinity, bx0 = 0, by0 = 0, bx1 = 0, by1 = 0;
        for (let q = 0; q < 4; q++) {
          const x0 = Math.max(0, q & 1 ? x : x - r), x1 = Math.min(w - 1, q & 1 ? x + r : x);
          const y0 = Math.max(0, q & 2 ? ly : ly - r), y1 = Math.min(sh - 1, q & 2 ? ly + r : ly);
          const n = (x1 - x0 + 1) * (y1 - y0 + 1);
          const m = box(L, x0, y0, x1, y1) / n;
          const v = box(L2, x0, y0, x1, y1) / n - m * m;
          if (v < best) { best = v; bx0 = x0; by0 = y0; bx1 = x1; by1 = y1; }
        }
        const n = (bx1 - bx0 + 1) * (by1 - by0 + 1);
        const i = (y * w + x) * 3;
        out[i] = Math.round(box(R, bx0, by0, bx1, by1) / n);
        out[i + 1] = Math.round(box(G, bx0, by0, bx1, by1) / n);
        out[i + 2] = Math.round(box(B, bx0, by0, bx1, by1) / n);
      }
    }
  }
  return out;
}

for (const file of fs.readdirSync(srcDir)) {
  if (!/\.(png|jpe?g|webp)$/i.test(file)) continue;
  const name = path.parse(file).name;
  const src = path.join(srcDir, file);
  const full = path.join(outDir, `${name}.webp`);
  const thumb = path.join(outDir, `${name}-thumb.webp`);
  const srcTime = fs.statSync(src).mtimeMs;
  const upToDate = fs.existsSync(full) && fs.existsSync(thumb) && fs.statSync(full).mtimeMs >= srcTime;
  if (upToDate && !settingsChanged) continue;

  const meta = await sharp(src, { limitInputPixels: false }).metadata();
  let pipeline = sharp(src, { limitInputPixels: false }).removeAlpha();
  const notes = [];
  if (meta.height < TARGET_HEIGHT) {
    const scale = Math.min(TARGET_HEIGHT / meta.height, MAX_WIDTH / meta.width);
    pipeline = pipeline.resize(Math.round(meta.width * scale), Math.round(meta.height * scale), { kernel: 'lanczos3' }).sharpen({ sigma: 0.7, m1: 0.6, m2: 1.2 });
    notes.push(`upscaled from ${meta.width}x${meta.height}`);
  } else if (meta.width > MAX_WIDTH) {
    pipeline = pipeline.resize({ width: MAX_WIDTH, kernel: 'lanczos3' });
    notes.push(`reduced to ${MAX_WIDTH} px wide (GPU limit)`);
  } else notes.push('as supplied');

  let { data, info } = await pipeline.raw().toBuffer({ resolveWithObject: true });
  if (PAINT_RADIUS > 0) {
    data = kuwahara(data, info.width, info.height, PAINT_RADIUS);
    notes.push(`painterly clean-up r${PAINT_RADIUS}`);
  }
  await sharp(data, { raw: { width: info.width, height: info.height, channels: 3 } }).webp({ quality: QUALITY, smartSubsample: true }).toFile(full);
  await sharp(src, { limitInputPixels: false }).resize({ width: 560 }).webp({ quality: 82 }).toFile(thumb);
  console.log(`  ${file} -> backgrounds/${name}.webp (${info.width}x${info.height}, ${notes.join(', ')})`);
}
fs.writeFileSync(settingsFile, SETTINGS);
console.log('Backgrounds ready.');
