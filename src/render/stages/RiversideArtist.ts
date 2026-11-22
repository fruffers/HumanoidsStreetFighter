import type { Brush } from './Brush';
import { INK, brickWall, cloud, ironRailing, sashWindow, skyGradient, sparkle, sunGlow, tree, type Rng } from './paintKit';
import { HORIZON, type StageArtist, type WorldLayerId } from './StageArtist';

const WATER_TOP = HORIZON + 0.55;

/** The Letcombe Brook footpath: railings, a little iron footbridge, ducks and lots of green. */
export class RiversideArtist implements StageArtist {
  readonly id = 'riverside';
  readonly fighterTint: [number, number, number] = [0.98, 1.02, 1];
  readonly ambient = '#d8ffe6';

  paintSky(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    skyGradient(ctx, w, h, [[0, '#56b6ff'], [0.5, '#a5dcff'], [0.85, '#e5f7ff'], [1, '#fff8e3']]);
    sunGlow(ctx, w * 0.85, h * 0.12, h * 0.05, '#fffdf0', 'rgba(255,255,220,0.8)', 12);
  }

  paintLayer(id: WorldLayerId, b: Brush, rng: Rng): void {
    switch (id) {
      case 'clouds':
        for (let i = 0; i < 10; i++) cloud(b, b.left + (i + rng() * 0.6) * (b.widthM / 10), 4.8 + rng() * 3.3, 0.4 + rng() * 0.5);
        return;
      case 'far': return this.far(b, rng);
      case 'mid': return this.mid(b, rng);
      case 'ground': return this.ground(b, rng);
    }
  }

  private far(b: Brush, rng: Rng) {
    const rows: [number, string, string][] = [[3.4, '#8fd1b4', '#a8e0c4'], [2.6, '#6dbf98', '#86d1ab']];
    for (const [y, c1, c2] of rows) {
      for (let x = b.left; x < b.right; x += 0.8 + rng() * 0.4) b.circle(x, y + rng() * 0.6, 0.9 + rng() * 0.5, { fill: rng() < 0.5 ? c1 : c2 });
    }
    // Cottage peeking through the trees (like the reference)
    brickWall(b, -5.6, 1.0, 2.0, 1.8, { base: '#d27a5a', rng, brickW: 0.16, brickH: 0.055 });
    b.rect(-5.6, 1.0, 2.0, 1.8, { stroke: INK, lineWidth: 2 });
    b.poly([[-5.75, 2.8], [-4.6, 3.6], [-3.45, 2.8]], { fill: '#8a6f9e', stroke: INK, lineWidth: 2 });
    sashWindow(b, -5.3, 1.7, 0.35, 0.55, { rows: 2 });
    sashWindow(b, -4.4, 1.7, 0.35, 0.55, { rows: 2 });
  }

  private duck(b: Brush, x: number, y: number, s: number, facing: 1 | -1, baby = false) {
    const body = baby ? '#ffe066' : '#fffaf0';
    b.ellipse(x, y + 0.06 * s, 0.16 * s, 0.08 * s, { fill: body, stroke: INK, lineWidth: 2 });
    b.poly([[x - facing * 0.14 * s, y + 0.08 * s], [x - facing * 0.22 * s, y + 0.15 * s], [x - facing * 0.1 * s, y + 0.12 * s]], { fill: body, stroke: INK, lineWidth: 1.5 });
    b.circle(x + facing * 0.12 * s, y + 0.17 * s, 0.07 * s, { fill: baby ? body : '#2f9e6a', stroke: INK, lineWidth: 2 });
    b.poly([[x + facing * 0.17 * s, y + 0.16 * s], [x + facing * 0.26 * s, y + 0.14 * s], [x + facing * 0.17 * s, y + 0.12 * s]], { fill: '#ff9f43', stroke: INK, lineWidth: 1 });
    b.circle(x + facing * 0.13 * s, y + 0.19 * s, 0.012 * s + 0.004, { fill: INK });
    b.line([[x - 0.12 * s, y], [x + 0.12 * s, y]], 'rgba(255,255,255,0.7)', 2);
  }

