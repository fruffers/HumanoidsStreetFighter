import type { Brush, Pt } from './Brush';

/** Shared cel-shaded palette: soft outlines in deep purple rather than black. */
export const INK = '#3b2a5e';
export const INK_SOFT = 'rgba(59,42,94,0.55)';

export type Rng = () => number;

export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const t = amount < 0 ? 0 : 255;
  const p = Math.abs(amount);
  r = Math.round((t - r) * p + r);
  g = Math.round((t - g) * p + g);
  b = Math.round((t - b) * p + b);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

export function brickWall(
  b: Brush, x: number, y: number, w: number, h: number,
  o: { base: string; mortar?: string; brickW?: number; brickH?: number; rng: Rng; variance?: number },
): void {
  const bw = o.brickW ?? 0.22;
  const bh = o.brickH ?? 0.075;
  b.rect(x, y, w, h, { fill: o.base });
  b.clipRect(x, y, w, h);
  const ctx = b.ctx;
  const light = shade(o.base, 0.12);
  const dark = shade(o.base, -0.12);
  let row = 0;
  for (let yy = y; yy < y + h; yy += bh, row++) {
    const offset = row % 2 === 0 ? 0 : bw / 2;
    for (let xx = x - offset; xx < x + w; xx += bw) {
      const r = o.rng();
      if (r < (o.variance ?? 0.22)) {
        ctx.fillStyle = r < (o.variance ?? 0.22) / 2 ? light : dark;
        ctx.fillRect(b.px(xx) + 1, b.py(yy + bh) + 1, b.len(bw) - 2, b.len(bh) - 2);
      }
    }
  }
  ctx.strokeStyle = o.mortar ?? 'rgba(255,240,230,0.35)';
  ctx.lineWidth = Math.max(1, b.len(0.012));
  ctx.beginPath();
  row = 0;
  for (let yy = y; yy < y + h; yy += bh, row++) {
    ctx.moveTo(b.px(x), b.py(yy));
    ctx.lineTo(b.px(x + w), b.py(yy));
    const offset = row % 2 === 0 ? 0 : bw / 2;
    for (let xx = x - offset; xx < x + w; xx += bw) {
      ctx.moveTo(b.px(xx), b.py(yy));
      ctx.lineTo(b.px(xx), b.py(yy + bh));
    }
  }
  ctx.stroke();
  b.restore();
}

export interface WindowOptions {
  frame?: string;
  glassTop?: string;
  glassBottom?: string;
  cols?: number;
  rows?: number;
  sill?: boolean;
  arch?: string;
  glow?: boolean;
  outline?: string;
}

/** Georgian sash window with panes, sill and optional brick arch above. */
export function sashWindow(b: Brush, x: number, y: number, w: number, h: number, o: WindowOptions = {}): void {
  const frame = o.frame ?? '#fbf7f0';
  const fw = Math.min(w, h) * 0.09;
  if (o.arch) {
    b.path((p) => p.move(x - fw * 1.6, y + h).quad(x + w / 2, y + h + w * 0.42, x + w + fw * 1.6, y + h).line(x + w + fw, y + h + fw * 0.4).quad(x + w / 2, y + h + w * 0.28, x - fw, y + h + fw * 0.4).close(), { fill: o.arch, stroke: INK, lineWidth: 2 });
  }
  b.rect(x - fw * 0.4, y - fw * 0.4, w + fw * 0.8, h + fw * 0.8, { fill: frame, stroke: o.outline ?? INK, lineWidth: 2.5 });
  const glass = o.glow
    ? b.linear(x, y + h, x, y, [[0, '#ffe9a8'], [1, '#ffc46b']])
    : b.linear(x, y + h, x + w, y, [[0, o.glassTop ?? '#9fd4ff'], [0.55, o.glassBottom ?? '#5d8fd6'], [1, '#7fb4ef']]);
  b.rect(x + fw * 0.5, y + fw * 0.5, w - fw, h - fw, { fill: glass });
  // Reflection streak
  b.poly([[x + w * 0.2, y + h * 0.92], [x + w * 0.38, y + h * 0.92], [x + w * 0.1, y + h * 0.2], [x - 0.0 + w * 0.06, y + h * 0.35]], { fill: 'rgba(255,255,255,0.35)' });
  const cols = o.cols ?? 2;
  const rows = o.rows ?? 3;
  for (let i = 1; i < cols; i++) b.line([[x + (w * i) / cols, y], [x + (w * i) / cols, y + h]], frame, Math.max(1.5, b.len(fw * 0.5)));
  for (let j = 1; j < rows; j++) b.line([[x, y + (h * j) / rows], [x + w, y + (h * j) / rows]], frame, Math.max(1.5, b.len(fw * 0.5)));
  // Meeting rail of the sash
  b.line([[x, y + h / 2], [x + w, y + h / 2]], frame, Math.max(2, b.len(fw)));
  if (o.sill !== false) b.rect(x - fw * 1.2, y - fw * 1.4, w + fw * 2.4, fw * 1.1, { fill: '#f1ebe1', stroke: INK, lineWidth: 2 });
}

