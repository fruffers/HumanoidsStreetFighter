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
  walk1: ['walk_01_left_forward', 'walk_01', 'walk1', 'walk_01_diagonal_A_grounded'],
  walk2: ['walk_02_right_forward', 'walk_02', 'walk2', 'walk_02_diagonal_B_grounded'],
  sprint1: ['sprint_01_left_forward', 'sprint_01', 'sprint1', 'sprint_01_grounded'],
  sprint2: ['sprint_02_right_forward', 'sprint_02', 'sprint2', 'sprint_02_grounded'],
  // The four-legged GD01 never leaves the ground in its art: it coils (ready), lunges
  // forward (charge) and skids to a braced stop (with sparks) instead of jumping and landing.
  jump: ['jump', 'jump_01', 'jump1', 'jump_01_takeoff', 'ready_01'],
  jump2: ['double_jump', 'jump_02', 'jump2', 'jump_02_double_jump', 'jump_02_airborne', 'charge_01'],
  land: ['land', 'jump_land', 'landing', 'land_01', 'braced_skid', 'idle2'],
  // Microduck bites instead of punching: a peck, a long lunge, then a rising bite (also its anti-air).
  // The four-legged GD01 shoves, bashes and slams with its front limbs, and charges instead of kicking.
  punch1: ['punch_01_straight', 'punch_01', 'bite3', 'bite', 'forward_shove'],
  punch2: ['punch_02_hook', 'punch_02', 'bite', 'side_bash'],
  punch3: ['punch_03_rising', 'punch_03', 'bite2', 'bite', 'front_limb_slam'],
  kick1: ['kick_01_front', 'kick_01', 'kick', 'charge_01'],
  kick2: ['kick_02_side', 'kick_02', 'kick2', 'kick', 'side_bash'],
  kick3: ['kick_03_spinning', 'kick_03', 'kick3', 'kick', 'front_limb_slam'],
  super: ['super', 'super_01', 'block', 'win'],
  win: ['win', 'win_01'],
  lose: ['lose', 'lose_01', 'land_01'],
  // Guard pose: a dedicated block pose where the art has one, otherwise idle.
  block: ['block', 'guard_01', 'idle_02', 'idle2', 'idle_02_guard'],
};

/**
 * Small clean-ups for artefacts in the supplied art. Each one flood-fills from a
 * seed pixel, clearing connected pixels of similar colour (to full transparency).
 * The originals in Resources/ are never modified – only the copies we serve.
 */
const ART_FIXES = [
  // UBTECH Walker idle_02: translucent white haze in the gap between left arm and torso.
  { folder: 'UBTECH_Walker', frame: 'idle2', seeds: [[140, 120]], tolerance: 40 },
  // UBTECH Walker S3: white background left in the gap between the left arm and the body
  // (idle_01), and in the little gap inside the bent left arm (idle_02 – also its guard pose).
  { folder: 'Ubtech_Walker_S3', frame: 'idle1', seeds: [[33, 125]], tolerance: 30 },
  { folder: 'Ubtech_Walker_S3', frame: 'idle2', seeds: [[34, 94]], tolerance: 45 },
  { folder: 'Ubtech_Walker_S3', frame: 'block', seeds: [[34, 94]], tolerance: 45 },
  // ...and in super_01, where the orb's glow tinted it pale cyan: below both forearms, and
  // between each arm and the body. The arms are lit almost the same colour, so those gaps use
  // a tighter match (a looser one nibbles the forearm and upper arm).
  { folder: 'Ubtech_Walker_S3', frame: 'super', seeds: [[100, 125], [175, 125]], tolerance: 50 },
  { folder: 'Ubtech_Walker_S3', frame: 'super', seeds: [[102, 95], [167, 95]], tolerance: 30 },
  // super_01 also lost the outer half of the picture's right upper arm to the background
  // removal – only its thin outline (an arc) was left. Fill it back in, out to the outline.
  { folder: 'Ubtech_Walker_S3', frame: 'super', fillBetween: [174, 75, 192, 94] },
];

/**
 * Fills holes inside the box [x0, y0, x1, y1]: every see-through pixel with art on both sides of
 * it in the same row (within the box) is painted solid, blending from the colour on its left to
 * the colour on its right – then the same again up and down the columns, for any left over.
 * Returns how many pixels were filled.
 */
