import type { Brush } from './Brush';
import { INK, neonSign, robotDog, sparkle, star5, starField, type Rng } from './paintKit';
import { HORIZON, type StageArtist, type WorldLayerId } from './StageArtist';

/** The Wantage Lunar Outpost: pastel cyberpunk space, Earth-rise and very floaty fights. */
export class MoonArtist implements StageArtist {
  readonly id = 'moon';
  readonly fighterTint: [number, number, number] = [0.96, 0.96, 1.08];
  readonly ambient = '#b9a6ff';

  paintSky(ctx: CanvasRenderingContext2D, w: number, h: number, rng: Rng): void {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#120c3a');
    g.addColorStop(0.5, '#2b1f6b');
    g.addColorStop(0.85, '#5a3fa8');
    g.addColorStop(1, '#8d64d6');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Pastel nebulae
    const nebula = (x: number, y: number, r: number, c: string) => {
      const n = ctx.createRadialGradient(x, y, 0, x, y, r);
      n.addColorStop(0, c);
      n.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = n;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    nebula(w * 0.3, h * 0.35, h * 0.5, 'rgba(255,92,190,0.28)');
    nebula(w * 0.62, h * 0.2, h * 0.45, 'rgba(60,220,255,0.22)');
    nebula(w * 0.15, h * 0.1, h * 0.3, 'rgba(180,120,255,0.25)');
    starField(ctx, w, h, 420, rng, 0.9);
    // Earth-rise
    const ex = w * 0.76;
    const ey = h * 0.24;
    const er = h * 0.13;
    nebula(ex, ey, er * 2, 'rgba(120,200,255,0.45)');
    ctx.save();
    ctx.beginPath();
    ctx.arc(ex, ey, er, 0, Math.PI * 2);
    ctx.clip();
    const ocean = ctx.createLinearGradient(ex - er, ey - er, ex + er, ey + er);
    ocean.addColorStop(0, '#5fd0ff');
    ocean.addColorStop(1, '#2a6fe0');
    ctx.fillStyle = ocean;
    ctx.fillRect(ex - er, ey - er, er * 2, er * 2);
    ctx.fillStyle = '#6fdc8c';
    const land: [number, number, number][] = [[-0.35, -0.2, 0.32], [0.05, -0.38, 0.2], [0.3, 0.25, 0.34], [-0.2, 0.42, 0.18]];
    for (const [dx, dy, r] of land) {
      ctx.beginPath();
      ctx.ellipse(ex + dx * er, ey + dy * er, r * er, r * er * 0.7, dx, 0, Math.PI * 2);
      ctx.fill();
    }
    // A tiny heart marks Wantage on the map :)
    ctx.fillStyle = '#ff4fa3';
    ctx.font = `${er * 0.28}px sans-serif`;
    ctx.fillText('♥', ex - er * 0.06, ey - er * 0.22);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.ellipse(ex + (rng() - 0.5) * er * 1.6, ey + (rng() - 0.5) * er * 1.6, er * 0.35, er * 0.08, rng(), 0, Math.PI * 2);
      ctx.fill();
    }
    const night = ctx.createLinearGradient(ex - er, ey, ex + er, ey);
    night.addColorStop(0.45, 'rgba(10,8,40,0)');
    night.addColorStop(1, 'rgba(10,8,40,0.6)');
    ctx.fillStyle = night;
    ctx.fillRect(ex - er, ey - er, er * 2, er * 2);
    ctx.restore();
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(190,240,255,0.8)';
    ctx.beginPath();
    ctx.arc(ex, ey, er, 0, Math.PI * 2);
    ctx.stroke();
  }

  paintLayer(id: WorldLayerId, b: Brush, rng: Rng): void {
    switch (id) {
      case 'clouds':
        // Shooting stars and twinkles instead of clouds
        for (let i = 0; i < 5; i++) {
          const x = b.left + rng() * b.widthM;
          const y = 5 + rng() * 3.5;
          b.line([[x, y], [x - 1.2, y + 0.35]], 'rgba(255,255,255,0.35)', 3);
          sparkle(b, x, y, 0.12, '#ffffff');
        }
        for (let i = 0; i < 30; i++) sparkle(b, b.left + rng() * b.widthM, 3 + rng() * 6, 0.04 + rng() * 0.06, i % 3 ? '#ffffff' : '#9cf3ff', 0.8);
        return;
      case 'far': return this.far(b, rng);
      case 'mid': return this.mid(b, rng);
      case 'ground': return this.ground(b, rng);
    }
  }

