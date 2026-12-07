import { useEffect, useState, type CSSProperties } from 'react';
import type { FrameName } from '../../core/types';
import { getSpriteSet } from '../../data/spriteMeta';
import { RobotSprite } from './RobotSprite';

/** One beat of the dance: which pose, which way to face, and the move flavour. */
interface DanceStep {
  frame: FrameName;
  faceLeft: boolean;
  move: 'bob' | 'hop' | 'spin' | 'lean';
}

/**
 * A 16-beat victory dance built from the robot's own poses (traditional sprite
 * swapping): fist pumps, kicks, hops, a twirl and some side-to-side grooving.
 */
const ROUTINE: DanceStep[] = [
  { frame: 'win', faceLeft: false, move: 'bob' },
  { frame: 'punch3', faceLeft: false, move: 'bob' },
  { frame: 'win', faceLeft: true, move: 'bob' },
  { frame: 'punch3', faceLeft: true, move: 'bob' },
  { frame: 'walk1', faceLeft: false, move: 'lean' },
  { frame: 'walk2', faceLeft: false, move: 'lean' },
  { frame: 'walk1', faceLeft: true, move: 'lean' },
  { frame: 'walk2', faceLeft: true, move: 'lean' },
  { frame: 'kick1', faceLeft: false, move: 'bob' },
  { frame: 'win', faceLeft: false, move: 'bob' },
  { frame: 'kick1', faceLeft: true, move: 'bob' },
  { frame: 'win', faceLeft: true, move: 'bob' },
  { frame: 'jump', faceLeft: false, move: 'hop' },
  { frame: 'jump2', faceLeft: true, move: 'hop' },
  { frame: 'super', faceLeft: false, move: 'spin' },
  { frame: 'win', faceLeft: false, move: 'bob' },
];
/** Every pose the dance uses (kept loaded, so switching is instant). */
const DANCE_FRAMES: FrameName[] = [...new Set(ROUTINE.map((s) => s.frame))];

interface Props {
  robotId: string;
  /** Tempo of the music the robot is dancing to. */
  bpm: number;
  pxPerMeter: number;
  dancing: boolean;
  style?: CSSProperties;
}

/** Makes the winning robot dance in time with its theme song. */
export function DancingRobot({ robotId, bpm, pxPerMeter, dancing, style }: Props) {
  const [beat, setBeat] = useState(0);
  const beatMs = 60000 / bpm;
  // Decode every dance pose up front so no beat ever shows a half-loaded picture.
  useEffect(() => {
    const set = getSpriteSet(robotId);
    for (const step of ROUTINE) {
      const img = new Image();
      img.src = set.frames[step.frame].url;
      void img.decode?.().catch(() => undefined);
    }
  }, [robotId]);
  useEffect(() => {
    if (!dancing) return;
    setBeat(0);
    const id = window.setInterval(() => setBeat((b) => b + 1), beatMs);
    return () => window.clearInterval(id);
  }, [dancing, beatMs]);

  if (!dancing) return <RobotSprite robotId={robotId} anim="win" pxPerMeter={pxPerMeter} style={style} />;
  const step = ROUTINE[beat % ROUTINE.length];
  return (
    <div className={`dance-move dance-${step.move}`} key={beat} style={{ ...style, ['--beat' as string]: `${beatMs}ms` }}>
      <RobotSprite robotId={robotId} frame={step.frame} preload={DANCE_FRAMES} faceLeft={step.faceLeft} pxPerMeter={pxPerMeter} style={{ left: 0, top: 0 }} />
    </div>
  );
}