function fillBetween(png, [x0, y0, x1, y1]) {
  const { width: w, data } = png;
  const solid = (x, y) => data[(y * w + x) * 4 + 3] >= 200;
  let n = 0;
  // Along rows (dx = 1) then along columns (dy = 1).
  for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const fill = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (solid(x, y)) continue;
      let a = 1, b = 1;
      while (x - a * dx >= x0 && y - a * dy >= y0 && !solid(x - a * dx, y - a * dy)) a++;
      while (x + b * dx <= x1 && y + b * dy <= y1 && !solid(x + b * dx, y + b * dy)) b++;
      if (x - a * dx < x0 || y - a * dy < y0 || x + b * dx > x1 || y + b * dy > y1) continue;
      const t = a / (a + b), li = ((y - a * dy) * w + x - a * dx) * 4, ri = ((y + b * dy) * w + x + b * dx) * 4;
      fill.push([(y * w + x) * 4, [0, 1, 2].map((c) => Math.round(data[li + c] * (1 - t) + data[ri + c] * t))]);
    }
    for (const [i, rgb] of fill) { data[i] = rgb[0]; data[i + 1] = rgb[1]; data[i + 2] = rgb[2]; data[i + 3] = 255; }
    n += fill.length;
  }
  return n;
}

/** Makes every pixel from column x to the right edge transparent. Returns how many were visible. */
function clearFromX(png, x0) {
  const { width: w, height: h, data } = png;
  let n = 0;
  for (let y = 0; y < h; y++) for (let x = x0; x < w; x++) {
    const i = (y * w + x) * 4 + 3;
    if (data[i] > 0) n++;
    data[i] = 0;
  }
  return n;
}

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

/**
 * Art cut out with hard, fully solid edges and a light rim left over from its background
 * (pixels of trim). Those edges look jagged and outlined in white once the game scales them
 * up, so the rim is trimmed off and the new edge softened – like the rest of the cast.
 */
const SOFT_EDGES = {
  Ubtech_Walker_S3: 1,
};

/** Trims `trim` pixels off a figure's edge, then fades its outermost pixels for a smooth edge. */
function softenEdges(png, trim) {
  const { width: w, height: h, data } = png;
  const empty = (x, y) => x < 0 || y < 0 || x >= w || y >= h || data[(y * w + x) * 4 + 3] < 20;
  for (let t = 0; t < trim; t++) {
    const rim = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!empty(x, y) && (empty(x - 1, y) || empty(x + 1, y) || empty(x, y - 1) || empty(x, y + 1))) rim.push(y * w + x);
    }
    for (const j of rim) data[j * 4 + 3] = 0;
  }
  // The more of a pixel's 8 neighbours are empty, the more see-through it becomes
  // (a straight edge about two-thirds solid, a corner or tip under half).
  const fade = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (empty(x, y)) continue;
    let n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && empty(x + dx, y + dy)) n++;
    if (n) fade.push([(y * w + x) * 4 + 3, Math.max(0.3, 1 - 0.12 * n)]);
  }
  for (const [i, k] of fade) data[i] = Math.round(data[i] * k);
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
  Unitree_GD01: { Unitree_GD01: 'Upright', Unitree_GD01_Quadruped: 'Quadruped' },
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

/**
 * Cuts every figure out of a sprite sheet whole. Returns PNG buffers by pose name
 * (`order` names the poses left to right, top to bottom).
 */