  private far(b: Brush, rng: Rng) {
    // Distant crater ridges with neon rim light
    let x = b.left;
    const pts: [number, number][] = [[b.left, 0.2]];
    while (x <= b.right) {
      pts.push([x, 1.2 + rng() * 1.6]);
      x += 0.8 + rng() * 1.2;
    }
    pts.push([b.right, 0.2]);
    b.poly(pts, { fill: '#6b5aa8' });
    b.line(pts.slice(1, -1), '#9cf3ff', 3, 0.6);
    // Second ridge
    x = b.left;
    const pts2: [number, number][] = [[b.left, 0.2]];
    while (x <= b.right) {
      pts2.push([x, 0.6 + rng() * 0.9]);
      x += 0.6 + rng();
    }
    pts2.push([b.right, 0.2]);
    b.poly(pts2, { fill: '#8572c2' });
    b.line(pts2.slice(1, -1), '#ff9fd0', 2.5, 0.6);
  }

  private crater(b: Brush, x: number, y: number, rx: number, ry: number) {
    b.ellipse(x, y, rx, ry, { fill: '#9a8fc4', stroke: INK, lineWidth: 2 });
    b.ellipse(x, y - ry * 0.15, rx * 0.82, ry * 0.7, { fill: '#7d71ad' });
    b.ellipse(x + rx * 0.15, y - ry * 0.25, rx * 0.55, ry * 0.4, { fill: '#8f84bd' });
    b.path((p) => p.arc(x, y, rx * 0.98, 0.2, Math.PI - 0.2, false), { stroke: '#d9d2ff', lineWidth: 2 });
  }

  private mid(b: Brush, rng: Rng) {
    const base = HORIZON - 0.05;
    b.rect(b.left, b.bottom, b.widthM, base + 0.45 - b.bottom, { fill: '#a79dd0' });
    b.path((p) => {
      p.move(b.left, base + 0.4);
      for (let x = b.left; x <= b.right; x += 1) p.quad(x + 0.5, base + 0.55 + rng() * 0.2, x + 1, base + 0.4);
      p.line(b.right, b.bottom).line(b.left, b.bottom).close();
    }, { fill: '#b3a9da', stroke: INK, lineWidth: 2 });
    // Moon base dome
    const dx = -5.2;
    b.rect(dx - 1.6, base + 0.4, 3.2, 0.35, { fill: '#e8e4ff', stroke: INK, lineWidth: 2.5 });
    b.path((p) => p.arc(dx, base + 0.75, 1.45, 0, Math.PI, false).close(), { fill: b.linear(dx, base + 2.2, dx, base + 0.75, [[0, 'rgba(160,240,255,0.85)'], [1, 'rgba(120,160,255,0.55)']]), stroke: INK, lineWidth: 3 });
    for (let i = 1; i < 5; i++) b.path((p) => p.arc(dx, base + 0.75, 1.45 * (i / 5), 0, Math.PI, false), { stroke: 'rgba(255,255,255,0.5)', lineWidth: 1.5 });
    b.line([[dx - 0.5, base + 1.9], [dx - 1.1, base + 1.2]], 'rgba(255,255,255,0.75)', 4);
    // Little plants growing inside the dome
    for (let i = 0; i < 5; i++) b.circle(dx - 0.8 + i * 0.4, base + 0.95, 0.2, { fill: i % 2 ? '#5ef2b8' : '#46c98f', stroke: INK, lineWidth: 1.5 });
    neonSign(b, dx, base + 2.55, 'WANTAGE MOON BASE', 0.2, '#ff4fa3');
    // Lunar lander
    const lx = 4.6;
    for (const s of [-1, 1]) b.line([[lx + s * 0.4, base + 1.1], [lx + s * 0.85, base + 0.42]], '#d9d2ff', 5);
    for (const s of [-1, 1]) b.ellipse(lx + s * 0.85, base + 0.42, 0.16, 0.05, { fill: '#d9d2ff', stroke: INK, lineWidth: 1.5 });
    b.poly([[lx - 0.55, base + 0.95], [lx + 0.55, base + 0.95], [lx + 0.45, base + 1.55], [lx - 0.45, base + 1.55]], { fill: '#ffcf5a', stroke: INK, lineWidth: 2.5 });
    for (let i = 0; i < 5; i++) b.line([[lx - 0.45 + i * 0.22, base + 0.97], [lx - 0.4 + i * 0.22, base + 1.52]], '#e8a92f', 2);
    b.poly([[lx - 0.4, base + 1.55], [lx + 0.4, base + 1.55], [lx + 0.3, base + 2.1], [lx - 0.3, base + 2.1]], { fill: '#e9e6ff', stroke: INK, lineWidth: 2.5 });
    b.circle(lx, base + 1.82, 0.13, { fill: '#37e6ff', stroke: INK, lineWidth: 2 });
    b.line([[lx + 0.2, base + 2.1], [lx + 0.35, base + 2.45]], INK, 2);
    b.circle(lx + 0.35, base + 2.48, 0.05, { fill: '#ff4fa3' });
    // Flag
    b.line([[1.8, base + 0.4], [1.8, base + 2.2]], '#e9e6ff', 4);
    b.poly([[1.8, base + 2.2], [2.75, base + 2.1], [2.7, base + 1.6], [1.8, base + 1.65]], { fill: '#ff4fa3', stroke: INK, lineWidth: 2 });
    b.text('AD', 2.25, base + 1.78, 0.25, { fill: '#ffffff', font: '"Bangers", sans-serif', weight: '400' });
    star5(b, 2.55, base + 2.0, 0.07, { fill: '#ffd84a' });
    // Satellite dish
    const sx = 7.6;
    b.line([[sx, base + 0.4], [sx, base + 1.3]], '#d9d2ff', 5);
    b.path((p) => p.arc(sx + 0.1, base + 1.6, 0.55, Math.PI * 0.75, Math.PI * 1.75, false).close(), { fill: '#e9e6ff', stroke: INK, lineWidth: 2.5 });
    b.line([[sx + 0.1, base + 1.6], [sx - 0.3, base + 2.0]], INK, 2);
    // Rover & robot dog explorers
    b.roundRect(-1.8, base + 0.55, 1.0, 0.35, 0.08, { fill: '#e9e6ff', stroke: INK, lineWidth: 2.5 });
    for (const wx of [-1.65, -1.3, -0.95]) b.circle(wx, base + 0.52, 0.13, { fill: '#3b2a5e', stroke: INK, lineWidth: 2 });
    b.rect(-1.0, base + 0.9, 0.06, 0.35, { fill: '#d9d2ff' });
    b.circle(-0.97, base + 1.28, 0.08, { fill: '#5ef2b8', stroke: INK, lineWidth: 1.5 });
    robotDog(b, 0.6, base + 0.45, 0.8, '#e9e6ff', -1, rng);
    // Small craters on the mid plain
    for (let i = 0; i < 6; i++) this.crater(b, b.left + 1 + rng() * (b.widthM - 2), base + 0.15 + rng() * 0.15, 0.3 + rng() * 0.3, 0.07);
  }

