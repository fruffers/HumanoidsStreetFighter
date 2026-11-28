import { useEffect, useRef, useState } from 'react';
import { PLAYER_COLORS, type GameMode, type PlayerSlot } from '../../core/types';
import { pick } from '../../core/math';
import { BOSS_ROBOT_ID, DUCK_ROBOT_ID, MECH_BOSS_ID, SELECTABLE_ROBOTS, TALLEST_CM, getRobot } from '../../data/robots';
import type { NavAction } from '../../input/MenuNavigator';
import { getRobotTheme } from '../../audio/songs';
import { deriveStats } from '../../game/FighterStats';
import { Portrait, RobotSprite } from '../components/RobotSprite';
import { RoastToggle } from '../components/RoastToggle';
import { AMECA_ID } from '../matchFactory';
import { useMusic, useViewport } from '../hooks';
import { useAmecaRoast, useFrame, useMenuNav, useServices, type NavSource } from '../services';

const COLS = 7;
const RANDOM = 'random';
const TILES = [...SELECTABLE_ROBOTS.map((r) => r.id), RANDOM];

interface Props {
  mode: GameMode;
  /** Single-player duck waves / boss: pick just your own robot. */
  solo?: boolean;
  initial: [string, string];
  onBack: () => void;
  onDone: (robots: [string, string]) => void;
}

function StatBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="stat">
      <span className="stat-label">{label}</span>
      <span className="stat-pips">
        {[1, 2, 3, 4, 5].map((i) => <span key={i} className={`pip ${i <= value ? 'on' : ''}`} />)}
      </span>
    </div>
  );
}

function Preview({ robotId, slot, label, locked, pxPerMeter, height, roastToggle = true }: { robotId: string; slot: PlayerSlot; label: string; locked: boolean; pxPerMeter: number; height: number; roastToggle?: boolean }) {
  const isRandom = robotId === RANDOM;
  const r = isRandom ? null : getRobot(robotId);
  const roastOn = useAmecaRoast() && roastToggle;
  const color = PLAYER_COLORS[slot].main;
  return (
    <div className={`preview preview-${slot} ${locked ? 'locked' : ''}`} style={{ ['--pc' as string]: color }}>
      <div className="preview-tag" style={{ background: color }}>{label}</div>
      <div className="preview-stage" style={{ height }}>
        <div className="ruler">
          {[50, 100, 150].map((cm) => (
            <div key={cm} className="ruler-mark" style={{ bottom: (cm / 100) * pxPerMeter }}>{cm}cm</div>
          ))}
        </div>
        <div className="human-silhouette" style={{ height: 1.75 * pxPerMeter, width: 0.5 * pxPerMeter }} title="Average human (175cm) for scale" />
        {r ? (
          <RobotSprite key={r.id + locked} robotId={r.id} anim={locked ? 'win' : 'idle'} pxPerMeter={pxPerMeter} faceLeft={slot === 1} style={{ left: '58%', bottom: 0, top: 'auto' }} />
        ) : (
          <div className="random-big">?</div>
        )}
      </div>
      {r ? (
        <div className="preview-info">
          <div className="robot-name">{r.name}</div>
          <div className="robot-maker">{r.maker} · {r.heightCm}cm</div>
          <div className="robot-tagline">"{r.tagline}"</div>
          <div className="stats">
            <StatBar label="POWER" value={r.stats.power} />
            <StatBar label="SPEED" value={r.stats.speed} />
            <StatBar label="JUMP" value={r.stats.jump} />
            <StatBar label="TOUGH" value={r.stats.defense} />
            {/* Shield strength: 4..7 blocked hits shown as 2..5 pips. */}
            <StatBar label="SHIELD" value={deriveStats(r).shieldHits - 2} />
          </div>
          <div className="robot-bio">{r.bio}</div>
          <div className="robot-super">SUPER: <b>{roastOn && r.id === AMECA_ID ? 'Brutal Honesty (roast barrage)' : r.superName}</b></div>
          {getRobotTheme(r.id) && <div className="robot-super">♪ THEME: <b>{getRobotTheme(r.id)!.title}</b> ({getRobotTheme(r.id)!.genre})</div>}
          {r.soldByAutodiscovery && <div className="ad-badge">★ Available from Autodiscovery</div>}
          {roastToggle && r.id === AMECA_ID && <RoastToggle />}
        </div>
      ) : (
        <div className="preview-info"><div className="robot-name">Random!</div><div className="robot-tagline">"Feeling lucky, punk?"</div></div>
      )}
    </div>
  );
}

