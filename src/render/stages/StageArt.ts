import { seededRandom } from '../../core/math';
import { Brush } from './Brush';
import { MarketArtist } from './MarketArtist';
import { MoonArtist } from './MoonArtist';
import { OldMillArtist } from './OldMillArtist';
import { RiversideArtist } from './RiversideArtist';
import { HORIZON, LAYER_SPECS, type LayerSpec, type StageArtist } from './StageArtist';

const ARTISTS: Record<string, () => StageArtist> = {
  market: () => new MarketArtist(),
  mill: () => new OldMillArtist(),
  riverside: () => new RiversideArtist(),
  moon: () => new MoonArtist(),
};

export interface PaintedLayer {
  spec: LayerSpec;
  canvas: HTMLCanvasElement;
}

export interface StageArt {
  artist: StageArtist;
  sky: HTMLCanvasElement;
  layers: PaintedLayer[];
}

const cache = new Map<string, StageArt>();
const thumbCache = new Map<string, string>();
const SKY_W = 1600;
const SKY_H = 900;

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return [c, c.getContext('2d')!];
}

export function getArtist(stageId: string): StageArtist {
  const make = ARTISTS[stageId];
  if (!make) throw new Error(`No artist for stage ${stageId}`);
  return make();
}

/** Paints (once) and caches every layer of a stage. `quality` < 1 for cheap previews. */
export function paintStage(stageId: string, quality = 1): StageArt {
  const key = `${stageId}@${quality}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const artist = getArtist(stageId);
  const [sky, skyCtx] = makeCanvas(SKY_W * quality, SKY_H * quality);
  artist.paintSky(skyCtx, sky.width, sky.height, seededRandom(11));
  const layers = LAYER_SPECS.map((spec, i) => {
    const ppm = spec.ppm * quality;
    const [canvas, ctx] = makeCanvas(spec.width * ppm, (spec.top - spec.bottom) * ppm);
    const s = spec.scale ?? 1;
    const brush = new Brush(ctx, spec.left / s, (spec.top - HORIZON) / s + HORIZON, ppm * s, spec.width / s, (spec.top - spec.bottom) / s);
    artist.paintLayer(spec.id, brush, seededRandom(100 + i * 17));
    return { spec, canvas };
  });
  const art = { artist, sky, layers };
  cache.set(key, art);
  return art;
}

/** Flat composite of the stage as seen from the centre – used for menu thumbnails. */
export function renderStageThumbnail(stageId: string, width: number, height: number): string {
  const thumbKey = `${stageId}:${width}x${height}`;
  const cached = thumbCache.get(thumbKey);
  if (cached) return cached;
  const art = paintStage(stageId, 0.35);
  const [c, ctx] = makeCanvas(width, height);
  ctx.drawImage(art.sky, 0, 0, width, height);
  const viewH = 4.4;
  const viewW = (viewH * width) / height;
  const bottom = -0.75;
  const ppm = height / viewH;
  for (const { spec, canvas } of art.layers) {
    const x = (spec.left + viewW / 2) * ppm;
    const y = (bottom + viewH - spec.top) * ppm;
    ctx.drawImage(canvas, x, y, spec.width * ppm, (spec.top - spec.bottom) * ppm);
  }
  const url = c.toDataURL('image/jpeg', 0.85);
  thumbCache.set(thumbKey, url);
  return url;
}

/** Paints menu thumbnails during idle time so the stage select opens instantly. */
export function warmStageThumbnails(stageIds: string[], width: number, height: number): () => void {
  let cancelled = false;
  const queue = [...stageIds];
  const idle = (cb: () => void) => {
    if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(cb, { timeout: 2000 });
    else setTimeout(cb, 200);
  };
  const next = () => {
    if (cancelled || !queue.length) return;
    renderStageThumbnail(queue.shift()!, width, height);
    idle(next);
  };
  idle(next);
  return () => {
    cancelled = true;
  };
}