  private ground(b: Brush, rng: Rng) {
    b.rect(b.left, b.bottom, b.widthM, b.heightM, { fill: b.linear(0, HORIZON, 0, b.bottom, [[0, '#b8afdf'], [0.4, '#c6bee8'], [1, '#a59bd3']]) });
    b.line([[b.left, HORIZON], [b.right, HORIZON]], '#e9e4ff', 3);
    for (let i = 0; i < 9; i++) this.crater(b, b.left + 0.8 + i * (b.widthM / 9) + rng() * 0.8, b.bottom + 0.35 + rng() * (HORIZON - b.bottom - 0.6), 0.35 + rng() * 0.6, 0.08 + rng() * 0.08);
    for (let i = 0; i < 600; i++) b.circle(b.left + rng() * b.widthM, b.bottom + rng() * (HORIZON - b.bottom), 0.006 + rng() * 0.012, { fill: rng() < 0.5 ? '#dcd6ff' : '#958ac6' });
    // Footprints and rover tracks
    for (let i = 0; i < 14; i++) b.ellipse(-8 + i * 0.5, -0.6 + (i % 2) * 0.12, 0.06, 0.03, { fill: '#958ac6' });
    b.line([[b.left, -1.3], [b.right, -1.15]], '#9a90c8', 6);
    b.line([[b.left, -1.45], [b.right, -1.3]], '#9a90c8', 6);
    // Glowing lunar crystals
    for (let i = 0; i < 6; i++) {
      const x = b.left + 1 + rng() * (b.widthM - 2);
      const y = b.bottom + 0.2 + rng() * 0.4;
      const c = i % 2 ? '#9cf3ff' : '#ff9fd0';
      b.poly([[x - 0.06, y], [x, y + 0.22], [x + 0.06, y]], { fill: c, stroke: INK, lineWidth: 1.5 });
      b.poly([[x + 0.04, y], [x + 0.1, y + 0.14], [x + 0.14, y]], { fill: c, stroke: INK, lineWidth: 1.5 });
    }
  }
}