export function cloud(b: Brush, x: number, y: number, s: number, fill = '#ffffff', shadeCol = '#dfe9ff'): void {
  const puffs: [number, number, number][] = [[-1.1, 0, 0.62], [-0.45, 0.35, 0.8], [0.35, 0.42, 0.9], [1.05, 0.08, 0.66], [0, -0.05, 0.75]];
  b.rect(x - 1.1 * s, y - 0.55 * s, 2.2 * s, 0.5 * s, { fill: shadeCol });
  for (const [dx, dy, r] of puffs) b.circle(x + dx * s, y + dy * s, r * s, { fill: shadeCol });
  for (const [dx, dy, r] of puffs) b.circle(x + dx * s, y + dy * s + 0.08 * s, r * s * 0.92, { fill });
}

export function tree(b: Brush, x: number, y: number, r: number, palette: { dark: string; mid: string; light: string; trunk?: string }, rng: Rng): void {
  b.poly([[x - r * 0.12, y], [x + r * 0.12, y], [x + r * 0.08, y + r * 1.1], [x - r * 0.08, y + r * 1.1]], { fill: palette.trunk ?? '#7a4e3a', stroke: INK, lineWidth: 2 });
  const blobs: [number, number, number][] = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rng() * 0.6;
    blobs.push([x + Math.cos(a) * r * 0.55, y + r * 1.55 + Math.sin(a) * r * 0.5, r * (0.45 + rng() * 0.2)]);
  }
  blobs.push([x, y + r * 1.6, r * 0.7]);
  for (const [bx, by, br] of blobs) b.circle(bx, by, br, { fill: palette.dark, stroke: INK, lineWidth: 2.5 });
  for (const [bx, by, br] of blobs) b.circle(bx - br * 0.08, by + br * 0.1, br * 0.86, { fill: palette.mid });
  for (const [bx, by, br] of blobs) if (by > y + r * 1.5) b.circle(bx - br * 0.25, by + br * 0.3, br * 0.42, { fill: palette.light });
}

export function bunting(b: Brush, x0: number, y0: number, x1: number, y1: number, sag: number, colors: string[], flagSize = 0.18): void {
  const n = Math.max(4, Math.round(Math.abs(x1 - x0) / (flagSize * 1.5)));
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - sag * 4 * t * (1 - t)]);
  }
  b.line(pts, INK, 2);
  for (let i = 0; i < n; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const mx = (ax + bx) / 2;
    b.poly([[ax + (bx - ax) * 0.12, ay + (by - ay) * 0.12], [bx - (bx - ax) * 0.12, by - (by - ay) * 0.12], [mx, (ay + by) / 2 - flagSize]], { fill: colors[i % colors.length], stroke: INK, lineWidth: 1.5 });
  }
}

export function ironRailing(b: Brush, x0: number, x1: number, y: number, h: number, spacing = 0.12, color = '#2a2440'): void {
  b.rect(x0, y + h - 0.035, x1 - x0, 0.05, { fill: color });
  b.rect(x0, y + h * 0.18, x1 - x0, 0.03, { fill: color });
  for (let x = x0; x <= x1; x += spacing) {
    b.rect(x - 0.01, y, 0.022, h, { fill: color });
    b.poly([[x - 0.03, y + h], [x + 0.03, y + h], [x, y + h + 0.07]], { fill: color });
  }
  b.line([[x0, y + h - 0.01], [x1, y + h - 0.01]], 'rgba(255,255,255,0.25)', 1.5);
}

export function sparkle(b: Brush, x: number, y: number, r: number, color: string, alpha = 1): void {
  const k = r * 0.22;
  b.poly([[x, y + r], [x + k, y + k], [x + r, y], [x + k, y - k], [x, y - r], [x - k, y - k], [x - r, y], [x - k, y + k]], { fill: color, alpha });
}

export function star5(b: Brush, x: number, y: number, r: number, style: { fill: string; stroke?: string }): void {
  const pts: Pt[] = [];
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
  }
  b.poly(pts, { fill: style.fill, stroke: style.stroke, lineWidth: 2 });
}

export function streetLamp(b: Brush, x: number, y: number, h: number, glow = '#ffe28a'): void {
  b.circle(x, y + h + 0.12, 0.45, { fill: b.radial(x, y + h + 0.12, 0.45, [[0, 'rgba(255,230,150,0.55)'], [1, 'rgba(255,230,150,0)']]) });
  b.rect(x - 0.04, y, 0.08, h, { fill: '#2c2745', stroke: INK, lineWidth: 1.5 });
  b.rect(x - 0.09, y, 0.18, 0.12, { fill: '#2c2745' });
  b.poly([[x - 0.13, y + h], [x + 0.13, y + h], [x + 0.09, y + h + 0.26], [x - 0.09, y + h + 0.26]], { fill: glow, stroke: '#2c2745', lineWidth: 3 });
  b.poly([[x - 0.16, y + h + 0.26], [x + 0.16, y + h + 0.26], [x, y + h + 0.38]], { fill: '#2c2745' });
}