  private mid(b: Brush, rng: Rng) {
    const base = HORIZON - 0.05;
    // Far bank: grass and ivy
    b.rect(b.left, WATER_TOP - 0.05, b.widthM, 1.2, { fill: '#5fb879' });
    for (let x = b.left; x < b.right; x += 0.25) b.circle(x, WATER_TOP + 0.4 + rng() * 0.3, 0.25, { fill: rng() < 0.5 ? '#4ea86a' : '#6cc487' });
    // Trees and willows behind the brook
    const palette = { dark: '#2f8a5a', mid: '#47ad6e', light: '#8fe09a' };
    for (let tx = b.left + 0.5; tx < b.right; tx += 2.4 + rng() * 0.8) tree(b, tx + rng() * 0.5, WATER_TOP + 0.3, 0.75 + rng() * 0.35, palette, rng);
    // Weeping willow
    const wx = 5.6;
    b.rect(wx - 0.1, WATER_TOP, 0.2, 1.8, { fill: '#7a5a46', stroke: INK, lineWidth: 2 });
    for (let i = 0; i < 26; i++) {
      const ax = wx - 1.2 + i * 0.1;
      const top = WATER_TOP + 2.3 - Math.abs(ax - wx) * 0.45;
      b.line([[ax, top], [ax + 0.08, WATER_TOP + 0.4 + rng() * 0.5]], i % 2 ? '#7fcf7c' : '#5fb86a', 6);
    }
    // The brook
    b.rect(b.left, base + 0.08, b.widthM, WATER_TOP - base - 0.05, { fill: b.linear(0, WATER_TOP, 0, base, [[0, '#4fb3c9'], [0.5, '#6fd0dd'], [1, '#9ee6ec']]) });
    for (let i = 0; i < 40; i++) {
      const x = b.left + rng() * b.widthM;
      const y = base + 0.15 + rng() * (WATER_TOP - base - 0.25);
      b.line([[x, y], [x + 0.25 + rng() * 0.4, y]], 'rgba(255,255,255,0.75)', 2);
    }
    // Lily pads & reeds
    for (let i = 0; i < 9; i++) {
      const x = b.left + rng() * b.widthM;
      b.ellipse(x, base + 0.25 + rng() * 0.2, 0.14, 0.05, { fill: '#5cbf6f', stroke: INK, lineWidth: 1.5 });
      if (rng() < 0.5) b.circle(x + 0.05, base + 0.3, 0.04, { fill: '#ff9fc4', stroke: INK, lineWidth: 1 });
    }
    for (let x = b.left; x < b.right; x += 0.9 + rng()) {
      for (let k = 0; k < 4; k++) b.line([[x + k * 0.05, WATER_TOP - 0.05], [x + k * 0.07 - 0.05, WATER_TOP + 0.45 + rng() * 0.2]], '#3f9a55', 3);
    }
    // Ducks: mum and ducklings
    this.duck(b, -3.2, base + 0.32, 1.1, -1);
    this.duck(b, -2.75, base + 0.3, 0.6, -1, true);
    this.duck(b, -2.45, base + 0.28, 0.6, -1, true);
    this.duck(b, -2.15, base + 0.3, 0.6, -1, true);
    this.duck(b, 3.6, base + 0.34, 1.0, 1);
    // The iron footbridge
    const bx0 = 0.6;
    const bx1 = 3.2;
    b.rect(bx0, base + 0.55, bx1 - bx0, 0.12, { fill: '#3a3352', stroke: INK, lineWidth: 2 });
    b.rect(bx0 + 0.05, base + 0.08, 0.12, 0.5, { fill: '#9c8f86', stroke: INK, lineWidth: 2 });
    b.rect(bx1 - 0.17, base + 0.08, 0.12, 0.5, { fill: '#9c8f86', stroke: INK, lineWidth: 2 });
    ironRailing(b, bx0, bx1, base + 0.67, 0.55, 0.1, '#2a2440');
    // Near railings along the brook edge (black iron, as in the reference)
    ironRailing(b, b.left, -0.4, base, 0.6, 0.12);
    ironRailing(b, 4.0, b.right, base, 0.6, 0.12);
    // Stone bank
    b.rect(b.left, base - 0.06, b.widthM, 0.12, { fill: '#b7aaa0', stroke: INK, lineWidth: 2 });
    for (let i = 0; i < 18; i++) sparkle(b, b.left + rng() * b.widthM, base + 0.15 + rng() * 0.4, 0.04 + rng() * 0.04, '#ffffff', 0.9);
    // Dragonflies / butterflies
    for (let i = 0; i < 6; i++) {
      const x = b.left + rng() * b.widthM;
      const y = 1.6 + rng() * 1.5;
      b.ellipse(x - 0.04, y, 0.05, 0.03, { fill: '#ffb3d9', stroke: INK, lineWidth: 1 }, 0.5);
      b.ellipse(x + 0.04, y, 0.05, 0.03, { fill: '#ffb3d9', stroke: INK, lineWidth: 1 }, -0.5);
    }
  }

