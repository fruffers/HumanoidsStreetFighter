import { forwardRef, useImperativeHandle, useRef } from 'react';
import { TEAMS } from '../../core/types';
import { GAME } from '../../game/config';
import type { Fighter } from '../../game/Fighter';
import type { FightSimulation } from '../../game/FightSimulation';
import { Portrait } from './RobotSprite';

export interface HudHandle {
  update(sim: FightSimulation, dt: number): void;
}

interface SideRefs {
  root: HTMLDivElement | null;
  health: HTMLDivElement | null;
  lag: HTMLDivElement | null;
  meter: HTMLDivElement | null;
  meterBox: HTMLDivElement | null;
  pips: HTMLElement | null;
  shield: HTMLDivElement | null;
  emotion: HTMLDivElement | null;
}

const emptyRefs = (): SideRefs => ({ root: null, health: null, lag: null, meter: null, meterBox: null, pips: null, shield: null, emotion: null });

/** Emotional damage meter (fights with a Roast-Mode Ameca): fills with roasts, full = stunned. */
function EmotionBar({ refs }: { refs: SideRefs }) {
  return (
    <div className="emotion-bar" title="Emotional damage – full means stunned">
      <span className="emotion-icon">💔</span>
      <div className="emotion-frame"><div className="emotion-fill" ref={(el) => { refs.emotion = el; }} /></div>
    </div>
  );
}

/** Thin guard-shield gauge: drains as blocks wear the shield down, flashes when it breaks. */
function ShieldBar({ refs }: { refs: SideRefs }) {
  return (
    <div className="shield-bar" title="Guard shield">
      <div className="shield-fill" ref={(el) => { refs.shield = el; }} />
    </div>
  );
}

/** Big classic 1v1 health bar with its super meter in the bottom corner. */
function Side({ fighter, side, refs, showEmotion }: { fighter: Fighter; side: 0 | 1; refs: SideRefs; showEmotion: boolean }) {
  const c = fighter.colors;
  const r = fighter.robot;
  return (
    <div className={`hud-side hud-side-${side}`} style={{ ['--pc' as string]: c.main, ['--pg' as string]: c.glow }}>
      <div className="hud-portrait"><Portrait robotId={r.id} size={64} faceLeft={side === 1} /></div>
      <div className="hud-bars">
        <div className="hud-name"><span className="hud-player">{fighter.label}</span> {r.name}{fighter.roast ? ' 🎤' : ''}</div>
        <div className="health-frame">
          <div className="health-lag" ref={(el) => { refs.lag = el; }} />
          <div className="health-fill" ref={(el) => { refs.health = el; }} />
          <div className="health-shine" />
        </div>
        <ShieldBar refs={refs} />
        {showEmotion && <EmotionBar refs={refs} />}
        <div className="hud-pips" ref={(el) => { refs.pips = el; }}>
          {Array.from({ length: GAME.roundsToWin }, (_, i) => <span key={i} className="pip-star">★</span>)}
        </div>
      </div>
      <div className="super-box" ref={(el) => { refs.meterBox = el; }}>
        <div className="super-label">SUPER · {fighter.roast ? 'Brutal Honesty' : r.superName}</div>
        <div className="super-frame"><div className="super-fill" ref={(el) => { refs.meter = el; }} /></div>
      </div>
    </div>
  );
}

/** Compact card for team / co-op fights: name, health and super meter together. */
function Card({ fighter, side, refs, showEmotion }: { fighter: Fighter; side: 0 | 1; refs: SideRefs; showEmotion: boolean }) {
  const c = fighter.colors;
  const r = fighter.robot;
  return (
    <div className={`hud-card hud-card-${side}`} ref={(el) => { refs.root = el; }} style={{ ['--pc' as string]: c.main, ['--pg' as string]: c.glow }}>
      <div className="hud-card-portrait"><Portrait robotId={r.id} size={44} faceLeft={side === 1} /></div>
      <div className="hud-card-bars">
        <div className="hud-card-name"><span className="hud-player">{fighter.label}</span> {r.name}{fighter.roast ? ' 🎤' : ''}</div>
        <div className="health-frame small">
          <div className="health-lag" ref={(el) => { refs.lag = el; }} />
          <div className="health-fill" ref={(el) => { refs.health = el; }} />
        </div>
        <ShieldBar refs={refs} />
        {showEmotion && <EmotionBar refs={refs} />}
        <div className="card-meter" ref={(el) => { refs.meterBox = el; }}>
          <div className="card-meter-fill" ref={(el) => { refs.meter = el; }} />
        </div>
      </div>
    </div>
  );
}

/**
 * Health bars, super bars, round stars, timer, wave status and the boss bar.
 * Updated imperatively each frame (no React re-render).
 */
