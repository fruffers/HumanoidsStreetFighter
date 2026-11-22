import rawMeta from './spriteMeta.generated.json';
import type { FrameName } from '../core/types';
import { getRobot, type RobotDefinition } from './robots';

interface RawFrame { w: number; h: number; ax: number; top: number; bottom: number; left: number; right: number; headX: number }
interface RawRobot { standingHeightPx: number; frames: Record<FrameName, RawFrame> }
const META = rawMeta as unknown as Record<string, RawRobot>;

/** Geometry of one pose image, already converted to world metres. */
export interface FrameGeometry {
  url: string;
  /** Full image size in metres. */
  width: number;
  height: number;
  /** Anchor (body centre x, feet y) in image pixels, measured from top-left. */
  anchorX: number;
  anchorBottom: number;
  pixelsW: number;
  pixelsH: number;
  /** Source art faces left (needs inverted flip). */
  facesLeft: boolean;
  bbox: { left: number; right: number; top: number; bottom: number; headX: number };
}

export interface RobotSpriteSet {
  robot: RobotDefinition;
  heightM: number;
  pixelsPerMeter: number;
  frames: Record<FrameName, FrameGeometry>;
}

const cache = new Map<string, RobotSpriteSet>();

export function spriteUrl(folder: string, frame: FrameName): string {
  return `${import.meta.env.BASE_URL}sprites/${encodeURIComponent(folder)}/${frame}.png`;
}

/** Builds the scaled sprite description for a robot (cached). */
export function getSpriteSet(robotId: string): RobotSpriteSet {
  const hit = cache.get(robotId);
  if (hit) return hit;
  const robot = getRobot(robotId);
  const raw = META[robot.folder];
  if (!raw) throw new Error(`No sprite metadata for ${robot.folder}. Run "npm run prepare-sprites".`);
  const heightM = robot.heightCm / 100;
  const ppm = raw.standingHeightPx / heightM;
  const left = new Set(robot.leftFacingFrames ?? []);
  const frames = {} as Record<FrameName, FrameGeometry>;
  for (const [name, f] of Object.entries(raw.frames) as [FrameName, RawFrame][]) {
    frames[name] = {
      url: spriteUrl(robot.folder, name),
      width: f.w / ppm,
      height: f.h / ppm,
      anchorX: f.ax,
      anchorBottom: f.bottom,
      pixelsW: f.w,
      pixelsH: f.h,
      facesLeft: left.has(name),
      bbox: { left: f.left, right: f.right, top: f.top, bottom: f.bottom, headX: f.headX },
    };
  }
  const set: RobotSpriteSet = { robot, heightM, pixelsPerMeter: ppm, frames };
  cache.set(robotId, set);
  return set;
}
