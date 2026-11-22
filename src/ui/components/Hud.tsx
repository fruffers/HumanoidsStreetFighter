import { forwardRef, useImperativeHandle, useRef } from 'react';
import { PLAYER_COLORS, type PlayerSlot } from '../../core/types';
import { GAME } from '../../game/config';
import type { FightSimulation } from '../../game/FightSimulation';
import { Portrait } from './RobotSprite';

export interface HudHandle {
  update(sim: FightSimulation, dt: number): void;
}

interface SideRefs {
  health: HTMLDivElement | null;
  lag: HTMLDivElement | null;
  meter: HTMLDivElement | null;
  meterBox: HTMLDivElement | null;
  pips: HTMLDivElement | null;
}

function Side({ slot, name, robotId, superName, label, refs }: { slot: PlayerSlot; name: string; robotId: string; superName: string; label: string; refs: SideRefs }) {
  const c = PLAYER_COLORS[slot];
  return (
    <div className={`hud-side hud-side-${slot}`} style={{ ['--pc' as string]: c.main, ['--pg' as string]: c.glow }}>
      <div className="hud-portrait"><Portrait robotId={robotId} size={64} faceLeft={slot === 1} /></div>
      <div className="hud-bars">
        <div className="hud-name"><span className="hud-player">{label}</span> {name}</div>
        <div className="health-frame">
          <div className="health-lag" ref={(el) => { refs.lag = el; }} />
          <div className="health-fill" ref={(el) => { refs.health = el; }} />
          <div className="health-shine" />
        </div>
        <div className="hud-pips" ref={(el) => { refs.pips = el; }}>
          {Array.from({ length: GAME.roundsToWin }, (_, i) => <span key={i} className="pip-star">★</span>)}
        </div>
      </div>
      <div className="super-box" ref={(el) => { refs.meterBox = el; }}>
        <div className="super-label">SUPER · {superName}</div>
        <div className="super-frame"><div className="super-fill" ref={(el) => { refs.meter = el; }} /></div>
      </div>
    </div>
  );
}

/** Health bars, super bars, round stars and timer. Updated imperatively each frame (no React re-render). */
export const Hud = forwardRef<HudHandle, { sim: FightSimulation; labels: [string, string] }>(function Hud({ sim, labels }, ref) {
  const sides = useRef<[SideRefs, SideRefs]>([
    { health: null, lag: null, meter: null, meterBox: null, pips: null },
    { health: null, lag: null, meter: null, meterBox: null, pips: null },
  ]);
  const timer = useRef<HTMLDivElement | null>(null);
  const lag = useRef([1, 1]);

  useImperativeHandle(ref, () => ({
    update(s: FightSimulation, dt: number) {
      s.fighters.forEach((f, i) => {
        const r = sides.current[i];
        const hp = f.healthFraction;
        if (hp >= lag.current[i]) lag.current[i] = hp;
        else lag.current[i] = Math.max(hp, lag.current[i] - dt * 0.35);
        if (r.health) {
          r.health.style.transform = `scaleX(${Math.max(0.001, hp)})`;
          r.health.classList.toggle('danger', hp < 0.25);
        }
        if (r.lag) r.lag.style.transform = `scaleX(${Math.max(0.001, lag.current[i])})`;
        // Never exactly 0: a degenerate scale forces an expensive HUD repaint when it first grows.
        if (r.meter) r.meter.style.transform = `scaleX(${Math.max(0.001, f.meter / GAME.maxMeter)})`;
        if (r.meterBox) r.meterBox.classList.toggle('full', f.meter >= GAME.maxMeter);
        if (r.pips) Array.from(r.pips.children).forEach((p, k) => p.classList.toggle('won', k < f.roundWins));
      });
      if (timer.current) {
        const t = Math.ceil(s.director.timer);
        const txt = String(t);
        if (timer.current.textContent !== txt) timer.current.textContent = txt;
        timer.current.classList.toggle('hurry', t <= 10);
      }
    },
  }));

  const [a, b] = sim.fighters;
  return (
    <div className="hud">
      <Side slot={0} name={a.robot.name} robotId={a.robot.id} superName={a.robot.superName} label={labels[0]} refs={sides.current[0]} />
      <div className="hud-timer"><div ref={timer}>{GAME.roundTime}</div></div>
      <Side slot={1} name={b.robot.name} robotId={b.robot.id} superName={b.robot.superName} label={labels[1]} refs={sides.current[1]} />
    </div>
  );
});
