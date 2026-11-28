// Copies the robot pose PNGs from Resources/ into public/sprites/ (unaltered)
// and measures every frame so the game can scale each robot to its real height
// and anchor its feet. Output: src/data/spriteMeta.generated.json
//
// Several naming schemes exist in Resources (poses/ folders, loose files, different
// names), so each canonical frame lists the candidate filenames it may be stored
// under – in order – ending with a sensible stand-in pose when a robot lacks one
// (e.g. Microduck's "bite" is used for its punches, R1's "block" for its super).
// Very large source images are downscaled so the game stays light.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import sharp from 'sharp';

/** Source images wider than this are resized to TARGET_SIZE for the game. */
const MAX_SOURCE = 900;
const TARGET_SIZE = 640;

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcRoot = path.join(root, 'Resources', 'AutodiscoveryStreetFighterSprites');
const outRoot = path.join(root, 'public', 'sprites');
const metaFile = path.join(root, 'src', 'data', 'spriteMeta.generated.json');

const FRAME_SOURCES = {
  idle1: ['idle_01', 'idle1', 'idle_01_relaxed'],
  idle2: ['idle_02', 'idle2', 'idle_02_guard'],
  walk1: ['walk_01_left_forward', 'walk_01', 'walk1', 'walk_01_front_left_rear_right'],
  walk2: ['walk_02_right_forward', 'walk_02', 'walk2', 'walk_02_front_right_rear_left'],
  sprint1: ['sprint_01_left_forward', 'sprint_01', 'sprint1', 'sprint_01_diagonal_A'],
  sprint2: ['sprint_02_right_forward', 'sprint_02', 'sprint2', 'sprint_02_diagonal_B'],
  jump: ['jump', 'jump_01', 'jump1', 'jump_01_takeoff', 'leap_takeoff'],
  jump2: ['double_jump', 'jump_02', 'jump2', 'jump_02_double_jump', 'airborne_pounce'],
  land: ['land', 'jump_land', 'landing', 'land_01', 'idle2'],
  // Microduck bites instead of punching: a peck, a long lunge, then a rising bite (also its anti-air).
  // The four-legged GD01 swipes with its front arms and lunges, pounces and sweeps instead of kicking.
  punch1: ['punch_01_straight', 'punch_01', 'bite3', 'bite', 'punch_01_right_swipe'],
  punch2: ['punch_02_hook', 'punch_02', 'bite', 'punch_02_left_swipe'],
  punch3: ['punch_03_rising', 'punch_03', 'bite2', 'bite', 'strike_03_rising'],
  kick1: ['kick_01_front', 'kick_01', 'kick', 'pounce_strike'],
  kick2: ['kick_02_side', 'kick_02', 'kick2', 'kick', 'lateral_lunge'],
  kick3: ['kick_03_spinning', 'kick_03', 'kick3', 'kick', 'spinning_sweep'],
  super: ['super', 'super_01', 'block', 'win'],
  win: ['win', 'win_01'],
  // The four-legged GD01 has no defeat pose: it slumps into its landing crouch.
  lose: ['lose', 'lose_01', 'land_01'],
  // Guard pose: a dedicated block pose where the art has one, otherwise idle.
  block: ['block', 'idle_02', 'idle2', 'idle_02_guard'],
};

/**
 * Small clean-ups for artefacts in the supplied art. Each one flood-fills from a
 * seed pixel, clearing connected pixels of similar colour (to full transparency).
 * The originals in Resources/ are never modified – only the copies we serve.
 */
const ART_FIXES = [
  // UBTECH Walker idle_02: translucent white haze in the gap between left arm and torso.
  { folder: 'UBTECH_Walker', frame: 'idle2', seeds: [[140, 120]], tolerance: 40 },
];

