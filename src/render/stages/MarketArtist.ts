import type { Brush } from './Brush';
import {
  INK, brickWall, bunting, cloud, robotDog, sashWindow, shade, skyGradient, sparkle, spectator,
  streetLamp, sunGlow, tree, neonSign, type Rng,
} from './paintKit';
import { HORIZON, type StageArtist, type WorldLayerId } from './StageArtist';

const BUNTING = ['#ff7eb6', '#ffd84a', '#5ef2b8', '#7cc8ff', '#c4a6ff', '#ff9f43'];

interface ShopFront { name: string; color: string; awning?: string[]; neon?: string }

interface Building {
  x: number;
  w: number;
  floors: number;
  wall: 'brick' | 'render';
  color: string;
  roof: 'parapet' | 'gable' | 'hipped';
  shop?: ShopFront;
}

const BUILDINGS: Building[] = [
  { x: -9.6, w: 2.3, floors: 3, wall: 'render', color: '#f6e7c8', roof: 'gable', shop: { name: 'BOOKS', color: '#4a7bd1', awning: ['#4a7bd1', '#ffffff'] } },
  { x: -7.3, w: 2.6, floors: 3, wall: 'brick', color: '#c75a43', roof: 'parapet', shop: { name: 'BOLT & NUT CAFE', color: '#2f9e7a', awning: ['#2f9e7a', '#fff6e0'] } },
  { x: -4.7, w: 2.2, floors: 2, wall: 'render', color: '#b9d7f2', roof: 'hipped', shop: { name: "ALFRED'S BAKERY", color: '#e0688a', awning: ['#ff9fc4', '#ffffff'] } },
  { x: -2.5, w: 1.9, floors: 3, wall: 'brick', color: '#b94c3b', roof: 'gable' },
  { x: -0.6, w: 2.6, floors: 3, wall: 'brick', color: '#c2603f', roof: 'parapet', shop: { name: 'AUTODISCOVERY', color: '#2a1d4f', neon: '#ff4fa3' } },
  { x: 2.0, w: 2.3, floors: 2, wall: 'render', color: '#fbd3c1', roof: 'gable', shop: { name: 'FLOWERS', color: '#7a5bd1', awning: ['#c4a6ff', '#ffffff'] } },
  { x: 4.3, w: 2.7, floors: 3, wall: 'brick', color: '#c75a43', roof: 'parapet', shop: { name: 'PHARMACY', color: '#2fa36b', awning: ['#2fa36b', '#ffffff'] } },
  { x: 7.0, w: 2.6, floors: 3, wall: 'render', color: '#fff4dc', roof: 'hipped', shop: { name: 'WANTAGE ARMS', color: '#8a3b5c' } },
];

/** Wantage Market Place: Georgian brick terraces, King Alfred's statue and market stalls. */
export class MarketArtist implements StageArtist {
  readonly id = 'market';
  readonly fighterTint: [number, number, number] = [1, 1, 1];
  readonly ambient = '#fff3c4';

  paintSky(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    skyGradient(ctx, w, h, [[0, '#3fa4ff'], [0.45, '#86cbff'], [0.8, '#d6efff'], [1, '#fff0f6']]);
    sunGlow(ctx, w * 0.2, h * 0.16, h * 0.06, '#fffbe6', 'rgba(255,246,200,0.9)', 14);
    // A faint aeroplane contrail, like the reference photo.
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = h * 0.004;
    ctx.beginPath();
    ctx.moveTo(w * 0.08, h * 0.42);
    ctx.lineTo(w * 0.17, h * 0.47);
    ctx.stroke();
  }

  paintLayer(id: WorldLayerId, b: Brush, rng: Rng): void {
    switch (id) {
      case 'clouds': return this.clouds(b, rng);
      case 'far': return this.far(b, rng);
      case 'mid': return this.mid(b, rng);
      case 'ground': return this.ground(b, rng);
    }
  }

  private clouds(b: Brush, rng: Rng) {
    for (let i = 0; i < 9; i++) {
      cloud(b, b.left + (i + rng() * 0.6) * (b.widthM / 9), 4.6 + rng() * 3.4, 0.45 + rng() * 0.45, '#ffffff', '#dceeff');
    }
  }

