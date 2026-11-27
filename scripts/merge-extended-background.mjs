// Merges an extended (but shrunk) background with its original full-detail picture.
//
//   node scripts/merge-extended-background.mjs <Name> [originalGroundY originalHeightM]
//
// Reads Resources/Backgrounds/Extended/<Name>.png (the picture extended left and right by
// an image tool, which usually also shrinks it) and Resources/Backgrounds/ShortBackgrounds/
// <Name>.png (the original). It finds exactly where the original sits in the extended
// picture, enlarges the extended picture to the original's scale, lays the original over
// the middle with soft seams, and writes Resources/Backgrounds/<Name>.png. Given the
// original's floor line and height in metres, it prints the new groundY / heightM for
// src/data/stages.ts. Only works when the tool really extended the picture rather than
// re-arranging it (a high "match difference" means check the seams).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'Resources', 'Backgrounds');
const [, , name, groundArg, heightArg] = process.argv;
if (!name) {
  console.error('Usage: node scripts/merge-extended-background.mjs <Name> [originalGroundY originalHeightM]');
  process.exit(1);
}
const extFile = path.join(ROOT, 'Extended', `${name}.png`);
const origFile = path.join(ROOT, 'ShortBackgrounds', `${name}.png`);
for (const f of [extFile, origFile]) if (!fs.existsSync(f)) { console.error(`Missing ${f}`); process.exit(1); }
/** Pixels of soft blend at the original's edges. */
const FEATHER = 90;

const gray = (file, w, h) => sharp(file).resize(w, h, { fit: 'fill' }).greyscale().raw().toBuffer();

/** Average absolute difference of the original (scaled to ow x oh) placed at (dx, dy). */
function score(O, ow, oh, N, NW, NH, dx, dy, step) {
  let e = 0;
  let n = 0;
  for (let y = 8; y < oh - 8; y += step) {
    const ny = y + dy;
    if (ny < 0 || ny >= NH) continue;
    for (let x = 8; x < ow - 8; x += step) {
      const nx = x + dx;
      if (nx < 0 || nx >= NW) continue;
      e += Math.abs(O[y * ow + x] - N[ny * NW + nx]);
      n++;
    }
  }
  return n > 500 ? e / n : Infinity;
}

const em = await sharp(extFile).metadata();
const om = await sharp(origFile).metadata();

// 1. Find the original inside the extended picture: coarse search at 1/4 size, then refine.
const D = 4;
const NW = Math.round(em.width / D);
const NH = Math.round(em.height / D);
const N = await gray(extFile, NW, NH);
let coarse = { e: Infinity };
for (let k = 0.9; k <= 1.12; k += 0.005) {
  const oh = Math.round(NH * k);
  const ow = Math.round((oh * om.width) / om.height);
  const O = await gray(origFile, ow, oh);
  for (let dy = -12; dy <= 12; dy++) {
    for (let dx = -10; dx <= NW - ow + 10; dx++) {
      const e = score(O, ow, oh, N, NW, NH, dx, dy, 3);
      if (e < coarse.e) coarse = { e, k, dx, dy };
    }
  }
}
const NF = await gray(extFile, em.width, em.height);
let fine = { e: Infinity };
for (let k = coarse.k - 0.006; k <= coarse.k + 0.006; k += 0.001) {
  const oh = Math.round(em.height * k);
  const ow = Math.round((oh * om.width) / om.height);
  const O = await gray(origFile, ow, oh);
  for (let dy = coarse.dy * D - 6; dy <= coarse.dy * D + 6; dy++) {
    for (let dx = coarse.dx * D - 6; dx <= coarse.dx * D + 6; dx++) {
      const e = score(O, ow, oh, NF, em.width, em.height, dx, dy, 4);
      if (e < fine.e) fine = { e, k, dx, dy, ow, oh };
    }
  }
}

// 2. Enlarge the extended picture so the original fits it 1:1.
const s = om.height / fine.oh;
const W = Math.round(em.width * s);
const H = Math.round(em.height * s);
const ox = Math.round(fine.dx * s);
const oy = Math.round(fine.dy * s);
const base = await sharp(extFile).resize(W, H, { kernel: 'lanczos3' }).removeAlpha().raw().toBuffer();
const orig = await sharp(origFile).removeAlpha().raw().toBuffer();

// 3. Lay the original over the middle with feathered edges.
const out = Buffer.from(base);
for (let y = 0; y < om.height; y++) {
  const cy = y + oy;
  if (cy < 0 || cy >= H) continue;
  // Only feather top/bottom where the extended picture continues past the original.
  const top = oy > 0 ? Math.min(1, (y + 1) / FEATHER) : 1;
  const bottom = oy + om.height < H ? Math.min(1, (om.height - y) / FEATHER) : 1;
  for (let x = 0; x < om.width; x++) {
    const cx = x + ox;
    if (cx < 0 || cx >= W) continue;
    const a = Math.min(1, (x + 1) / FEATHER, (om.width - x) / FEATHER, top, bottom);
    const i = (cy * W + cx) * 3;
    const j = (y * om.width + x) * 3;
    for (let c = 0; c < 3; c++) out[i + c] = Math.round(orig[j + c] * a + base[i + c] * (1 - a));
  }
}
const file = path.join(ROOT, `${name}.png`);
await sharp(out, { raw: { width: W, height: H, channels: 3 } }).png().toFile(file);
console.log(`Wrote ${file}: ${W}x${H}, original at x=${ox}, y=${oy}`);
console.log(`Match difference ${fine.e.toFixed(1)} (above ~35 usually means the tool re-arranged the picture – check the seams).`);
if (groundArg && heightArg) {
  const metresPerPixel = Number(heightArg) / om.height;
  const groundY = (oy + Number(groundArg) * om.height) / H;
  console.log(`stages.ts: groundY: ${groundY.toFixed(3)}, heightM: ${(H * metresPerPixel).toFixed(2)} (picture ${(W * metresPerPixel).toFixed(1)} m wide)`);
}
