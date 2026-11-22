import type { Brush } from './Brush';
import { INK, brickWall, cloud, neonSign, sashWindow, shade, skyGradient, sparkle, streetLamp, sunGlow, tree, type Rng } from './paintKit';
import { HORIZON, type StageArtist, type WorldLayerId } from './StageArtist';

const BRICK = '#c9583c';
const BLUE_BRICK = '#4a4f7a';
const SLATE = '#7b7aa6';

/** The Old Mill, Mill Street: Victorian banded brickwork glowing in a candy-floss sunset. */
export class OldMillArtist implements StageArtist {
  readonly id = 'mill';
  readonly fighterTint: [number, number, number] = [1.04, 0.97, 0.95];
  readonly ambient = '#ffc6a8';

  paintSky(ctx: CanvasRenderingContext2D, w: number, h: number, rng: Rng): void {
    skyGradient(ctx, w, h, [[0, '#7f8cf0'], [0.35, '#c7a3f0'], [0.62, '#ffb3cf'], [0.85, '#ffd2a1'], [1, '#ffe9b8']]);
    sunGlow(ctx, w * 0.78, h * 0.72, h * 0.09, '#fff1c9', 'rgba(255,214,150,0.85)', 10);
    for (let i = 0; i < 30; i++) {
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(rng() * w, rng() * h * 0.25, 1 + rng(), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  paintLayer(id: WorldLayerId, b: Brush, rng: Rng): void {
    switch (id) {
      case 'clouds':
        for (let i = 0; i < 8; i++) cloud(b, b.left + (i + rng() * 0.5) * (b.widthM / 8), 4.2 + rng() * 3.5, 0.5 + rng() * 0.4, '#ffe3ef', '#f5b8d4');
        return;
      case 'far': return this.far(b, rng);
      case 'mid': return this.mid(b, rng);
      case 'ground': return this.ground(b, rng);
    }
  }

  private far(b: Brush, rng: Rng) {
    // Distant mill chimney and water tower silhouettes
    b.rect(5.2, 0.2, 0.55, 7.2, { fill: '#c98fb6' });
    b.rect(5.1, 7.3, 0.75, 0.25, { fill: '#b97fa6' });
    b.rect(-6.2, 0.2, 2.8, 5.2, { fill: '#d39cbf' });
    b.poly([[-6.4, 5.4], [-4.8, 6.4], [-3.2, 5.4]], { fill: '#c08bb0' });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) b.rect(-5.9 + i * 0.65, 1.2 + j * 1.0, 0.3, 0.5, { fill: '#ffd7a8' });
    // Tree line in warm silhouette
    for (let i = 0; b.left + i * 1.05 < b.right + 1; i++) {
      const cx = b.left + i * 1.05 + rng() * 0.4;
      b.circle(cx, 2.6 + rng() * 0.8, 0.9 + rng() * 0.4, { fill: i % 2 ? '#9c86c9' : '#8b78bd' });
    }
  }

  private bandedWall(b: Brush, x: number, y: number, w: number, h: number, floors: number, rng: Rng, color = BRICK) {
    brickWall(b, x, y, w, h, { base: color, rng, brickW: 0.21, brickH: 0.07 });
    const floorH = h / floors;
    for (let f = 1; f <= floors; f++) b.rect(x, y + f * floorH - 0.18, w, 0.07, { fill: BLUE_BRICK });
    b.rect(x, y, w, h, { stroke: INK, lineWidth: 3 });
  }

  private mill(b: Brush, rng: Rng) {
    const x = -1.9;
    const w = 4.4;
    const base = HORIZON - 0.05;
    const h = 4.6;
    // Stone foundation by the brook
    b.rect(x, base, w, 0.35, { fill: '#a99c8f', stroke: INK, lineWidth: 2 });
    for (let i = 0; i < 12; i++) b.roundRect(x + 0.05 + i * 0.36, base + 0.05, 0.3, 0.12 + rng() * 0.1, 0.05, { fill: '#b9ada1' });
    this.bandedWall(b, x, base + 0.35, w, h, 3, rng);
    // Windows with blue-brick arches (three rows of four)
    const cols = 4;
    for (let f = 0; f < 3; f++) {
      for (let c = 0; c < cols; c++) {
        const wx = x + 0.38 + c * (w - 0.6) / cols;
        const wy = base + 0.35 + 0.35 + f * (h / 3);
        if (f === 0 && c === 3) continue; // garage door goes here
        sashWindow(b, wx, wy, 0.55, 0.62, { arch: BLUE_BRICK, cols: 3, rows: 3, glow: f === 1 && c === 1 });
      }
    }
    // White garage doors + name plaque
    const gx = x + w - 1.25;
    b.rect(gx, base + 0.35, 1.05, 1.05, { fill: '#f6f4ef', stroke: INK, lineWidth: 2.5 });
    b.line([[gx + 0.525, base + 0.35], [gx + 0.525, base + 1.4]], '#cfcac0', 2);
    for (let i = 1; i < 6; i++) b.line([[gx, base + 0.35 + i * 0.18], [gx + 1.05, base + 0.35 + i * 0.18]], '#e2ded6', 1.5);
    b.rect(x + 1.55, base + 1.55, 0.9, 0.16, { fill: '#2b2350', stroke: INK, lineWidth: 1.5 });
    b.text('THE OLD MILL', x + 2.0, base + 1.59, 0.1, { fill: '#ffe9b8' });
    // Red round lamp on the wall
    b.circle(x + w - 0.35, base + 2.7, 0.14, { fill: '#e8364f', stroke: INK, lineWidth: 2 });
    b.circle(x + w - 0.39, base + 2.74, 0.05, { fill: '#ff9aa8' });
    // Slate roof
    const top = base + 0.35 + h;
    b.poly([[x - 0.15, top], [x + 0.35, top + 1.35], [x + w - 0.35, top + 1.35], [x + w + 0.15, top]], { fill: SLATE, stroke: INK, lineWidth: 3 });
    for (let i = 0; i < 5; i++) b.line([[x + 0.1 + i * 0.05, top + 0.27 * (i + 1)], [x + w - 0.1 - i * 0.05, top + 0.27 * (i + 1)]], shade(SLATE, -0.15), 1.5);
    for (let i = 0; i < 3; i++) b.rect(x + 0.8 + i * 0.6, top + 0.95, 0.28, 0.16, { fill: '#bfe3ff', stroke: INK, lineWidth: 1.5 });
    // White gabled dormer with fancy bargeboards and a Juliet balcony
    const dx = x + w - 1.35;
    b.rect(dx, top - 0.6, 0.85, 1.4, { fill: '#fbfaf7', stroke: INK, lineWidth: 2.5 });
    for (let i = 1; i < 6; i++) b.line([[dx + i * 0.14, top - 0.6], [dx + i * 0.14, top + 0.8]], '#e6e2da', 1.2);
    b.poly([[dx - 0.12, top + 0.8], [dx + 0.425, top + 1.35], [dx + 0.97, top + 0.8]], { fill: '#fbfaf7', stroke: INK, lineWidth: 2.5 });
    for (let i = 0; i < 6; i++) b.circle(dx + 0.06 + i * 0.15, top + 0.78, 0.05, { fill: '#fbfaf7', stroke: INK, lineWidth: 1 });
    b.poly([[dx + 0.425, top + 1.35], [dx + 0.425, top + 1.6]], { stroke: INK, lineWidth: 2 }, false);
    sashWindow(b, dx + 0.2, top - 0.35, 0.45, 0.95, { rows: 3, sill: false });
    b.rect(dx + 0.12, top - 0.38, 0.61, 0.32, { stroke: '#2a2440', lineWidth: 2 });
    for (let i = 0; i < 7; i++) b.line([[dx + 0.14 + i * 0.09, top - 0.38], [dx + 0.14 + i * 0.09, top - 0.06]], '#2a2440', 1.5);
  }

  private terrace(b: Brush, x: number, w: number, rng: Rng) {
    const base = HORIZON - 0.05;
    const h = 3.6 + rng() * 1.2;
    const col = rng() < 0.5 ? '#c9583c' : '#b8503f';
    brickWall(b, x, base, w, h, { base: col, rng });
    b.rect(x, base, w, h, { stroke: INK, lineWidth: 3 });
    for (let c = 0; c < 2; c++) for (let f = 0; f < 2; f++) sashWindow(b, x + 0.55 + c * 1.5, base + 0.5 + f * 1.6, 0.5, 0.85, { arch: BLUE_BRICK, rows: 3, glow: rng() < 0.25 });
    b.poly([[x - 0.1, base + h], [x + w / 2, base + h + 1.2], [x + w + 0.1, base + h]], { fill: SLATE, stroke: INK, lineWidth: 3 });
    b.rect(x + w * 0.7, base + h + 0.3, 0.4, 0.9, { fill: shade(col, -0.1), stroke: INK, lineWidth: 2 });
  }

  private mid(b: Brush, rng: Rng) {
    b.rect(b.left, b.bottom, b.widthM, HORIZON + 0.3 - b.bottom, { fill: '#cbbfd6' });
    // Extra Victorian terraces to fill the edges of the layer
    for (let x = -9.6; x > b.left - 3; x -= 3.1) this.terrace(b, x - 3.1, 3.1, rng);
    for (let x = 9.7; x < b.right; x += 3.1) this.terrace(b, x, 3.1, rng);
    // Left: brick cottage with chimney
    const lx = -9.6;
    const lw = 5.3;
    const base = HORIZON - 0.05;
    brickWall(b, lx, base, lw, 3.3, { base: '#d0643f', rng });
    b.rect(lx, base, lw, 3.3, { stroke: INK, lineWidth: 3 });
    for (let c = 0; c < 4; c++) for (let f = 0; f < 2; f++) sashWindow(b, lx + 0.6 + c * 1.2, base + 0.4 + f * 1.45, 0.48, 0.9, { rows: 3, glow: (c + f) % 3 === 0 });
    b.poly([[lx - 0.2, base + 3.3], [lx + lw / 2, base + 4.9], [lx + lw + 0.2, base + 3.3]], { fill: '#8a5a52', stroke: INK, lineWidth: 3 });
    for (let i = 1; i < 6; i++) b.line([[lx + i * 0.2, base + 3.3 + i * 0.27], [lx + lw - i * 0.2, base + 3.3 + i * 0.27]], '#74463f', 1.5);
    b.rect(lx + 3.6, base + 3.9, 0.55, 1.3, { fill: '#c45a39', stroke: INK, lineWidth: 2.5 });
    for (let i = 0; i < 3; i++) b.rect(lx + 3.64 + i * 0.17, base + 5.2, 0.12, 0.22, { fill: '#e08a5c', stroke: INK, lineWidth: 1.5 });
    // Brook running under the mill + brick wall + railings
    b.rect(-4.3, base, 2.4, 0.42, { fill: b.linear(0, base + 0.42, 0, base, [[0, '#7fd0e8'], [1, '#4f97c9']]) });
    for (let i = 0; i < 8; i++) b.line([[-4.2 + rng() * 2.2, base + 0.1 + rng() * 0.3], [-4.0 + rng() * 2.2, base + 0.1 + rng() * 0.3]], 'rgba(255,255,255,0.8)', 2);
    brickWall(b, -4.4, base - 0.05, 2.6, 0.38, { base: '#a85a48', rng, brickW: 0.18, brickH: 0.06 });
    b.rect(-4.4, base + 0.33, 2.6, 0.07, { fill: '#cfc3b8', stroke: INK, lineWidth: 1.5 });
    // Trellis and plants
    for (let i = 0; i < 6; i++) b.circle(-4.2 + i * 0.4, base + 0.75 + rng() * 0.2, 0.25, { fill: i % 2 ? '#4fae6d' : '#3c9a5d', stroke: INK, lineWidth: 1.5 });
    // Alley + footbridge between buildings
    b.rect(2.5, base, 0.8, 5.0, { fill: '#5b4f7d' });
    b.rect(2.5, base + 2.4, 0.8, 0.18, { fill: '#2f2a48' });
    b.rect(2.5, base + 3.6, 0.8, 0.12, { fill: '#2f2a48' });
    neonSign(b, 2.9, base + 3.0, 'BOTS', 0.16, '#22d3ee');
    // Right: tall mill warehouse
    this.bandedWall(b, 3.3, base, 6.4, 6.3, 4, rng, '#d4673e');
    for (let f = 0; f < 4; f++) for (let c = 0; c < 5; c++) sashWindow(b, 3.65 + c * 1.2, base + 0.35 + f * 1.575, 0.55, 0.75, { arch: BLUE_BRICK, cols: 3, rows: 3, glow: rng() < 0.2 });
    b.rect(3.35, base + 6.3, 6.3, 0.25, { fill: '#5d5a86', stroke: INK, lineWidth: 2.5 });
    b.line([[3.45, base], [3.45, base + 6.3]], '#b8b5c9', 4);
    // Fairy lights across the alley and along the mill
    const bulbs = ['#ffd84a', '#ff7eb6', '#7cf5ff', '#b6ff6b'];
    const pts: [number, number][] = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      pts.push([-4.3 + t * 7.6, base + 2.25 - Math.sin(t * Math.PI * 3) * 0.25]);
    }
    b.line(pts, INK, 1.5);
    pts.forEach(([px, py], i) => {
      if (i % 2) return;
      b.circle(px, py - 0.06, 0.09, { fill: b.radial(px, py - 0.06, 0.12, [[0, 'rgba(255,240,180,0.9)'], [1, 'rgba(255,240,180,0)']]) });
      b.circle(px, py - 0.06, 0.035, { fill: bulbs[(i / 2) % bulbs.length], stroke: INK, lineWidth: 1 });
    });
    this.mill(b, rng);
    tree(b, -5.0, base - 0.05, 0.55, { dark: '#3a8a68', mid: '#4fae7d', light: '#9be3a8' }, rng);
    streetLamp(b, -2.4, base - 0.08, 2.0);
    streetLamp(b, 9.0, base - 0.08, 2.0);
    for (let i = 0; i < 14; i++) sparkle(b, b.left + rng() * b.widthM, 3 + rng() * 4, 0.04 + rng() * 0.05, '#fff3c4', 0.8);
  }

  private ground(b: Brush, rng: Rng) {
    // Pavement strip then the road
    b.rect(b.left, HORIZON - 0.4, b.widthM, 0.45, { fill: '#d8cde4' });
    for (let x = b.left; x < b.right; x += 0.6) b.line([[x, HORIZON - 0.4], [x + 0.05, HORIZON]], 'rgba(59,42,94,0.18)', 1.5);
    b.rect(b.left, HORIZON - 0.47, b.widthM, 0.08, { fill: '#f1ecf7', stroke: INK, lineWidth: 2 });
    b.rect(b.left, b.bottom, b.widthM, HORIZON - 0.47 - b.bottom, { fill: b.linear(0, HORIZON - 0.47, 0, b.bottom, [[0, '#8f86b0'], [1, '#77709c']]) });
    // Speckled tarmac
    for (let i = 0; i < 700; i++) b.circle(b.left + rng() * b.widthM, b.bottom + rng() * (HORIZON - 0.5 - b.bottom), 0.008 + rng() * 0.01, { fill: rng() < 0.5 ? '#a49cc4' : '#6c6590' });
    // Warm sunset light pooling on the road
    b.rect(b.left, b.bottom, b.widthM, HORIZON - 0.47 - b.bottom, { fill: b.linear(b.left, 0, b.right, 0, [[0, 'rgba(255,190,150,0)'], [0.75, 'rgba(255,200,160,0.25)'], [1, 'rgba(255,200,160,0.05)']]) });
    // "SLOW" painted on the road (as on Mill Street!) – fighters disagree.
    b.text('SLOW', 0.3, -0.45, 0.36, { fill: 'rgba(255,255,255,0.85)', font: '"Fredoka", sans-serif', weight: '700' });
    b.rect(-6.5, -0.25, 2.2, 0.06, { fill: 'rgba(255,255,255,0.8)' });
    b.rect(2.2, -0.25, 2.2, 0.06, { fill: 'rgba(255,255,255,0.8)' });
    // Drain covers
    for (const dx of [-8, 6.5]) {
      b.rect(dx, -0.2, 0.5, 0.18, { fill: '#5b5478', stroke: INK, lineWidth: 2 });
      for (let i = 1; i < 5; i++) b.line([[dx + i * 0.1, -0.2], [dx + i * 0.1, -0.02]], '#3f3a5a', 1.5);
    }
  }
}
