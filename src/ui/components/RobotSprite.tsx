import { useEffect, useState, type CSSProperties } from 'react';
import type { FrameName } from '../../core/types';
import { getSpriteSet } from '../../data/spriteMeta';

export type SpriteAnim = 'idle' | 'win' | 'lose' | 'super' | 'walk' | 'punch' | 'kick';

const SEQUENCES: Record<SpriteAnim, { frames: FrameName[]; ms: number }> = {
  idle: { frames: ['idle1', 'idle2'], ms: 440 },
  walk: { frames: ['walk1', 'walk2'], ms: 220 },
  win: { frames: ['win'], ms: 1000 },
  lose: { frames: ['lose'], ms: 1000 },
  super: { frames: ['super'], ms: 1000 },
  punch: { frames: ['idle1', 'punch1', 'punch2', 'punch3'], ms: 260 },
  kick: { frames: ['kick1', 'kick2', 'kick3', 'idle2'], ms: 280 },
};

interface Props {
  robotId: string;
  anim?: SpriteAnim;
  /** Show this exact pose instead of an animation (used by the dance routine). */
  frame?: FrameName;
  /** Display scale: CSS pixels per real-world metre (keeps relative heights true). */
  pxPerMeter: number;
  /** Face left instead of right. */
  faceLeft?: boolean;
  className?: string;
  style?: CSSProperties;
}

/**
 * Shows a robot's pose images exactly as supplied, swapping frames like a
 * traditional animation. Renders with its feet at the element's origin.
 */
export function RobotSprite({ robotId, anim = 'idle', frame: fixedFrame, pxPerMeter, faceLeft = false, className, style }: Props) {
  const [tick, setTick] = useState(0);
  const seq = SEQUENCES[anim];
  useEffect(() => {
    setTick(0);
    if (seq.frames.length < 2) return;
    const id = window.setInterval(() => setTick((t) => t + 1), seq.ms);
    return () => window.clearInterval(id);
  }, [seq]);
  const set = getSpriteSet(robotId);
  const frame = fixedFrame ?? seq.frames[tick % seq.frames.length];
  const g = set.frames[frame];
  const k = pxPerMeter / set.pixelsPerMeter;
  const flip = (faceLeft ? -1 : 1) * (g.facesLeft ? -1 : 1);
  return (
    <div className={`robot-sprite ${className ?? ''}`} style={{ position: 'absolute', width: 0, height: 0, ...style }}>
      <img
        src={g.url}
        alt=""
        aria-hidden
        draggable={false}
        style={{
          position: 'absolute',
          width: g.pixelsW * k,
          height: g.pixelsH * k,
          left: -g.anchorX * k,
          top: -g.anchorBottom * k,
          transform: flip < 0 ? 'scaleX(-1)' : undefined,
          transformOrigin: `${g.anchorX * k}px 0`,
          maxWidth: 'none',
          pointerEvents: 'none',
        }}
      />
    </div>
  );
}

/** Head-and-shoulders crop of the idle pose for tiles and HUD portraits. */
export function Portrait({ robotId, size, faceLeft = false }: { robotId: string; size: number; faceLeft?: boolean }) {
  const set = getSpriteSet(robotId);
  const g = set.frames.idle1;
  const bodyH = g.bbox.bottom - g.bbox.top;
  const crop = bodyH * 0.5;
  const k = size / crop;
  const cx = g.bbox.headX;
  const flip = (faceLeft ? -1 : 1) * (g.facesLeft ? -1 : 1);
  return (
    <div className="portrait" style={{ width: size, height: size, overflow: 'hidden', position: 'relative' }}>
      <img
        src={g.url}
        alt=""
        aria-hidden
        draggable={false}
        style={{
          position: 'absolute',
          width: g.pixelsW * k,
          height: g.pixelsH * k,
          left: size / 2 - cx * k,
          top: -(g.bbox.top - crop * 0.06) * k,
          maxWidth: 'none',
          transform: flip < 0 ? 'scaleX(-1)' : undefined,
          transformOrigin: `${cx * k}px 0`,
        }}
      />
    </div>
  );
}