/**
 * Each player picks a fighter. In 1P mode player 1 also picks the CPU's robot;
 * in single-player duck modes only your own robot is picked (the enemy is shown).
 */
export function CharacterSelectScreen({ mode, solo = false, initial, onBack, onDone }: Props) {
  const { audio, input, settings } = useServices();
  const single = mode === 'cpu' || solo;
  const enemyId = mode === 'ameca' ? AMECA_ID : mode === 'mech' ? MECH_BOSS_ID : mode === 'boss' ? BOSS_ROBOT_ID : DUCK_ROBOT_ID;
  const [cursor, setCursor] = useState<[number, number]>([TILES.indexOf(initial[0]), TILES.indexOf(initial[1])]);
  const [locked, setLocked] = useState<[string | null, string | null]>([null, null]);
  const doneRef = useRef(false);
  const { w, h } = useViewport();
  useMusic('select');

  // Which cursor the single player is currently steering.
  const active: PlayerSlot = single && !solo && locked[0] ? 1 : 0;

  useEffect(() => {
    if (locked[0] && (solo || locked[1]) && !doneRef.current) {
      doneRef.current = true;
      const t = window.setTimeout(() => onDone([locked[0]!, locked[1] ?? locked[0]!]), 900);
      return () => window.clearTimeout(t);
    }
  }, [locked, onDone, solo]);

  const move = (slot: PlayerSlot, a: NavAction) => {
    setCursor((c) => {
      const n = [...c] as [number, number];
      let i = n[slot];
      const row = Math.floor(i / COLS);
      const col = i % COLS;
      const rows = Math.ceil(TILES.length / COLS);
      if (a === 'left') i = row * COLS + ((col + COLS - 1) % COLS);
      if (a === 'right') i = row * COLS + ((col + 1) % COLS);
      if (a === 'up') i = ((row + rows - 1) % rows) * COLS + col;
      if (a === 'down') i = ((row + 1) % rows) * COLS + col;
      n[slot] = Math.min(i, TILES.length - 1);
      return n;
    });
    audio.sfx.play('select');
  };

  const confirm = (slot: PlayerSlot, tileIndex = cursor[slot]) => {
    if (locked[slot]) return;
    let id = TILES[tileIndex];
    if (id === RANDOM) id = pick(SELECTABLE_ROBOTS).id;
    audio.sfx.play('confirm');
    setLocked((l) => {
      const n = [...l] as [string | null, string | null];
      n[slot] = id;
      return n;
    });
  };

  const back = (slot: PlayerSlot) => {
    audio.sfx.play('back');
    if (locked[slot]) {
      setLocked((l) => {
        const n = [...l] as [string | null, string | null];
        n[slot] = null;
        return n;
      });
    } else if (single && slot === 1) {
      setLocked([null, null]);
    } else {
      onBack();
    }
  };

  const sources: NavSource[] = single ? ['any'] : [0, 1];
  useMenuNav(sources, (a, src) => {
    if (doneRef.current) return;
    const slot: PlayerSlot = src === 'any' ? active : src;
    if (a === 'back') return back(slot);
    if (locked[slot]) return;
    if (a === 'confirm' || a === 'start') confirm(slot);
    else if (a === 'up' || a === 'down' || a === 'left' || a === 'right') move(slot, a);
  }, single);

  const previewH = Math.min(h * 0.42, 420);
  const pxPerMeter = (previewH * 0.92) / (TALLEST_CM / 100);
  const tileSize = Math.max(56, Math.min(92, (w * 0.42) / COLS - 10));

  // Super (H / slash / B) switches Ameca's Roast Mode while she is on screen.
  useFrame(() => {
    if (!input.any().pressed.super || doneRef.current) return;
    if (shown(0) === AMECA_ID || (!solo && shown(1) === AMECA_ID)) {
      settings.setAmecaRoast(!settings.amecaRoast);
      audio.sfx.play('select');
    }
  });

  const label = (slot: PlayerSlot) => (slot === 0 ? (single ? 'YOU' : 'PLAYER 1') : single ? 'CPU' : 'PLAYER 2');
  const shown = (slot: PlayerSlot) => locked[slot] ?? TILES[cursor[slot]];

  return (
    <div className="screen select-screen">
      <div className="bg-grid" />
      <h1 className="screen-title">CHOOSE YOUR FIGHTER!</h1>
      <div className="select-instructions">
        {solo ? (mode === 'ameca' ? 'Pick your fighter – Ameca is ready to roast you!' : mode === 'mech' ? 'Pick your fighter – the mech is powering up!' : 'Pick your fighter – the ducks are waiting!') : single ? (active === 0 ? 'Pick your fighter' : 'Now pick your opponent!') : 'Both players: pick a fighter'} · Confirm: F / Enter / A · Back: Esc / B
      </div>
      <div className="select-layout">
        <Preview robotId={shown(0)} slot={0} label={label(0)} locked={!!locked[0]} pxPerMeter={pxPerMeter} height={previewH} />
        <div className="grid" style={{ gridTemplateColumns: `repeat(${COLS}, ${tileSize}px)` }}>
          {TILES.map((id, i) => {
            const c0 = cursor[0] === i && (!single || active === 0 || !!locked[0]);
            const c1 = !solo && cursor[1] === i && (!single || active === 1);
            const r = id === RANDOM ? null : getRobot(id);
            return (
              <button
                key={id}
                className={`tile ${c0 ? 'cur0' : ''} ${c1 ? 'cur1' : ''}`}
                style={{ width: tileSize, height: tileSize, ['--accent' as string]: r?.accent ?? '#ffffff' }}
                onMouseEnter={() => {
                  const slot = single ? active : 0;
                  if (!locked[slot]) setCursor((c) => (slot === 0 ? [i, c[1]] : [c[0], i]));
                }}
                onClick={() => {
                  const slot = single ? active : locked[0] ? 1 : 0;
                  setCursor((c) => (slot === 0 ? [i, c[1]] : [c[0], i]));
                  confirm(slot, i);
                }}
              >
                {r ? <Portrait robotId={id} size={tileSize - 8} /> : <span className="tile-random">?</span>}
                {r?.soldByAutodiscovery && <span className="tile-star">★</span>}
                {c0 && <span className="cursor-tag tag0">{single ? '1P' : 'P1'}</span>}
                {c1 && <span className="cursor-tag tag1">{single ? 'CPU' : 'P2'}</span>}
              </button>
            );
          })}
          <div className="grid-legend">★ = sold by Autodiscovery</div>
        </div>
        {solo ? (
          // The giant boss is far too tall for the ruler – shrink it to fit the panel.
          <Preview roastToggle={false} robotId={enemyId} slot={1} label={mode === 'waves' ? 'THE ENEMY' : 'THE BOSS'} locked={false} pxPerMeter={Math.min(pxPerMeter, (previewH * 0.92) / (getRobot(enemyId).heightCm / 100))} height={previewH} />
        ) : (
          <Preview robotId={shown(1)} slot={1} label={label(1)} locked={!!locked[1]} pxPerMeter={pxPerMeter} height={previewH} />
        )}
      </div>
    </div>
  );
}
