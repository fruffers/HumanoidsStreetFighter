import * as THREE from 'three';

/** Procedurally drawn effect sprites (sparks, puffs, bolts...) shared by all effects. */
export const FX_TEXTURE_NAMES = [
  'spark', 'star', 'puff', 'ring', 'bolt', 'screw', 'gear', 'shield', 'rays', 'shadow',
  'orb', 'heart', 'ball', 'starShot', 'wave', 'speedline',
] as const;
export type FxTextureName = (typeof FX_TEXTURE_NAMES)[number];

const cache = new Map<string, THREE.Texture>();

function canvasTexture(size: number, draw: (c: CanvasRenderingContext2D, s: number) => void): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const INK = '#3b2a5e';

function starPath(c: CanvasRenderingContext2D, cx: number, cy: number, spikes: number, outer: number, inner: number, jitter = 0) {
  c.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
    const r = (i % 2 === 0 ? outer : inner) * (1 + (i % 4 === 0 ? jitter : 0));
    c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  c.closePath();
}

const DRAW: Record<FxTextureName, (c: CanvasRenderingContext2D, s: number) => void> = {
  spark: (c, s) => {
    starPath(c, s / 2, s / 2, 10, s * 0.48, s * 0.2, 0.0);
    c.fillStyle = '#fff6a8';
    c.fill();
    c.lineWidth = s * 0.025;
    c.strokeStyle = INK;
    c.stroke();
    starPath(c, s / 2, s / 2, 10, s * 0.3, s * 0.12);
    c.fillStyle = '#ffffff';
    c.fill();
  },
  star: (c, s) => {
    starPath(c, s / 2, s / 2, 5, s * 0.46, s * 0.2);
    c.fillStyle = '#ffffff';
    c.fill();
    c.lineWidth = s * 0.05;
    c.strokeStyle = INK;
    c.stroke();
  },
  puff: (c, s) => {
    const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.75)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    for (const [x, y, r] of [[0.5, 0.55, 0.32], [0.33, 0.5, 0.22], [0.67, 0.48, 0.24], [0.5, 0.36, 0.22]]) {
      c.beginPath();
      c.arc(x * s, y * s, r * s, 0, Math.PI * 2);
      c.fill();
    }
  },
  ring: (c, s) => {
    c.beginPath();
    c.arc(s / 2, s / 2, s * 0.42, 0, Math.PI * 2);
    c.lineWidth = s * 0.07;
    c.strokeStyle = '#ffffff';
    c.stroke();
  },
  bolt: (c, s) => {
    c.save();
    c.translate(s / 2, s / 2);
    c.fillStyle = '#d9dcf5';
    c.strokeStyle = INK;
    c.lineWidth = s * 0.06;
    c.beginPath();
    for (let i = 0; i < 6; i++) c.lineTo(Math.cos((i / 6) * Math.PI * 2) * s * 0.3, Math.sin((i / 6) * Math.PI * 2) * s * 0.3);
    c.closePath();
    c.fill();
    c.stroke();
    c.beginPath();
    c.arc(0, 0, s * 0.12, 0, Math.PI * 2);
    c.fillStyle = '#8f93b8';
    c.fill();
    c.restore();
  },
  screw: (c, s) => {
    c.fillStyle = '#ffd84a';
    c.strokeStyle = INK;
    c.lineWidth = s * 0.05;
    c.beginPath();
    c.roundRect(s * 0.42, s * 0.3, s * 0.16, s * 0.6, s * 0.04);
    c.fill();
    c.stroke();
    c.beginPath();
    c.ellipse(s / 2, s * 0.25, s * 0.22, s * 0.1, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.moveTo(s * 0.42, s * (0.42 + i * 0.12));
      c.lineTo(s * 0.58, s * (0.36 + i * 0.12));
      c.stroke();
    }
  },
  gear: (c, s) => {
    c.save();
    c.translate(s / 2, s / 2);
    c.fillStyle = '#9cf3ff';
    c.strokeStyle = INK;
    c.lineWidth = s * 0.05;
    c.beginPath();
    const teeth = 8;
    for (let i = 0; i < teeth * 2; i++) {
      const a = (i / (teeth * 2)) * Math.PI * 2;
      const r = i % 2 === 0 ? s * 0.42 : s * 0.32;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
    c.fill();
    c.stroke();
    c.beginPath();
    c.arc(0, 0, s * 0.12, 0, Math.PI * 2);
    c.fillStyle = '#ffffff';
    c.fill();
    c.stroke();
    c.restore();
  },
  shield: (c, s) => {
    c.save();
    c.translate(s / 2, s / 2);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, s * 0.46);
    g.addColorStop(0, 'rgba(170,230,255,0.05)');
    g.addColorStop(0.75, 'rgba(160,220,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0.9)');
    c.fillStyle = g;
    c.beginPath();
    for (let i = 0; i < 6; i++) c.lineTo(Math.cos((i / 6) * Math.PI * 2 + Math.PI / 6) * s * 0.46, Math.sin((i / 6) * Math.PI * 2 + Math.PI / 6) * s * 0.46);
    c.closePath();
    c.fill();
    c.lineWidth = s * 0.03;
    c.strokeStyle = '#ffffff';
    c.stroke();
    c.restore();
  },
  rays: (c, s) => {
    c.save();
    c.translate(s / 2, s / 2);
    const n = 18;
    for (let i = 0; i < n; i++) {
      c.rotate((Math.PI * 2) / n);
      const g = c.createLinearGradient(0, 0, s * 0.5, 0);
      g.addColorStop(0, 'rgba(255,255,255,0.95)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(s * 0.5, -s * 0.05);
      c.lineTo(s * 0.5, s * 0.05);
      c.closePath();
      c.fill();
    }
    c.restore();
  },
  shadow: (c, s) => {
    const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(40,20,80,0.55)');
    g.addColorStop(0.7, 'rgba(40,20,80,0.3)');
    g.addColorStop(1, 'rgba(40,20,80,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, s, s);
  },
  orb: (c, s) => {
    const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.3, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.5)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, s, s);
  },
  heart: (c, s) => {
    c.save();
    c.translate(s / 2, s * 0.56);
    c.scale(s / 100, s / 100);
    c.beginPath();
    c.moveTo(0, 30);
    c.bezierCurveTo(-60, -10, -35, -55, 0, -25);
    c.bezierCurveTo(35, -55, 60, -10, 0, 30);
    c.closePath();
    c.fillStyle = '#ff6fae';
    c.fill();
    c.lineWidth = 6;
    c.strokeStyle = INK;
    c.stroke();
    c.beginPath();
    c.ellipse(-18, -22, 9, 5, -0.6, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255,255,255,0.8)';
    c.fill();
    c.restore();
  },
  ball: (c, s) => {
    c.save();
    c.translate(s / 2, s / 2);
    c.beginPath();
    c.arc(0, 0, s * 0.42, 0, Math.PI * 2);
    c.fillStyle = '#ffffff';
    c.fill();
    c.lineWidth = s * 0.04;
    c.strokeStyle = INK;
    c.stroke();
    c.fillStyle = '#2b2350';
    const pent = (x: number, y: number, r: number) => {
      c.beginPath();
      for (let i = 0; i < 5; i++) c.lineTo(x + Math.cos((i / 5) * Math.PI * 2 - Math.PI / 2) * r, y + Math.sin((i / 5) * Math.PI * 2 - Math.PI / 2) * r);
      c.closePath();
      c.fill();
    };
    pent(0, 0, s * 0.12);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      pent(Math.cos(a) * s * 0.33, Math.sin(a) * s * 0.33, s * 0.08);
    }
    c.restore();
  },
  starShot: (c, s) => {
    starPath(c, s / 2, s / 2, 5, s * 0.46, s * 0.22);
    c.fillStyle = '#ffe14d';
    c.fill();
    c.lineWidth = s * 0.04;
    c.strokeStyle = INK;
    c.stroke();
    c.fillStyle = INK;
    c.beginPath();
    c.arc(s * 0.43, s * 0.48, s * 0.03, 0, Math.PI * 2);
    c.arc(s * 0.57, s * 0.48, s * 0.03, 0, Math.PI * 2);
    c.fill();
  },
  wave: (c, s) => {
    const g = c.createLinearGradient(0, s, 0, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, s);
    c.quadraticCurveTo(s * 0.25, s * 0.1, s * 0.5, s * 0.05);
    c.quadraticCurveTo(s * 0.75, s * 0.1, s, s);
    c.closePath();
    c.fill();
  },
  speedline: (c, s) => {
    const g = c.createLinearGradient(0, 0, s, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.9)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, s * 0.45, s, s * 0.1);
  },
};

