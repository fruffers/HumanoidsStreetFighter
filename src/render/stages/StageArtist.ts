import type { Brush } from './Brush';
import type { Rng } from './paintKit';

export type WorldLayerId = 'clouds' | 'far' | 'mid' | 'ground';

/** Where a painted layer lives in the world and how it scrolls. */
export interface LayerSpec {
  id: WorldLayerId;
  /** 0 = fixed to camera, 1 = moves with the fighters. */
  parallax: number;
  left: number;
  width: number;
  bottom: number;
  top: number;
  ppm: number;
  /** Horizontal auto-scroll in metres per second (wrapping), e.g. drifting clouds. */
  drift?: number;
  /** Perspective shrink applied to the painting around the horizon (distant scenery). */
  scale?: number;
}

/** Ground meets the back of the stage here (metres). */
export const HORIZON = 0.55;

export const LAYER_SPECS: LayerSpec[] = [
  { id: 'clouds', parallax: 0.12, left: -12, width: 24, bottom: 2.4, top: 9, ppm: 56, drift: 0.12 },
  { id: 'far', parallax: 0.25, left: -8, width: 16, bottom: 0.2, top: 6.5, ppm: 120, scale: 0.55 },
  { id: 'mid', parallax: 0.6, left: -9.5, width: 19, bottom: -0.3, top: 6.5, ppm: 200, scale: 0.64 },
  { id: 'ground', parallax: 1, left: -11, width: 22, bottom: -1.9, top: 0.62, ppm: 176 },
];

/**
 * Paints one stage. Adding a new stage = adding a new artist and registering
 * it; the renderer never changes (open/closed).
 */
export interface StageArtist {
  readonly id: string;
  /** Screen-space background, drawn to fill the whole canvas. */
  paintSky(ctx: CanvasRenderingContext2D, w: number, h: number, rng: Rng): void;
  paintLayer(id: WorldLayerId, b: Brush, rng: Rng): void;
  /** Colour multiplied over fighters for mood lighting. */
  readonly fighterTint: [number, number, number];
  /** Rim/glow colour for ambient effects. */
  readonly ambient: string;
}