  private far(b: Brush, rng: Rng) {
    const haze = '#c3cdf5';
    const hazeDark = '#a7b3e6';
    // Distant rooftops
    let x = b.left;
    while (x < b.right) {
      const w = 1.2 + rng() * 1.4;
      const h = 3.6 + rng() * 1.4;
      b.poly([[x, 0.2], [x, h], [x + w / 2, h + 0.7], [x + w, h], [x + w, 0.2]], { fill: rng() < 0.5 ? haze : hazeDark });
      if (rng() < 0.6) b.rect(x + w * 0.7, h, 0.18, 0.6, { fill: hazeDark });
      for (let wy = 1.2; wy < h - 0.4; wy += 0.8) for (let wx = x + 0.25; wx < x + w - 0.3; wx += 0.45) b.rect(wx, wy, 0.18, 0.3, { fill: '#dfe6ff' });
      x += w;
    }
    // St Peter & St Paul church tower
    const tx = -2.6;
    b.rect(tx, 0.2, 1.3, 6.4, { fill: '#b2bce9' });
    for (let i = 0; i < 5; i++) b.rect(tx - 0.05 + i * 0.3, 6.6, 0.2, 0.3, { fill: '#b2bce9' });
    b.poly([[tx + 0.45, 5.0], [tx + 0.85, 5.0], [tx + 0.85, 5.6], [tx + 0.65, 5.85], [tx + 0.45, 5.6]], { fill: '#dfe6ff' });
    b.circle(tx + 0.65, 4.3, 0.24, { fill: '#e8edff', stroke: hazeDark, lineWidth: 2 });
    // Soft trees
    for (let i = 0; i < 6; i++) {
      const cx = b.left + 1 + rng() * (b.widthM - 2);
      b.circle(cx, 3.2 + rng() * 0.6, 0.8 + rng() * 0.5, { fill: '#a9dcc8' });
    }
  }