function clearRegion(png, [sx, sy], tolerance) {
  const { width: w, height: h, data } = png;
  const s = (sy * w + sx) * 4;
  const seed = [data[s], data[s + 1], data[s + 2]];
  const seen = new Uint8Array(w * h);
  const stack = [[sx, sy]];
  let cleared = 0;
  while (stack.length) {
    const [x, y] = stack.pop();
    if (x < 0 || y < 0 || x >= w || y >= h || seen[y * w + x]) continue;
    seen[y * w + x] = 1;
    const i = (y * w + x) * 4;
    if (data[i + 3] < 10 || Math.hypot(data[i] - seed[0], data[i + 1] - seed[1], data[i + 2] - seed[2]) > tolerance) continue;
    data[i + 3] = 0;
    cleared++;
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  return cleared;
}

/** Pieces smaller than this share of the main body, cut off at the image edge, are strays. */
const STRAY_MAX_SHARE = 0.06;

/**
 * Removes bits of neighbouring pictures: poses cut from a sprite sheet sometimes include
 * a sliver of the cell next to them (a foot, a cage, a swoosh). Any separate piece that
 * touches the image edge and is much smaller than the main body is cleared. Effects that
 * float free inside the picture (energy, sparks) are kept.
 */
function removeEdgeStrays(png) {
  const { width: w, height: h, data } = png;
  // Very faint glow (under ~8% opacity) does not join pieces together.
  const visible = (i) => data[i * 4 + 3] >= 20;
  const label = new Int32Array(w * h).fill(-1);
  const pieces = [];
  for (let start = 0; start < w * h; start++) {
    if (label[start] !== -1 || !visible(start)) continue;
    const piece = { pixels: [], edge: false };
    const stack = [start];
    label[start] = pieces.length;
    while (stack.length) {
      const j = stack.pop();
      piece.pixels.push(j);
      const x = j % w, y = (j - x) / w;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) piece.edge = true;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const k = ny * w + nx;
        if (label[k] === -1 && visible(k)) { label[k] = pieces.length; stack.push(k); }
      }
    }
    pieces.push(piece);
  }
  const main = Math.max(0, ...pieces.map((p) => p.pixels.length));
  let cleared = 0;
  for (const p of pieces) {
    if (!p.edge || p.pixels.length >= main * STRAY_MAX_SHARE) continue;
    for (const j of p.pixels) data[j * 4 + 3] = 0;
    cleared += p.pixels.length;
  }
  return cleared;
}

/**
 * Robots drawn in more than one form: each form's sub-folder becomes its own sprite set
 * (output name -> sub-folder). The GD01 mech fights upright, then drops onto all fours.
 */
const FORMS = {
  Unitree_GD01: { Unitree_GD01: 'GD01_Upright', Unitree_GD01_Quadruped: 'GD01_Quadruped' },
};

/**
 * Characters whose separate pose files were cut from their sprite sheet on a rigid grid –
 * figures that reach past their square (a jump, a kick) lost their feet there and picked
 * up slices of their neighbours. Their poses are cut straight from the sheet instead:
 * every separate shape belongs to the pose whose grid square holds its centre, so each
 * figure comes out whole. (Resources/ is never modified.)
 */
const ATLASES = {
  Aron_Kisdi: { file: 'Aron Kisdi Sprite Sheet.png', cols: 6, rows: 3 },
  Nicola_Musgrove: { file: "Nicola's lanyard-free sprite atlas.png", cols: 6, rows: 3 },
};
/** The poses of an 18-pose sheet, left to right and top to bottom. */
const ATLAS_ORDER = [
  'idle_01', 'idle_02', 'walk_01_left_forward', 'walk_02_right_forward', 'sprint_01_left_forward', 'sprint_02_right_forward',
  'jump_01_takeoff', 'jump_02_double_jump', 'land_01', 'punch_01_straight', 'punch_02_hook', 'punch_03_rising',
  'kick_01_front', 'kick_02_side', 'kick_03_spinning', 'super_01', 'win_01', 'lose_01',
];