  private ground(b: Brush, rng: Rng) {
    // Grass verge
    b.rect(b.left, HORIZON - 0.25, b.widthM, 0.3, { fill: '#6cc77f' });
    for (let x = b.left; x < b.right; x += 0.05) b.line([[x, HORIZON - 0.2], [x + 0.02, HORIZON + 0.02 + rng() * 0.06]], rng() < 0.5 ? '#4fae6a' : '#86dc93', 2);
    // Footpath
    b.rect(b.left, b.bottom, b.widthM, HORIZON - 0.25 - b.bottom, { fill: b.linear(0, HORIZON - 0.25, 0, b.bottom, [[0, '#e9e0d4'], [1, '#d4c7b8']]) });
    b.rect(b.left, HORIZON - 0.3, b.widthM, 0.06, { fill: '#c9b8a6' });
    for (let i = 0; i < 500; i++) b.circle(b.left + rng() * b.widthM, b.bottom + rng() * (HORIZON - 0.3 - b.bottom), 0.008 + rng() * 0.012, { fill: rng() < 0.5 ? '#f4ede4' : '#c3b4a3' });
    // Puddle reflecting the sky
    b.ellipse(3.5, -0.9, 0.9, 0.16, { fill: b.linear(0, -0.75, 0, -1.05, [[0, '#bfe6ff'], [1, '#8fcfff']]), stroke: 'rgba(59,42,94,0.35)', lineWidth: 2 });
    // Front grass and daisies
    b.rect(b.left, b.bottom, b.widthM, 0.35, { fill: '#5fbf74' });
    for (let x = b.left; x < b.right; x += 0.05) b.line([[x, b.bottom + 0.3], [x + 0.03, b.bottom + 0.38 + rng() * 0.1]], rng() < 0.5 ? '#4fae6a' : '#7fd88d', 2);
    for (let i = 0; i < 80; i++) {
      const x = b.left + rng() * b.widthM;
      const y = rng() < 0.5 ? b.bottom + 0.1 + rng() * 0.2 : HORIZON - 0.2 + rng() * 0.15;
      for (let p = 0; p < 5; p++) b.circle(x + Math.cos(p * 1.26) * 0.025, y + Math.sin(p * 1.26) * 0.025, 0.018, { fill: '#ffffff' });
      b.circle(x, y, 0.014, { fill: '#ffd84a' });
    }
    // Autumn leaves
    for (let i = 0; i < 25; i++) b.ellipse(b.left + rng() * b.widthM, b.bottom + 0.4 + rng() * 1.2, 0.04, 0.02, { fill: rng() < 0.5 ? '#ffb020' : '#ff7e5f', alpha: 0.8 }, rng() * 3);
  }
}