  private building(b: Brush, bd: Building, rng: Rng) {
    const base = HORIZON - 0.05;
    const floorH = 1.0;
    const groundH = 1.05;
    const h = groundH + bd.floors * floorH;
    if (bd.wall === 'brick') brickWall(b, bd.x, base, bd.w, h, { base: bd.color, rng, brickW: 0.2, brickH: 0.07 });
    else b.rect(bd.x, base, bd.w, h, { fill: bd.color });
    b.rect(bd.x, base, bd.w, h, { stroke: INK, lineWidth: 3 });
    // Quoins / white trim
    b.rect(bd.x, base + groundH - 0.06, bd.w, 0.08, { fill: '#fbf7f0', stroke: INK, lineWidth: 1.5 });
    // Upper floor windows
    const cols = Math.max(2, Math.round(bd.w / 0.75));
    const ww = 0.36;
    for (let f = 0; f < bd.floors; f++) {
      for (let c = 0; c < cols; c++) {
        const wx = bd.x + (bd.w / cols) * (c + 0.5) - ww / 2;
        const wy = base + groundH + f * floorH + 0.2;
        sashWindow(b, wx, wy, ww, f === bd.floors - 1 ? 0.48 : 0.6, {
          arch: bd.wall === 'brick' ? shade(bd.color, -0.15) : undefined,
          glow: rng() < 0.12, rows: 3, cols: 2,
        });
      }
    }
    // Roof
    const top = base + h;
    if (bd.roof === 'parapet') {
      b.rect(bd.x - 0.06, top, bd.w + 0.12, 0.14, { fill: '#f4efe6', stroke: INK, lineWidth: 2 });
      b.rect(bd.x + 0.1, top + 0.14, bd.w - 0.2, 0.18, { fill: shade(bd.color, -0.05), stroke: INK, lineWidth: 2 });
      b.rect(bd.x + bd.w * 0.7, top + 0.3, 0.28, 0.55, { fill: shade(bd.color, -0.1), stroke: INK, lineWidth: 2 });
      b.rect(bd.x + bd.w * 0.7 + 0.04, top + 0.85, 0.08, 0.12, { fill: '#e08a5c', stroke: INK, lineWidth: 1.5 });
      b.rect(bd.x + bd.w * 0.7 + 0.16, top + 0.85, 0.08, 0.12, { fill: '#e08a5c', stroke: INK, lineWidth: 1.5 });
    } else if (bd.roof === 'gable') {
      b.poly([[bd.x - 0.1, top], [bd.x + bd.w / 2, top + 0.95], [bd.x + bd.w + 0.1, top]], { fill: '#8c86b8', stroke: INK, lineWidth: 3 });
      b.poly([[bd.x + bd.w / 2, top + 0.95], [bd.x + bd.w + 0.1, top], [bd.x + bd.w * 0.75, top]], { fill: '#7a74a6' });
      sashWindow(b, bd.x + bd.w / 2 - 0.15, top + 0.15, 0.3, 0.36, { rows: 2, sill: false });
      b.rect(bd.x + 0.25, top + 0.3, 0.26, 0.75, { fill: shade(bd.color, -0.25), stroke: INK, lineWidth: 2 });
    } else {
      b.poly([[bd.x - 0.1, top], [bd.x + 0.4, top + 0.7], [bd.x + bd.w - 0.4, top + 0.7], [bd.x + bd.w + 0.1, top]], { fill: '#9b8fc2', stroke: INK, lineWidth: 3 });
      b.rect(bd.x + bd.w * 0.3, top + 0.55, 0.24, 0.5, { fill: '#d9785b', stroke: INK, lineWidth: 2 });
    }
    // Shop front
    if (bd.shop) {
      const s = bd.shop;
      b.rect(bd.x + 0.12, base, bd.w - 0.24, groundH - 0.1, { fill: s.color, stroke: INK, lineWidth: 2.5 });
      b.rect(bd.x + 0.22, base + 0.08, bd.w * 0.55, groundH * 0.55, { fill: b.linear(0, base + 0.7, 0, base, [[0, '#bfe6ff'], [1, '#7fb0ea']]), stroke: '#fbf7f0', lineWidth: 3 });
      // Goods in the window: little coloured blobs
      for (let i = 0; i < 5; i++) b.circle(bd.x + 0.32 + i * bd.w * 0.1, base + 0.18, 0.05, { fill: BUNTING[(i * 3 + bd.floors) % BUNTING.length] });
      b.rect(bd.x + bd.w * 0.68, base, bd.w * 0.22, groundH * 0.72, { fill: shade(s.color, -0.25), stroke: INK, lineWidth: 2 });
      b.circle(bd.x + bd.w * 0.72, base + groundH * 0.36, 0.025, { fill: '#ffd84a' });
      if (s.neon) {
        neonSign(b, bd.x + bd.w / 2, base + groundH - 0.32, s.name, 0.17, s.neon);
      } else {
        b.rect(bd.x + 0.12, base + groundH - 0.32, bd.w - 0.24, 0.24, { fill: '#2b2350', stroke: INK, lineWidth: 2 });
        b.text(s.name, bd.x + bd.w / 2, base + groundH - 0.26, 0.15, { fill: '#fff6e0', font: '"Fredoka", sans-serif', weight: '700' });
      }
      if (s.awning) this.awning(b, bd.x + 0.08, base + groundH * 0.7, bd.w - 0.16, 0.3, s.awning);
    } else {
      sashWindow(b, bd.x + bd.w / 2 - 0.2, base + 0.25, 0.4, 0.6, { rows: 3 });
    }
  }