/** Cuts every figure out of a sprite sheet whole. Returns PNG buffers by pose name. */
async function cutAtlas(file, cols, rows) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height, cw = w / cols, ch = h / rows;
  const cellAt = (x, y) => Math.min(rows - 1, Math.floor(y / ch)) * cols + Math.min(cols - 1, Math.floor(x / cw));
  const cellOf = new Int32Array(w * h).fill(-1);
  const seen = new Uint8Array(w * h);
  const solid = (j) => data[j * 4 + 3] >= 20;
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || !solid(s)) continue;
    // One separate shape (8-connected); it belongs to the square holding its centre.
    const px = [s];
    seen[s] = 1;
    let sx = 0, sy = 0;
    for (let k = 0; k < px.length; k++) {
      const j = px[k], x = j % w, y = (j - x) / w;
      sx += x; sy += y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const q = ny * w + nx;
        if (!seen[q] && solid(q)) { seen[q] = 1; px.push(q); }
      }
    }
    const cell = cellAt(sx / px.length, sy / px.length);
    for (const j of px) cellOf[j] = cell;
  }
  // Faint fringe pixels go with the square they sit in.
  for (let j = 0; j < w * h; j++) if (cellOf[j] === -1 && data[j * 4 + 3] > 0) cellOf[j] = cellAt(j % w, Math.floor(j / w));

  const out = new Map();
  for (let cell = 0; cell < Math.min(cols * rows, ATLAS_ORDER.length); cell++) {
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let j = 0; j < w * h; j++) {
      if (cellOf[j] !== cell || !solid(j)) continue;
      const x = j % w, y = (j - x) / w;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    if (x1 < 0) continue;
    const m = 4;
    x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(w - 1, x1 + m); y1 = Math.min(h - 1, y1 + m);
    const fw = x1 - x0 + 1, fh = y1 - y0 + 1;
    const buf = Buffer.alloc(fw * fh * 4);
    for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
      const j = (y + y0) * w + x + x0;
      if (cellOf[j] === cell) data.copy(buf, (y * fw + x) * 4, j * 4, j * 4 + 4);
    }
    out.set(ATLAS_ORDER[cell], await sharp(buf, { raw: { width: fw, height: fh, channels: 4 } }).png().toBuffer());
  }
  return out;
}

/** Every PNG under a folder (any depth). */
const walkPngs = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walkPngs(path.join(d, e.name)) : /\.png$/i.test(e.name) ? [path.join(d, e.name)] : []));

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

// One sprite set per robot folder – or per form, for robots drawn in several.
const sources = fs.readdirSync(srcRoot, { withFileTypes: true }).filter((d) => d.isDirectory()).flatMap((d) =>
  FORMS[d.name]
    ? Object.entries(FORMS[d.name]).map(([name, sub]) => ({ name, root: path.join(srcRoot, d.name, sub) }))
    : [{ name: d.name, root: path.join(srcRoot, d.name) }]);

const meta = {};
for (const dir of sources) {
  const posesDir = path.join(dir.root, 'poses');
  const looseDir = dir.root;
  // Files may carry a running number in front (e.g. Asimo's poses/01_idle_01_relaxed.png),
  // and may sit in sub-folders (e.g. GD01's Locomotion/ and Combat/).
  const numbered = new Map();
  for (const file of walkPngs(dir.root)) {
    const m = /^\d+_(.+)\.png$/i.exec(path.basename(file));
    if (m && !numbered.has(m[1])) numbered.set(m[1], file);
  }
  const sheet = ATLASES[dir.name];
  const atlas = sheet ? await cutAtlas(path.join(dir.root, sheet.file), sheet.cols, sheet.rows) : null;
  // A pose cut from the sprite sheet (a PNG buffer), or the path of a pose file.
  const findFile = (name) => atlas?.get(name) ?? [path.join(posesDir, `${name}.png`), path.join(looseDir, `${name}.png`)].find((p) => fs.existsSync(p)) ?? numbered.get(name);
  if (!FRAME_SOURCES.idle1.some(findFile)) continue;
  const outDir = path.join(outRoot, dir.name);
  fs.mkdirSync(outDir, { recursive: true });

  const frames = {};
  for (const [canon, candidates] of Object.entries(FRAME_SOURCES)) {
    const file = candidates.map(findFile).find(Boolean);
    if (!file) throw new Error(`Missing frame ${canon} for ${dir.name}`);
    let buf = Buffer.isBuffer(file) ? file : fs.readFileSync(file);
    const size = await sharp(buf).metadata();
    if ((size.width ?? 0) > MAX_SOURCE) buf = await sharp(buf).resize({ width: TARGET_SIZE }).png().toBuffer();
    const png = PNG.sync.read(buf);
    const fixes = ART_FIXES.filter((fx) => fx.folder === dir.name && fx.frame === canon);
    for (const fx of fixes) {
      const n = fx.seeds.reduce((sum, seed) => sum + clearRegion(png, seed, fx.tolerance), 0);
      console.log(`  art fix: ${dir.name}/${canon} cleared ${n} px`);
    }
    const strays = removeEdgeStrays(png);
    if (strays) console.log(`  stray bits: ${dir.name}/${canon} cleared ${strays} px`);
    if (fixes.length || strays) buf = PNG.sync.write(png);
    frames[canon] = measure(png);
    fs.writeFileSync(path.join(outDir, `${canon}.png`), buf);
  }

  let manifest = null;
  const manifestPath = path.join(dir.root, 'manifest.json');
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
