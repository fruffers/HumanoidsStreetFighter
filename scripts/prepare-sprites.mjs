// Copies the robot pose PNGs from Resources/ into public/sprites/ (unaltered)
// and measures every frame so the game can scale each robot to its real height
// and anchor its feet. Output: src/data/spriteMeta.generated.json
//
// Two naming schemes exist in Resources (with and without manifest.json), so each
// canonical frame lists the candidate filenames it may be stored under.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcRoot = path.join(root, 'Resources', 'AutodiscoveryStreetFighterSprites');
const outRoot = path.join(root, 'public', 'sprites');
const metaFile = path.join(root, 'src', 'data', 'spriteMeta.generated.json');

const FRAME_SOURCES = {
  idle1: ['idle_01'],
  idle2: ['idle_02'],
  walk1: ['walk_01_left_forward', 'walk_01'],
  walk2: ['walk_02_right_forward', 'walk_02'],
  sprint1: ['sprint_01_left_forward', 'sprint_01'],
  sprint2: ['sprint_02_right_forward', 'sprint_02'],
  jump: ['jump', 'jump_01'],
  jump2: ['double_jump', 'jump_02'],
  land: ['land', 'jump_land'],
  punch1: ['punch_01_straight', 'punch_01'],
  punch2: ['punch_02_hook', 'punch_02'],
  punch3: ['punch_03_rising', 'punch_03'],
  kick1: ['kick_01_front', 'kick_01'],
  kick2: ['kick_02_side', 'kick_02'],
  kick3: ['kick_03_spinning', 'kick_03'],
  super: ['super'],
  win: ['win'],
  lose: ['lose'],
};

const SOLID_ALPHA = 200; // ignore soft glow / effect pixels when measuring the body
const MIN_ROW_PIXELS = 3;

function measure(png) {
  const { width: w, height: h, data } = png;
  const rowCounts = new Uint32Array(h);
  const colHist = new Uint32Array(w);
  let total = 0;
  let minX = w, maxX = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] >= SOLID_ALPHA) {
        rowCounts[y]++;
        colHist[x]++;
        total++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
  }
  let top = 0;
  while (top < h - 1 && rowCounts[top] < MIN_ROW_PIXELS) top++;
  let bottom = h - 1;
  while (bottom > 0 && rowCounts[bottom] < MIN_ROW_PIXELS) bottom--;

  // Median x of solid pixels: robust body centre even when a limb is extended.
  let acc = 0, ax = w / 2;
  for (let x = 0; x < w; x++) {
    acc += colHist[x];
    if (acc >= total / 2) { ax = x; break; }
  }

  // Head centre: median x of the top 12% of the body.
  const headRows = Math.max(4, Math.round((bottom - top) * 0.12));
  const headHist = new Uint32Array(w);
  let headTotal = 0;
  for (let y = top; y < top + headRows && y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] >= SOLID_ALPHA) { headHist[x]++; headTotal++; }
    }
  }
  let hacc = 0, headX = ax;
  for (let x = 0; x < w; x++) {
    hacc += headHist[x];
    if (hacc >= headTotal / 2) { headX = x; break; }
  }

  return { w, h, ax, top, bottom, left: Math.max(0, minX), right: Math.max(0, maxX), headX };
}

fs.mkdirSync(outRoot, { recursive: true });
fs.mkdirSync(path.dirname(metaFile), { recursive: true });

const meta = {};
for (const dir of fs.readdirSync(srcRoot, { withFileTypes: true })) {
  if (!dir.isDirectory()) continue;
  const posesDir = path.join(srcRoot, dir.name, 'poses');
  if (!fs.existsSync(posesDir)) continue;
  const outDir = path.join(outRoot, dir.name);
  fs.mkdirSync(outDir, { recursive: true });

  const frames = {};
  for (const [canon, candidates] of Object.entries(FRAME_SOURCES)) {
    const file = candidates.map((c) => path.join(posesDir, `${c}.png`)).find((f) => fs.existsSync(f));
    if (!file) throw new Error(`Missing frame ${canon} for ${dir.name}`);
    const buf = fs.readFileSync(file);
    frames[canon] = measure(PNG.sync.read(buf));
    fs.writeFileSync(path.join(outDir, `${canon}.png`), buf);
  }

  let manifest = null;
  const manifestPath = path.join(srcRoot, dir.name, 'manifest.json');
  if (fs.existsSync(manifestPath)) manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  meta[dir.name] = {
    standingHeightPx: frames.idle1.bottom - frames.idle1.top,
    manifestHeightCm: manifest?.nominal_height_cm ?? null,
    frames,
  };
  console.log(`  ${dir.name.padEnd(24)} standing ${meta[dir.name].standingHeightPx}px`);
}

fs.writeFileSync(metaFile, JSON.stringify(meta, null, 1));
console.log(`Prepared ${Object.keys(meta).length} robots -> public/sprites, ${path.relative(root, metaFile)}`);