async function cutAtlas(file, cols, rows, order = ATLAS_ORDER) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height, cw = w / cols, ch = h / rows;
  const cellAt = (x, y) => Math.min(rows - 1, Math.floor(y / ch)) * cols + Math.min(cols - 1, Math.floor(x / cw));
  const cellOf = new Int32Array(w * h).fill(-1);
  const seen = new Uint8Array(w * h);
  const solid = (j) => data[j * 4 + 3] >= 20;
  /** Lies largely (30%+) in a second square too. */
  const spansSquares = (px) => {
    const perCell = new Map();
    for (const j of px) { const c = cellAt(j % w, Math.floor(j / w)); perCell.set(c, (perCell.get(c) ?? 0) + 1); }
    const shares = [...perCell.values()].sort((a, b) => b - a);
    return shares.length > 1 && shares[1] >= px.length * 0.3;
  };
  /** Labels the fully solid pieces of a shape by their centre's square – null if they're still joined. */
  const seedSolidPieces = (px) => {
    const inShape = new Set(px.filter((j) => data[j * 4 + 3] >= 250));
    const done = new Set(), pieces = [];
    for (const s of inShape) {
      if (done.has(s)) continue;
      const piece = [s];
      done.add(s);
      for (let k = 0; k < piece.length; k++) {
        const j = piece[k], x = j % w, y = (j - x) / w;
        for (const q of [j - 1, j + 1, j - w, j + w]) { // 4-connected: a corner touch doesn't join
          if (Math.abs((q % w) - x) > 1 || q < 0 || q >= w * h) continue;
          if (inShape.has(q) && !done.has(q)) { done.add(q); piece.push(q); }
        }
      }
      pieces.push(piece);
    }
    if (pieces.some((p) => p.length > px.length * 0.2 && spansSquares(p))) return null;
    const seeds = [];
    // Only sizeable pieces decide; crumbs (a sliver of a foot by the border) join whichever
    // figure they're nearest to.
    for (const p of pieces) {
      if (p.length < px.length * 0.01) continue;
      let sx = 0, sy = 0;
      for (const j of p) { sx += j % w; sy += Math.floor(j / w); }
      const cell = cellAt(sx / p.length, sy / p.length);
      for (const j of p) { cellOf[j] = cell; seeds.push(j); }
    }
    return seeds;
  };
  /** Labels a shape's pixels that sit well inside a square (40px+ from its edges) by that square. */
  const seedCores = (px) => {
    const CORE = 40, seeds = [];
    for (const j of px) {
      const x = j % w, y = (j - x) / w, lx = x % cw, ly = y % ch;
      if (lx >= CORE && ly >= CORE && cw - lx >= CORE && ch - ly >= CORE) { cellOf[j] = cellAt(x, y); seeds.push(j); }
    }
    return seeds;
  };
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
    // A shape lying largely in two squares is two figures touching (e.g. two feet meeting at the
    // border), not one figure reaching over. Split it where they touch: figures usually meet only
    // through their soft, half-transparent edges, so the fully solid pixels fall into separate
    // pieces – each goes to the square holding its centre, and the soft edge pixels join the
    // nearest solid piece. (If even the solid pixels stay joined, each figure grows outwards
    // from the middle of its own square instead.)
    if (spansSquares(px)) {
      const queue = seedSolidPieces(px) ?? seedCores(px);
      for (let k = 0; k < queue.length; k++) {
        const j = queue[k], x = j % w, y = (j - x) / w;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const q = ny * w + nx;
          if (cellOf[q] === -1 && seen[q] && solid(q)) { cellOf[q] = cellOf[j]; queue.push(q); }
        }
      }
      for (const j of px) if (cellOf[j] === -1) cellOf[j] = cellAt(j % w, Math.floor(j / w));
      continue;
    }
    const cell = cellAt(sx / px.length, sy / px.length);
    for (const j of px) cellOf[j] = cell;
  }
  // Faint fringe pixels go with the square they sit in.
  for (let j = 0; j < w * h; j++) if (cellOf[j] === -1 && data[j * 4 + 3] > 0) cellOf[j] = cellAt(j % w, Math.floor(j / w));

  const out = new Map();
  for (let cell = 0; cell < Math.min(cols * rows, order.length); cell++) {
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
    out.set(order[cell], await sharp(buf, { raw: { width: fw, height: fh, channels: 4 } }).png().toBuffer());
  }
  return out;
}

/** A pose's name from its file name, without a running number or capitalised prefix in front. */
const poseName = (file) => /^(?:\d+_|[A-Z][A-Za-z0-9]*_)+(.+)\.png$/.exec(path.basename(file))?.[1];

/**
 * Where a pose file sits inside its sprite sheet (it is an exact crop of it): the offset where
 * a spread of its solid pixels matches the sheet best. Returns the centre of that spot.
 */
function locateCrop(sheet, pose) {
  const pw = pose.info.width, ph = pose.info.height, sw = sheet.info.width, sh = sheet.info.height;
  const samples = [];
  const step = Math.max(1, Math.floor((pw * ph) / 4000));
  for (let i = 0; i < pw * ph && samples.length < 400; i += step) {
    if (pose.data[i * 4 + 3] > 250) samples.push([i % pw, Math.floor(i / pw), pose.data[i * 4], pose.data[i * 4 + 1], pose.data[i * 4 + 2]]);
  }
  // Anything off by more than ~10 levels a channel on average can't be the spot – which lets
  // most offsets be ruled out after a sample or two.
  let best = { err: samples.length * 3 * 10, x: -1, y: -1 };
  for (let oy = 0; oy + ph <= sh; oy++) for (let ox = 0; ox + pw <= sw; ox++) {
    let err = 0;
    for (const [x, y, r, g, b] of samples) {
      const j = ((y + oy) * sw + x + ox) * 4;
      err += Math.abs(sheet.data[j] - r) + Math.abs(sheet.data[j + 1] - g) + Math.abs(sheet.data[j + 2] - b);
      if (err >= best.err) break;
    }
    if (err < best.err) best = { err, x: ox + pw / 2, y: oy + ph / 2 };
  }
  return { ...best, err: best.err / Math.max(1, samples.length * 3) };
}