export const Hud = forwardRef<HudHandle, { sim: FightSimulation }>(function Hud({ sim }, ref) {
  // The fighters on the HUD are the ones there at the start (wave ducks don't get a card).
  const shown = useRef(sim.fighters.slice());
  const refs = useRef(new Map<number, SideRefs>(shown.current.map((f) => [f.slot, emptyRefs()])));
  const lag = useRef(new Map<number, number>());
  const timer = useRef<HTMLDivElement | null>(null);
  const status = useRef<HTMLDivElement | null>(null);
  const bossBox = useRef<HTMLDivElement | null>(null);
  const bossFill = useRef<HTMLDivElement | null>(null);
  const bossLag = useRef<HTMLDivElement | null>(null);
  const bossLagValue = useRef(1);
  const bossName = useRef<HTMLDivElement | null>(null);

  const setBar = (fill: HTMLDivElement | null, lagEl: HTMLDivElement | null, hp: number, lagValue: number) => {
    if (fill) {
      fill.style.transform = `scaleX(${Math.max(0.001, hp)})`;
      fill.classList.toggle('danger', hp < 0.25);
    }
    if (lagEl) lagEl.style.transform = `scaleX(${Math.max(0.001, lagValue)})`;
  };
  const stepLag = (current: number, hp: number, dt: number) => (hp >= current ? hp : Math.max(hp, current - dt * 0.35));

  useImperativeHandle(ref, () => ({
    update(s: FightSimulation, dt: number) {
      for (const f of shown.current) {
        const r = refs.current.get(f.slot);
        if (!r) continue;
        const hp = f.healthFraction;
        const l = stepLag(lag.current.get(f.slot) ?? 1, hp, dt);
        lag.current.set(f.slot, l);
        setBar(r.health, r.lag, hp, l);
        // Never exactly 0: a degenerate scale forces an expensive HUD repaint when it first grows.
        if (r.meter) r.meter.style.transform = `scaleX(${Math.max(0.001, f.meter / GAME.maxMeter)})`;
        if (r.meterBox) r.meterBox.classList.toggle('full', f.meter >= GAME.maxMeter);
        if (r.pips) Array.from(r.pips.children).forEach((p, k) => p.classList.toggle('won', k < f.roundWins));
        if (r.root) r.root.classList.toggle('down', f.health <= 0);
        if (r.shield) {
          r.shield.style.transform = `scaleX(${Math.max(0.001, f.shieldFraction)})`;
          r.shield.classList.toggle('weak', f.shieldFraction < 0.35);
          r.shield.parentElement?.classList.toggle('broken', f.guardBroken);
        }
        if (r.emotion) {
          r.emotion.style.transform = `scaleX(${Math.max(0.001, f.emotionalFraction)})`;
          r.emotion.parentElement?.parentElement?.classList.toggle('dazed', f.state === 'dazed');
        }
      }
      const rules = s.rules;
      if (timer.current && rules.timer !== null) {
        const t = Math.ceil(rules.timer);
        const txt = String(t);
        if (timer.current.textContent !== txt) timer.current.textContent = txt;
        timer.current.classList.toggle('hurry', t <= 10);
      }
      if (status.current) {
        const txt = rules.status ?? '';
        if (status.current.textContent !== txt) status.current.textContent = txt;
      }
      const boss = rules.boss;
      if (bossBox.current) {
        bossBox.current.classList.toggle('show', !!boss);
        if (boss) {
          const title = rules.bossTitle ?? boss.robot.name.toUpperCase();
          if (bossName.current && bossName.current.textContent !== title) bossName.current.textContent = title;
          const hp = boss.healthFraction;
          bossLagValue.current = stepLag(bossLagValue.current, hp, dt);
          setBar(bossFill.current, bossLag.current, hp, bossLagValue.current);
        }
      }
    },
  }));

  const fighters = shown.current;
  // The emotional damage meter only matters when a Roast-Mode Ameca is fighting.
  const showEmotion = sim.fighters.some((f) => f.roast);
  const coop = sim.rules.timer === null;

  // Classic 1v1.
  if (fighters.length === 2 && !coop) {
    const [a, b] = fighters;
    return (
      <div className="hud">
        <Side fighter={a} side={0} refs={refs.current.get(a.slot)!} showEmotion={showEmotion} />
        <div className="hud-timer"><div ref={timer}>{GAME.roundTime}</div></div>
        <Side fighter={b} side={1} refs={refs.current.get(b.slot)!} showEmotion={showEmotion} />
      </div>
    );
  }

  const team = (t: number) => fighters.filter((f) => f.team === t);
  const column = (t: number, side: 0 | 1) => (
    <div className={`hud-team hud-team-${side}`}>
      {!coop && (
        <div className="hud-team-name" style={{ color: TEAMS[t]?.color }}>
          {TEAMS[t]?.name}
          <span className="hud-pips" ref={(el) => { const lead = team(t)[0]; if (lead) refs.current.get(lead.slot)!.pips = el; }}>
            {Array.from({ length: GAME.roundsToWin }, (_, i) => <span key={i} className="pip-star">★</span>)}
          </span>
        </div>
      )}
      {team(t).map((f) => <Card key={f.slot} fighter={f} side={side} refs={refs.current.get(f.slot)!} showEmotion={showEmotion} />)}
    </div>
  );

  return (
    <div className={`hud hud-multi ${coop ? 'hud-coop' : ''}`}>
      {column(0, 0)}
      {coop ? (
        <div className="hud-status" ref={status} />
      ) : (
        <div className="hud-timer"><div ref={timer}>{GAME.roundTime}</div></div>
      )}
      {coop ? <div /> : column(1, 1)}
      {coop && (
        <div className="boss-bar" ref={bossBox}>
          <div className="boss-name" ref={bossName} />
          <div className="health-frame boss">
            <div className="health-lag" ref={bossLag} />
            <div className="health-fill" ref={bossFill} />
            <div className="health-shine" />
          </div>
        </div>
      )}
    </div>
  );
});
