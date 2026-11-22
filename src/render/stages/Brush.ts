export interface PaintStyle {
  fill?: string | CanvasGradient | CanvasPattern;
  stroke?: string;
  /** Stroke width in canvas pixels. */
  lineWidth?: number;
  alpha?: number;
  join?: CanvasLineJoin;
}

export type Pt = [number, number];

/**
 * 2D canvas wrapper that draws in world metres (y up, ground = 0) so stage
 * painters can describe scenery at real-world scale regardless of resolution.
 */
export class Brush {
  constructor(
    readonly ctx: CanvasRenderingContext2D,
    readonly left: number,
    readonly top: number,
    readonly ppm: number,
    readonly widthM: number,
    readonly heightM: number,
  ) {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
  }

  get right(): number {
    return this.left + this.widthM;
  }

  get bottom(): number {
    return this.top - this.heightM;
  }

  px(x: number): number {
    return (x - this.left) * this.ppm;
  }

  py(y: number): number {
    return (this.top - y) * this.ppm;
  }

  len(m: number): number {
    return m * this.ppm;
  }

  private paint(style: PaintStyle) {
    const c = this.ctx;
    c.save();
    if (style.alpha !== undefined) c.globalAlpha *= style.alpha;
    if (style.fill) {
      c.fillStyle = style.fill;
      c.fill();
    }
    if (style.stroke) {
      c.strokeStyle = style.stroke;
      c.lineWidth = style.lineWidth ?? 3;
      c.lineJoin = style.join ?? 'round';
      c.stroke();
    }
    c.restore();
  }

  rect(x: number, y: number, w: number, h: number, style: PaintStyle): void {
    this.ctx.beginPath();
    this.ctx.rect(this.px(x), this.py(y + h), this.len(w), this.len(h));
    this.paint(style);
  }

  roundRect(x: number, y: number, w: number, h: number, r: number, style: PaintStyle): void {
    this.ctx.beginPath();
    this.ctx.roundRect(this.px(x), this.py(y + h), this.len(w), this.len(h), this.len(r));
    this.paint(style);
  }

  circle(x: number, y: number, r: number, style: PaintStyle): void {
    this.ctx.beginPath();
    this.ctx.arc(this.px(x), this.py(y), this.len(r), 0, Math.PI * 2);
    this.paint(style);
  }

  ellipse(x: number, y: number, rx: number, ry: number, style: PaintStyle, rotation = 0): void {
    this.ctx.beginPath();
    this.ctx.ellipse(this.px(x), this.py(y), this.len(rx), this.len(ry), rotation, 0, Math.PI * 2);
    this.paint(style);
  }

  poly(points: Pt[], style: PaintStyle, close = true): void {
    const c = this.ctx;
    c.beginPath();
    points.forEach(([x, y], i) => (i === 0 ? c.moveTo(this.px(x), this.py(y)) : c.lineTo(this.px(x), this.py(y))));
    if (close) c.closePath();
    this.paint(style);
  }

  line(points: Pt[], stroke: string, widthPx: number, alpha?: number): void {
    this.poly(points, { stroke, lineWidth: widthPx, alpha }, false);
  }

  /** Smooth closed blob through the given points (quadratic midpoints). */
  blob(points: Pt[], style: PaintStyle): void {
    const c = this.ctx;
    const p = points.map(([x, y]) => [this.px(x), this.py(y)] as Pt);
    c.beginPath();
    const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const start = mid(p[p.length - 1], p[0]);
    c.moveTo(start[0], start[1]);
    for (let i = 0; i < p.length; i++) {
      const next = p[(i + 1) % p.length];
      const m = mid(p[i], next);
      c.quadraticCurveTo(p[i][0], p[i][1], m[0], m[1]);
    }
    c.closePath();
    this.paint(style);
  }

  /** Arbitrary path in world coordinates. */
  path(build: (b: PathBuilder) => void, style: PaintStyle): void {
    this.ctx.beginPath();
    build(new PathBuilder(this));
    this.paint(style);
  }

  linear(x0: number, y0: number, x1: number, y1: number, stops: [number, string][]): CanvasGradient {
    const g = this.ctx.createLinearGradient(this.px(x0), this.py(y0), this.px(x1), this.py(y1));
    for (const [o, c] of stops) g.addColorStop(o, c);
    return g;
  }

  radial(x: number, y: number, r: number, stops: [number, string][], innerR = 0): CanvasGradient {
    const g = this.ctx.createRadialGradient(this.px(x), this.py(y), this.len(innerR), this.px(x), this.py(y), this.len(r));
    for (const [o, c] of stops) g.addColorStop(o, c);
    return g;
  }

  text(str: string, x: number, y: number, sizeM: number, opts: { fill: string; stroke?: string; strokePx?: number; font?: string; align?: CanvasTextAlign; rotate?: number; weight?: string }): void {
    const c = this.ctx;
    c.save();
    c.translate(this.px(x), this.py(y));
    if (opts.rotate) c.rotate(opts.rotate);
    c.font = `${opts.weight ?? '700'} ${this.len(sizeM)}px ${opts.font ?? '"Fredoka", "Trebuchet MS", sans-serif'}`;
    c.textAlign = opts.align ?? 'center';
    c.textBaseline = 'alphabetic';
    if (opts.stroke) {
      c.strokeStyle = opts.stroke;
      c.lineWidth = opts.strokePx ?? 4;
      c.lineJoin = 'round';
      c.strokeText(str, 0, 0);
    }
    c.fillStyle = opts.fill;
    c.fillText(str, 0, 0);
    c.restore();
  }

  /** Clip subsequent drawing to a rectangle (call restore() when done). */
  clipRect(x: number, y: number, w: number, h: number): void {
    this.ctx.save();
    this.ctx.beginPath();
    this.ctx.rect(this.px(x), this.py(y + h), this.len(w), this.len(h));
    this.ctx.clip();
  }

  restore(): void {
    this.ctx.restore();
  }
}

export class PathBuilder {
  constructor(private b: Brush) {}
  move(x: number, y: number): this {
    this.b.ctx.moveTo(this.b.px(x), this.b.py(y));
    return this;
  }
  line(x: number, y: number): this {
    this.b.ctx.lineTo(this.b.px(x), this.b.py(y));
    return this;
  }
  quad(cx: number, cy: number, x: number, y: number): this {
    this.b.ctx.quadraticCurveTo(this.b.px(cx), this.b.py(cy), this.b.px(x), this.b.py(y));
    return this;
  }
  curve(c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number): this {
    this.b.ctx.bezierCurveTo(this.b.px(c1x), this.b.py(c1y), this.b.px(c2x), this.b.py(c2y), this.b.px(x), this.b.py(y));
    return this;
  }
  arc(x: number, y: number, r: number, a0: number, a1: number, ccw = false): this {
    // World y is up, canvas y is down: negate angles.
    this.b.ctx.arc(this.b.px(x), this.b.py(y), this.b.len(r), -a0, -a1, !ccw);
    return this;
  }
  close(): this {
    this.b.ctx.closePath();
    return this;
  }
}