/**
 * Poses supplied both as a sprite sheet (`*_Sheet.png`, 512-pixel grid squares) and as separate
 * files in an `Individual_Poses` folder beside it (GD01). The separate files are each cropped to
 * their own grid square, cutting off whatever reaches past it (a lunging leg, a raised fist) – so
 * each pose is cut whole from the sheet instead: the square it was cropped from is found exactly.
 */
async function posesFromSheets(root) {
  const found = new Map();
  for (const sheetFile of walkPngs(root).filter((f) => /_Sheet\.png$/i.test(f))) {
    const posesDir = path.join(path.dirname(sheetFile), 'Individual_Poses');
    if (!fs.existsSync(posesDir)) continue;
    const poses = walkPngs(posesDir);
    const { width = 0, height = 0 } = await sharp(sheetFile).metadata();
    const cols = Math.round(width / 512), rows = Math.round(height / 512);
    if (cols * rows !== poses.length) continue;
    const cells = await cutAtlas(sheetFile, cols, rows, Array.from({ length: cols * rows }, (_, i) => i));
    const sheetPx = await sharp(sheetFile).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const matches = new Map();
    let exact = true;
    for (const file of poses) {
      const spot = locateCrop(sheetPx, await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true }));
      if (spot.x < 0 || spot.err > 2) exact = false;
      matches.set(poseName(file), Math.min(rows - 1, Math.floor(spot.y / (height / rows))) * cols + Math.min(cols - 1, Math.floor(spot.x / (width / cols))));
    }
    // Every pose must be an exact crop with a square of its own – otherwise keep the separate files.
    if (!exact || new Set(matches.values()).size !== poses.length || [...matches.values()].some((c) => !cells.has(c))) {
      console.log(`  ${path.basename(sheetFile)}: poses don't match its squares one-to-one – using the separate files (${exact ? '' : 'not exact crops; '}${[...matches].map(([n, c]) => `${n}=${c}${cells.has(c) ? '' : '?'}`).join(' ')})`);
      continue;
    }
    for (const [name, cell] of matches) found.set(name, cells.get(cell));
    console.log(`  ${path.basename(sheetFile)}: ${[...matches].map(([name, cell]) => `${name}=${cell}`).join(' ')}`);
  }
  return found;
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
  // Files may carry a running number or a capitalised name in front (e.g. Asimo's
  // poses/01_idle_01_relaxed.png, GD01's GD01_Upright_idle_01.png), and may sit in sub-folders.
  const numbered = new Map();
  for (const file of walkPngs(dir.root)) {
    const name = poseName(file);
    if (name && !numbered.has(name)) numbered.set(name, file);
  }
  const sheet = ATLASES[dir.name];
  const atlas = sheet ? await cutAtlas(path.join(dir.root, sheet.file), sheet.cols, sheet.rows) : null;
  const fromSheets = await posesFromSheets(dir.root);
  // A pose cut from a sprite sheet (a PNG buffer), or the path of a pose file.
  const findFile = (name) => atlas?.get(name) ?? fromSheets.get(name) ?? [path.join(posesDir, `${name}.png`), path.join(looseDir, `${name}.png`)].find((p) => fs.existsSync(p)) ?? numbered.get(name);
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
      const n = fx.fillBetween ? fillBetween(png, fx.fillBetween)
        : fx.clearFromX !== undefined ? clearFromX(png, fx.clearFromX)
        : fx.seeds.reduce((sum, seed) => sum + clearRegion(png, seed, fx.tolerance), 0);
      console.log(`  art fix: ${dir.name}/${canon} ${fx.fillBetween ? 'filled' : 'cleared'} ${n} px`);
    }
    const strays = removeEdgeStrays(png);
    if (strays) console.log(`  stray bits: ${dir.name}/${canon} cleared ${strays} px`);
    const soften = SOFT_EDGES[dir.name];
    if (soften !== undefined) softenEdges(png, soften);
    if (fixes.length || strays || soften !== undefined) buf = PNG.sync.write(png);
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