export function fxTexture(name: FxTextureName): THREE.Texture {
  let t = cache.get(name);
  if (!t) {
    t = canvasTexture(name === 'rays' ? 512 : 256, DRAW[name]);
    cache.set(name, t);
  }
  return t;
}

const bubbleCache = new Map<string, THREE.Texture>();

/** Splits text into at most `maxLines` lines that fit `width` at the current font. */
function wrapText(c: CanvasRenderingContext2D, text: string, width: number, maxLines: number): string[] | null {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (c.measureText(next).width <= width) line = next;
    else {
      if (!line) return null; // a single word too wide
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines.length <= maxLines ? lines : null;
}

/**
 * A comic speech bubble with a roast written in it (Ameca's Roast Mode). The tail
 * points back towards the speaker: on the left when the bubble flies right.
 */
export function speechBubbleTexture(text: string, flyingRight: boolean, accent: string): THREE.Texture {
  const key = `${text}|${flyingRight}|${accent}`;
  const hit = bubbleCache.get(key);
  if (hit) return hit;
  const W = 512;
  const H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d')!;
  const bx = 14, by = 12, bw = W - 28, bh = H - 64, r = 46;
  const tailX = flyingRight ? bx + 70 : bx + bw - 70;
  const tailTip = flyingRight ? 18 : W - 18;
  const shape = () => {
    c.beginPath();
    c.moveTo(bx + r, by);
    c.arcTo(bx + bw, by, bx + bw, by + bh, r);
    c.arcTo(bx + bw, by + bh, bx, by + bh, r);
    c.lineTo(tailX + 34, by + bh);
    c.lineTo(tailTip, H - 8);
    c.lineTo(tailX - 22, by + bh);
    c.arcTo(bx, by + bh, bx, by, r);
    c.arcTo(bx, by, bx + bw, by, r);
    c.closePath();
  };
  // Coloured drop shadow, white bubble, thick ink outline.
  c.save();
  c.translate(8, 8);
  shape();
  c.fillStyle = accent;
  c.fill();
  c.restore();
  shape();
  c.fillStyle = '#ffffff';
  c.fill();
  c.lineWidth = 9;
  c.strokeStyle = INK;
  c.lineJoin = 'round';
  c.stroke();
  // Largest font that fits in up to three lines.
  const family = "'Bangers', 'Impact', 'Arial Black', sans-serif";
  let size = 62;
  let lines: string[] | null = null;
  for (; size >= 26; size -= 4) {
    c.font = `${size}px ${family}`;
    lines = wrapText(c, text, bw - 56, 3);
    if (lines) break;
  }
  lines ??= [text];
  c.fillStyle = INK;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const lh = size * 1.05;
  const cy = by + bh / 2 - ((lines.length - 1) * lh) / 2 + 2;
  lines.forEach((l, i) => c.fillText(l, W / 2, cy + i * lh));
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  bubbleCache.set(key, tex);
  return tex;
}
