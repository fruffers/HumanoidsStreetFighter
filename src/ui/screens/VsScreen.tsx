import { useEffect, useRef } from 'react';
import type { MatchSetup } from '../../core/types';
import { TALLEST_CM, getRobot } from '../../data/robots';
import { getStage } from '../../data/stages';
import { loadFightAssets } from '../../render/FightRenderer';
import { RobotSprite } from '../components/RobotSprite';
import { useMusic, useViewport } from '../hooks';
import { useMenuNav, useServices } from '../services';

const DURATION = 4200;

/** Dramatic pre-fight splash: both robots, their nicknames and a giant VS. */
export function VsScreen({ setup, onDone }: { setup: MatchSetup; onDone: () => void }) {
  const { audio } = useServices();
  const { h } = useViewport();
  const started = useRef(performance.now());
  const finished = useRef(false);
  const [r0, r1] = setup.robots.map(getRobot);
  const stage = getStage(setup.stageId);
  useMusic(null);

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    onDone();
  };

  useEffect(() => {
    audio.sfx.play('vsStinger');
    const say = window.setTimeout(() => audio.announcer.say(`${r0.name}... versus... ${r1.name}!`, { excited: true }), 350);
    // Warm up textures and paint the stage while the splash plays.
    const warm = window.setTimeout(() => void loadFightAssets(setup.stageId, setup.robots), 500);
    const end = window.setTimeout(finish, DURATION);
    return () => [say, warm, end].forEach((t) => window.clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useMenuNav(['any'], (a) => {
    if ((a === 'confirm' || a === 'start') && performance.now() - started.current > 1200) finish();
  }, true);

  const pxPerMeter = (h * 0.62) / (TALLEST_CM / 100);
  const cpu = setup.mode === 'cpu';

  return (
    <div className="screen vs-screen" onClick={() => performance.now() - started.current > 1200 && finish()}>
      <div className="vs-half vs-left">
        <div className="vs-stripes" />
        <div className="vs-robot">
          <RobotSprite robotId={r0.id} anim="super" pxPerMeter={pxPerMeter} />
        </div>
        <div className="vs-card">
          <div className="vs-player">{cpu ? 'YOU' : 'PLAYER 1'}</div>
          <div className="vs-name">{r0.name}</div>
          <div className="vs-tagline">{r0.tagline}</div>
          <div className="vs-height">{r0.heightCm} cm of fury</div>
        </div>
      </div>
      <div className="vs-half vs-right">
        <div className="vs-stripes" />
        <div className="vs-robot">
          <RobotSprite robotId={r1.id} anim="super" pxPerMeter={pxPerMeter} faceLeft />
        </div>
        <div className="vs-card">
          <div className="vs-player">{cpu ? 'CPU' : 'PLAYER 2'}</div>
          <div className="vs-name">{r1.name}</div>
          <div className="vs-tagline">{r1.tagline}</div>
          <div className="vs-height">{r1.heightCm} cm of fury</div>
        </div>
      </div>
      <div className="vs-bolt" />
      <div className="vs-text">VS</div>
      <div className="vs-stage">📍 {stage.name}{stage.badge ? ` · ${stage.badge}` : ''}</div>
    </div>
  );
}