/** A cute little quadruped robot dog spectator (a nod to Autodiscovery's legged robots). */
export function robotDog(b: Brush, x: number, y: number, s: number, color: string, facing: 1 | -1, rng: Rng): void {
  const f = facing;
  const legLift = rng() * 0.05;
  for (const lx of [-0.22, -0.12, 0.14, 0.24]) {
    b.poly([[x + lx * s * f - 0.03 * s, y + 0.2 * s], [x + lx * s * f + 0.03 * s, y + 0.2 * s], [x + lx * s * f + 0.02 * s, y + legLift * s], [x + lx * s * f - 0.02 * s, y]], { fill: '#2f2f45', stroke: INK, lineWidth: 1.5 });
  }
  b.roundRect(x - 0.3 * s, y + 0.17 * s, 0.6 * s, 0.17 * s, 0.07 * s, { fill: color, stroke: INK, lineWidth: 2 });
  b.roundRect(x + f * 0.22 * s - 0.09 * s, y + 0.24 * s, 0.18 * s, 0.14 * s, 0.05 * s, { fill: shade(color, -0.1), stroke: INK, lineWidth: 2 });
  b.circle(x + f * 0.3 * s, y + 0.31 * s, 0.025 * s, { fill: '#37e6ff' });
  b.roundRect(x - 0.08 * s, y + 0.33 * s, 0.12 * s, 0.05 * s, 0.02 * s, { fill: '#2f2f45' });
}

/** Simple chibi spectator: round head, hoodie body, waving arm. */
export function spectator(b: Brush, x: number, y: number, s: number, hoodie: string, skin: string, hair: string, rng: Rng): void {
  const wave = rng() > 0.5;
  b.roundRect(x - 0.17 * s, y, 0.34 * s, 0.42 * s, 0.12 * s, { fill: hoodie, stroke: INK, lineWidth: 2 });
  if (wave) b.line([[x + 0.12 * s, y + 0.35 * s], [x + 0.28 * s, y + 0.62 * s]], hoodie, b.len(0.07 * s));
  b.circle(x, y + 0.58 * s, 0.17 * s, { fill: skin, stroke: INK, lineWidth: 2 });
  b.path((p) => p.arc(x, y + 0.6 * s, 0.18 * s, 0.1, Math.PI - 0.1, false).close(), { fill: hair });
  b.circle(x - 0.06 * s, y + 0.55 * s, 0.018 * s, { fill: INK });
  b.circle(x + 0.06 * s, y + 0.55 * s, 0.018 * s, { fill: INK });
  b.circle(x - 0.1 * s, y + 0.5 * s, 0.03 * s, { fill: 'rgba(255,120,150,0.5)' });
  b.circle(x + 0.1 * s, y + 0.5 * s, 0.03 * s, { fill: 'rgba(255,120,150,0.5)' });
}

export function neonSign(b: Brush, x: number, y: number, text: string, size: number, color: string): void {
  const w = text.length * size * 0.62 + size * 0.6;
  b.roundRect(x - w / 2, y - size * 0.35, w, size * 1.35, size * 0.25, { fill: '#2a1d4f', stroke: INK, lineWidth: 2.5 });
  b.ctx.save();
  b.ctx.shadowColor = color;
  b.ctx.shadowBlur = b.len(size * 0.6);
  b.text(text, x, y, size, { fill: '#ffffff', stroke: color, strokePx: Math.max(2, b.len(size * 0.12)), font: '"Bangers", "Impact", sans-serif', weight: '400' });
  b.ctx.restore();
}

// --- Screen-space sky helpers (pixel coordinates) -----------------------------

export function skyGradient(ctx: CanvasRenderingContext2D, w: number, h: number, stops: [number, string][]): void {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  for (const [o, c] of stops) g.addColorStop(o, c);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

export function sunGlow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, core: string, glow: string, rays = 0): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 4);
  g.addColorStop(0, glow);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
  if (rays) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < rays; i++) {
      ctx.rotate((Math.PI * 2) / rays);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(r * 9, -r * 0.5);
      ctx.lineTo(r * 9, r * 0.5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = core;
  ctx.fill();
}

export function starField(ctx: CanvasRenderingContext2D, w: number, h: number, count: number, rng: Rng, maxY = 1): void {
  for (let i = 0; i < count; i++) {
    const x = rng() * w;
    const y = rng() * h * maxY;
    const r = rng() < 0.92 ? 0.6 + rng() * 1.1 : 1.8 + rng() * 1.4;
    ctx.globalAlpha = 0.5 + rng() * 0.5;
    ctx.fillStyle = rng() < 0.2 ? '#ffd6f5' : rng() < 0.3 ? '#bdf6ff' : '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (r > 2) {
      ctx.fillRect(x - r * 3, y - 0.5, r * 6, 1);
      ctx.fillRect(x - 0.5, y - r * 3, 1, r * 6);
    }
  }
  ctx.globalAlpha = 1;
}