  private awning(b: Brush, x: number, y: number, w: number, depth: number, colors: string[]) {
    const stripes = Math.max(4, Math.round(w / 0.16));
    const sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      b.poly([[x + i * sw, y], [x + (i + 1) * sw, y], [x + (i + 1) * sw + 0.02, y - depth], [x + i * sw + 0.02, y - depth]], { fill: colors[i % colors.length] });
    }
    b.poly([[x, y], [x + w, y], [x + w + 0.02, y - depth], [x + 0.02, y - depth]], { stroke: INK, lineWidth: 2.5 });
    for (let i = 0; i < stripes; i++) b.circle(x + (i + 0.5) * sw + 0.02, y - depth, sw / 2, { fill: colors[i % colors.length], stroke: INK, lineWidth: 1.5 });
  }

  private marketStall(b: Brush, x: number, w: number, rng: Rng) {
    const base = HORIZON - 0.1;
    // Poles
    for (const px of [x, x + w]) b.rect(px - 0.03, base, 0.06, 1.55, { fill: '#e6e6f0', stroke: INK, lineWidth: 1.5 });
    // Table with green cloth
    b.rect(x - 0.05, base + 0.45, w + 0.1, 0.12, { fill: '#2f9e5a', stroke: INK, lineWidth: 2 });
    b.poly([[x - 0.05, base + 0.45], [x + w + 0.05, base + 0.45], [x + w, base + 0.05], [x, base + 0.05]], { fill: '#37b267', stroke: INK, lineWidth: 2 });
    // Flower buckets
    const flowers = ['#ff5d8f', '#ffd84a', '#ff9f43', '#c084fc', '#ffffff', '#ff7eb6', '#fb7185'];
    for (let i = 0; i < Math.floor(w / 0.28); i++) {
      const bx = x + 0.15 + i * 0.28;
      b.poly([[bx - 0.1, base + 0.57], [bx + 0.1, base + 0.57], [bx + 0.08, base + 0.8], [bx - 0.08, base + 0.8]], { fill: '#4b5bd6', stroke: INK, lineWidth: 1.5 });
      for (let k = 0; k < 6; k++) {
        const fx = bx + (rng() - 0.5) * 0.2;
        const fy = base + 0.85 + rng() * 0.2;
        b.line([[bx, base + 0.8], [fx, fy]], '#2f9e5a', 2);
        b.circle(fx, fy, 0.045 + rng() * 0.02, { fill: flowers[Math.floor(rng() * flowers.length)], stroke: INK, lineWidth: 1 });
      }
    }
    // Buckets on the ground
    for (let i = 0; i < 3; i++) {
      const bx = x + 0.25 + i * (w / 3);
      b.poly([[bx - 0.12, base], [bx + 0.12, base], [bx + 0.1, base + 0.3], [bx - 0.1, base + 0.3]], { fill: '#2f6fd6', stroke: INK, lineWidth: 1.5 });
      for (let k = 0; k < 7; k++) b.circle(bx + (rng() - 0.5) * 0.22, base + 0.34 + rng() * 0.15, 0.05, { fill: flowers[Math.floor(rng() * flowers.length)], stroke: INK, lineWidth: 1 });
    }
    // Green & white striped canopy (like the real market)
    const cw = w + 0.4;
    const stripes = 9;
    const top = base + 1.95;
    for (let i = 0; i < stripes; i++) {
      const x0 = x - 0.2 + (i * cw) / stripes;
      const x1 = x - 0.2 + ((i + 1) * cw) / stripes;
      b.poly([[x0 + 0.08, top], [x1 + 0.08, top], [x1, top - 0.4], [x0, top - 0.4]], { fill: i % 2 === 0 ? '#3fae5c' : '#f4fbef' });
    }
    b.poly([[x - 0.12, top], [x + cw - 0.12, top], [x + cw - 0.2, top - 0.4], [x - 0.2, top - 0.4]], { stroke: INK, lineWidth: 2.5 });
    for (let i = 0; i < stripes; i++) {
      b.circle(x - 0.2 + ((i + 0.5) * cw) / stripes, top - 0.4, cw / stripes / 2, { fill: i % 2 === 0 ? '#3fae5c' : '#f4fbef', stroke: INK, lineWidth: 1.5 });
    }
    // Price tag
    b.roundRect(x + w * 0.6, base + 0.62, 0.28, 0.16, 0.03, { fill: '#fff6a8', stroke: INK, lineWidth: 1.5 });
    b.text('£2', x + w * 0.6 + 0.14, base + 0.66, 0.1, { fill: INK });
  }

  /** The King Alfred statue (1877) on its rocky plinth, in the middle of the square. */
  private statue(b: Brush) {
    const x = 0.75;
    const base = HORIZON - 0.08;
    const marble = '#eef0f8';
    const marbleShade = '#c9cbe6';
    // Granite steps
    b.rect(x - 0.95, base, 1.9, 0.14, { fill: '#b9b3cf', stroke: INK, lineWidth: 2 });
    b.rect(x - 0.8, base + 0.14, 1.6, 0.14, { fill: '#cdc7e0', stroke: INK, lineWidth: 2 });
    // Rocky plinth
    b.blob([[x - 0.65, base + 0.28], [x - 0.72, base + 0.8], [x - 0.55, base + 1.35], [x - 0.15, base + 1.55], [x + 0.3, base + 1.5], [x + 0.62, base + 1.25], [x + 0.7, base + 0.7], [x + 0.62, base + 0.28]], { fill: '#f2f2f7', stroke: INK, lineWidth: 3 });
    b.blob([[x + 0.1, base + 0.3], [x + 0.55, base + 0.45], [x + 0.62, base + 1.1], [x + 0.3, base + 1.35], [x + 0.2, base + 0.8]], { fill: marbleShade, alpha: 0.6 });
    // Bronze plaque
    b.rect(x - 0.3, base + 0.55, 0.5, 0.55, { fill: '#8a5a3c', stroke: INK, lineWidth: 2 });
    for (let i = 0; i < 6; i++) b.line([[x - 0.24, base + 0.65 + i * 0.07], [x + 0.14, base + 0.65 + i * 0.07]], '#d9a66b', 1.5);
    const fy = base + 1.45;
    // Legs & feet
    b.poly([[x - 0.17, fy], [x - 0.05, fy], [x - 0.04, fy + 0.6], [x - 0.18, fy + 0.6]], { fill: marble, stroke: INK, lineWidth: 2.5 });
    b.poly([[x + 0.03, fy], [x + 0.16, fy], [x + 0.15, fy + 0.6], [x + 0.02, fy + 0.6]], { fill: marbleShade, stroke: INK, lineWidth: 2.5 });
    // Cloak (behind) + tunic
    b.poly([[x - 0.32, fy + 0.35], [x - 0.22, fy + 1.45], [x + 0.28, fy + 1.45], [x + 0.36, fy + 0.25], [x + 0.05, fy + 0.4]], { fill: marbleShade, stroke: INK, lineWidth: 2.5 });
    b.poly([[x - 0.24, fy + 0.55], [x - 0.2, fy + 1.4], [x + 0.2, fy + 1.4], [x + 0.24, fy + 0.55]], { fill: marble, stroke: INK, lineWidth: 2.5 });
    b.rect(x - 0.22, fy + 0.85, 0.44, 0.07, { fill: '#d8daee', stroke: INK, lineWidth: 1.5 });
    // Long-handled battle axe, resting on the rock
    b.line([[x - 0.42, fy - 0.1], [x - 0.3, fy + 1.25]], INK, 5);
    b.line([[x - 0.42, fy - 0.1], [x - 0.3, fy + 1.25]], marble, 3);
    b.path((p) => p.move(x - 0.42, fy - 0.12).quad(x - 0.65, fy + 0.05, x - 0.6, fy + 0.25).line(x - 0.4, fy + 0.08).close(), { fill: marble, stroke: INK, lineWidth: 2 });
    // Arm holding the scroll
    b.poly([[x + 0.2, fy + 1.35], [x + 0.34, fy + 1.32], [x + 0.36, fy + 0.95], [x + 0.25, fy + 0.95]], { fill: marble, stroke: INK, lineWidth: 2 });
    b.roundRect(x + 0.22, fy + 0.82, 0.2, 0.16, 0.05, { fill: '#f7f5ff', stroke: INK, lineWidth: 2 });
    // Head, beard, crown
    b.circle(x, fy + 1.62, 0.17, { fill: marble, stroke: INK, lineWidth: 2.5 });
    b.path((p) => p.move(x - 0.15, fy + 1.6).quad(x, fy + 1.25, x + 0.15, fy + 1.6).close(), { fill: marbleShade, stroke: INK, lineWidth: 2 });
    b.poly([[x - 0.15, fy + 1.74], [x - 0.15, fy + 1.86], [x - 0.08, fy + 1.8], [x, fy + 1.9], [x + 0.08, fy + 1.8], [x + 0.15, fy + 1.86], [x + 0.15, fy + 1.74]], { fill: '#f7f5ff', stroke: INK, lineWidth: 2 });
    // A cheeky pigeon on his crown.
    b.ellipse(x + 0.05, fy + 1.96, 0.07, 0.05, { fill: '#9aa3c7', stroke: INK, lineWidth: 1.5 });
    b.circle(x + 0.11, fy + 2.0, 0.035, { fill: '#9aa3c7', stroke: INK, lineWidth: 1.5 });
    b.poly([[x + 0.14, fy + 2.0], [x + 0.18, fy + 1.99], [x + 0.14, fy + 1.98]], { fill: '#ffb020' });
  }

  private mid(b: Brush, rng: Rng) {
    // Pavement strip behind the square
    b.rect(b.left, b.bottom, b.widthM, HORIZON + 0.3 - b.bottom, { fill: '#d9cfe4' });
    // Tile the terrace so it fills the whole (perspective-scaled) layer.
    const span = 19.4;
    for (const off of [-span, 0, span]) {
      for (const bd of BUILDINGS) if (bd.x + off < b.right && bd.x + bd.w + off > b.left) this.building(b, { ...bd, x: bd.x + off, shop: off === 0 || !bd.shop?.neon ? bd.shop : undefined }, rng);
    }
    // Bunting criss-crossing the square
    for (let x = -9.6 - 6.4 * 2; x < b.right; x += 6.4) bunting(b, x, 3.3 + (Math.round(x) % 2 ? 0.25 : 0), x + 6.4, 3.4, 0.55, BUNTING, 0.16);
    // Trees in planters
    tree(b, -3.6, HORIZON - 0.05, 0.5, { dark: '#2f8f5b', mid: '#46b36f', light: '#7fdc8f' }, rng);
    tree(b, 3.4, HORIZON - 0.05, 0.48, { dark: '#2f8f5b', mid: '#46b36f', light: '#7fdc8f' }, rng);
    streetLamp(b, -1.6, HORIZON - 0.08, 1.9);
    streetLamp(b, 2.8, HORIZON - 0.08, 1.9);
    // Market stalls left and right of the statue
    this.marketStall(b, -7.6, 1.7, rng);
    this.marketStall(b, -5.6, 1.5, rng);
    this.marketStall(b, 4.4, 1.6, rng);
    this.marketStall(b, 6.4, 1.8, rng);
    this.statue(b);
    // Crowd of fans (and robot dogs!)
    const hoodies = ['#ff7eb6', '#7cc8ff', '#ffd84a', '#c4a6ff', '#5ef2b8', '#ff9f43'];
    const skins = ['#ffd9c2', '#f1c09b', '#c98d68', '#8d5a3b', '#ffe4d1'];
    const hairs = ['#3b2a5e', '#6b3f2a', '#f2c14e', '#2b2b2b', '#c0582f', '#8e6cff'];
    for (const sx of [-8.8, -6.3, -4.2, -2.4, 2.2, 3.9, 5.7, 8.3]) {
      spectator(b, sx + rng() * 0.3, HORIZON - 0.08, 0.75 + rng() * 0.15,
        hoodies[Math.floor(rng() * hoodies.length)], skins[Math.floor(rng() * skins.length)], hairs[Math.floor(rng() * hairs.length)], rng);
    }
    robotDog(b, -1.0, HORIZON - 0.08, 0.8, '#ffd84a', 1, rng);
    robotDog(b, 6.0, HORIZON - 0.08, 0.75, '#e8ecff', -1, rng);
    for (let i = 0; i < 18; i++) sparkle(b, b.left + rng() * b.widthM, 2 + rng() * 5, 0.05 + rng() * 0.05, '#ffffff', 0.8);
  }

  private ground(b: Brush, rng: Rng) {
    b.rect(b.left, b.bottom, b.widthM, b.heightM, { fill: b.linear(0, HORIZON, 0, b.bottom, [[0, '#cdbfdd'], [0.35, '#d8cce6'], [1, '#bfaed6']]) });
    // Kerb at the back of the square
    b.rect(b.left, HORIZON - 0.04, b.widthM, 0.07, { fill: '#efe8f7', stroke: INK, lineWidth: 2 });
    // Cobbles / paving setts in perspective rows
    let y = HORIZON - 0.05;
    let row = 0;
    while (y > b.bottom) {
      const hRow = 0.06 + (HORIZON - y) * 0.07;
      const wStone = hRow * 2.4;
      const off = row % 2 ? wStone / 2 : 0;
      for (let x = b.left - off; x < b.right; x += wStone) {
        const c = rng();
        b.roundRect(x + 0.01, y - hRow + 0.01, wStone - 0.02, hRow - 0.02, hRow * 0.3, {
          fill: c < 0.33 ? '#cbbcdc' : c < 0.66 ? '#d6c9e4' : '#c4b3d8',
          stroke: 'rgba(59,42,94,0.18)', lineWidth: 1.5,
        });
      }
      y -= hRow;
      row++;
    }
    // Shadow band near the back, sunlight streak, petals
    b.rect(b.left, HORIZON - 0.35, b.widthM, 0.3, { fill: b.linear(0, HORIZON, 0, HORIZON - 0.35, [[0, 'rgba(70,50,120,0.18)'], [1, 'rgba(70,50,120,0)']]) });
    const petals = ['#ff7eb6', '#ffd84a', '#ffffff', '#c084fc'];
    for (let i = 0; i < 60; i++) {
      b.ellipse(b.left + rng() * b.widthM, b.bottom + rng() * (HORIZON - b.bottom - 0.1), 0.03, 0.018, { fill: petals[i % petals.length], alpha: 0.85 }, rng() * 3);
    }
  }
}
