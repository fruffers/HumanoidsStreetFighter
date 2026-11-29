import { useEffect, useRef } from 'react';
import { TEAMS, isCoopMode, type MatchSetup } from '../../core/types';
import { BOSS_ROBOT_ID, DUCK_ROBOT_ID, MECH_BOSS_ID, TALLEST_CM, getRobot } from '../../data/robots';
import { getStage } from '../../data/stages';
import { loadFightAssets } from '../../render/FightRenderer';
import { RobotSprite } from '../components/RobotSprite';
import { useMusic, useViewport } from '../hooks';
import { robotsNeeded, seatsOf } from '../matchFactory';
import { useMenuNav, useServices } from '../services';

const DURATION = 4200;

/** One robot standing on a side of the VS splash. */
interface Figure {
  robotId: string;
  /** Size multiplier relative to true scale (the boss is shrunk to fit). */
  scale?: number;
  silhouette?: boolean;
}

interface SideInfo {
  player: string;
  name: string;
  tagline: string;
  detail: string;
  figures: Figure[];
}

function sidesOf(setup: MatchSetup, h: number, pxPerMeter: number): [SideInfo, SideInfo] {
  const seats = seatsOf(setup);
  const cpu = setup.mode === 'cpu';
  const coop = isCoopMode(setup.mode);
  const team = (t: number): SideInfo => {
    const members = seats.filter((s) => s.team === t);
    const robots = members.map((s) => getRobot(s.robotId));
    if (members.length === 1) {
      const r = robots[0];
      return {
        player: setup.solo ? 'YOU' : cpu ? (t === 0 ? 'YOU' : 'CPU') : `PLAYER ${t + 1}`,
        name: r.name,
        tagline: setup.amecaRoast && r.id === 'ameca' ? '🎤 ROAST MODE' : r.tagline,
        detail: `${r.heightCm} cm of fury`,
        figures: [{ robotId: r.id }],
      };
    }
    return {
      player: coop ? 'THE HEROES' : TEAMS[t]?.name ?? `TEAM ${t + 1}`,
      name: robots.map((r) => r.name).join(' & '),
      tagline: members.map((s) => s.label).join(' + '),
      detail: `${robots.reduce((sum, r) => sum + r.heightCm, 0)} cm of combined fury`,
      figures: robots.map((r) => ({ robotId: r.id })),
    };
  };
  if (!coop) return [team(0), team(1)];
  if (setup.mode === 'ameca') {
    return [team(0), { player: 'BOSS', name: 'AMECA', tagline: '🎤 Queen of the Roast', detail: 'Phase 1: words hurt. Phase 2: so does she.', figures: [{ robotId: 'ameca' }] }];
  }
  if (setup.mode === 'mech') {
    const mechScale = Math.min(1, (h * 0.78) / (getRobot(MECH_BOSS_ID).heightCm / 100) / pxPerMeter);
    return [team(0), { player: 'BOSS', name: 'UNITREE GD01', tagline: '🤖 The Piloted Mech', detail: 'Phase 1: half a tonne of steel. Phase 2: OVERDRIVE.', figures: [{ robotId: MECH_BOSS_ID, scale: mechScale }] }];
  }
  // The boss is far too big for true scale – shrink it to fill the panel instead.
  const bossScale = Math.min(1, (h * 0.78) / (getRobot(BOSS_ROBOT_ID).heightCm / 100) / pxPerMeter);
  const enemies: SideInfo = setup.mode === 'boss'
    ? { player: 'BOSS', name: 'GIANT MICRODUCK', tagline: 'The Final Quack', detail: 'Jump over the stomps!', figures: [{ robotId: BOSS_ROBOT_ID, scale: bossScale }] }
    : {
      player: 'THE HORDE',
      name: 'MICRODUCK ARMY',
      tagline: '3 waves… then something BIG',
      detail: 'Never feed the ducks',
      figures: [
        { robotId: BOSS_ROBOT_ID, scale: bossScale, silhouette: true },
        { robotId: DUCK_ROBOT_ID, scale: 1.6 },
        { robotId: DUCK_ROBOT_ID, scale: 1.6 },
        { robotId: DUCK_ROBOT_ID, scale: 1.6 },
      ],
    };
  return [team(0), enemies];
}

/** Dramatic pre-fight splash: both sides, their nicknames and a giant VS. */
export function VsScreen({ setup, onDone }: { setup: MatchSetup; onDone: () => void }) {
  const { audio } = useServices();
  const { h } = useViewport();
  const started = useRef(performance.now());
  const finished = useRef(false);
  const stage = getStage(setup.stageId);
  useMusic(setup.mode === 'boss' || setup.mode === 'ameca' || setup.mode === 'mech' ? 'boss' : 'vs');

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    onDone();
  };

  useEffect(() => {
    audio.sfx.play('vsStinger');
    // Warm up textures and paint the stage while the splash plays.
    const warm = window.setTimeout(() => void loadFightAssets(setup.stageId, robotsNeeded(setup)), 500);
    const end = window.setTimeout(finish, DURATION);
    return () => [warm, end].forEach((t) => window.clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useMenuNav(['any'], (a) => {
    if ((a === 'confirm' || a === 'start') && performance.now() - started.current > 1200) finish();
  }, true);

  const pxPerMeter = (h * 0.62) / (TALLEST_CM / 100);
  const sides = sidesOf(setup, h, pxPerMeter);

  const half = (side: SideInfo, i: 0 | 1) => {
    const n = side.figures.length;
    // Several robots stand in a little group; team-mates are drawn a bit smaller.
    const groupScale = n > 1 && !side.figures.some((f) => f.silhouette) ? 0.8 : 1;
    return (
      <div className={`vs-half ${i === 0 ? 'vs-left' : 'vs-right'}`}>
        <div className="vs-stripes" />
        {side.figures.map((f, k) => {
          const offset = f.silhouette ? 0 : (k - (n - 1) / 2 - (side.figures[0].silhouette ? 0.5 : 0)) * 17;
          return (
            <div
              key={k}
              className={`vs-robot ${f.silhouette ? 'vs-silhouette' : n > 1 && !side.figures[0].silhouette ? 'vs-group' : ''}`}
              style={i === 0 ? { left: `calc(30% + ${offset}%)` } : { right: `calc(30% - ${offset}%)` }}
            >
              <RobotSprite robotId={f.robotId} anim="super" pxPerMeter={pxPerMeter * groupScale * (f.scale ?? 1)} faceLeft={i === 1} />
            </div>
          );
        })}
        <div className="vs-card">
          <div className="vs-player">{side.player}</div>
          <div className="vs-name">{side.name}</div>
          <div className="vs-tagline">{side.tagline}</div>
          <div className="vs-height">{side.detail}</div>
        </div>
      </div>
    );
  };

  return (
    <div className="screen vs-screen" onClick={() => performance.now() - started.current > 1200 && finish()}>
      {half(sides[0], 0)}
      {half(sides[1], 1)}
      <div className="vs-text">VS</div>
      <div className="vs-stage">📍 {stage.name}{stage.badge ? ` · ${stage.badge}` : ''}</div>
    </div>
  );
}
