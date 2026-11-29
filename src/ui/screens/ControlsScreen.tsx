import { useState } from 'react';
import { PLAYER_COLORS } from '../../core/types';
import type { Button } from '../../input/InputTypes';
import { Logo } from '../components/Logo';
import { useMusic } from '../hooks';
import { useDevices, useFrame, useMenuNav, useServices } from '../services';

/** Action, Player 1 keys, Player 2 keys, Xbox (PlayStation) pad, Switch pad – Switch buttons work by position. */
const KEY_ROWS: [string, string, string, string, string][] = [
  ['Move', 'A / D', '← / →', 'Stick or D-pad', 'Stick or D-pad'],
  ['Jump', 'W or Space', '↑', 'Up or Y / △', 'Up or X'],
  ['DOUBLE JUMP (jump again in mid-air)', 'W, W or Space, Space', '↑, ↑', 'Y, Y', 'X, X'],
  ['SPRINT (hold) – or double-tap forward', 'Left Shift', 'K or Numpad 5', 'RB / R1', 'R'],
  ['BLOCK (hold) – or hold back', 'Q', 'L or Numpad 0', 'LB / LT', 'L / ZL'],
  ['Crouch (add left/right to crouch-walk)', 'S (+ A / D)', '↓ (+ ← / →)', 'Down (+ left / right)', 'Down (+ left / right)'],
  ['Punch', 'F', 'Numpad 1 or ,', 'X / □', 'Y'],
  ['Kick', 'G', 'Numpad 2 or .', 'A / ✕', 'B'],
  ['KOMBO (3 quick presses, mix freely)', 'F F F / G G G / F G F', ', , , / . . .', 'X X X / A A A', 'Y Y Y / B B B'],
  ['SUPER (when bar is full)', 'H  or  F+G', 'Numpad 3 or /', 'B / ○, RT', 'A or ZR'],
  ['Pause', 'Esc', 'Numpad Enter', 'Start', '+'],
  ['TITLE SCREEN (in a fight: pauses first, press again to leave)', 'Home', 'Home', 'Guide / PS button', 'Home'],
];

const TIPS = [
  'SPRINT: hold Sprint (or double-tap forward). Sprinting robots run straight through enemies – ducks and bosses too – so you can dash past and hit them from behind.',
  'DODGE: the first moment of every sprint is a dodge – punches, kicks, roasts, shockwaves and charges pass straight through you (WHOOSH!) while your robot flickers. It recharges in a second, so time it: sprint THROUGH the attack.',
  'DASH ATTACK: punch or kick while sprinting to lunge into the blow – it hits 25% harder and sends them flying.',
  'KOMBOS: press punch/kick 3 times quickly. Mix them up for named kombos like "ONE-TWO-BOOT" – the finisher does bonus damage!',
  'BLOCK: hold Block to raise a shield, or just hold back. With the shield up you can still walk (a little slower) and jump – it stays up in the air too. Blocking still fills your super bar. Each blocked hit wears the shield down (watch the thin bar under your health) – it recharges super fast, but a long flurry turns it orange, makes it blink and then GUARD BREAK! Tougher robots have stronger shields.',
  'KNOCKED DOWN? You can still be hit while lying on the floor (up to two follow-ups per knockdown, at reduced damage) – but you are safe while rising back up.',
  'SPEECH BUBBLES: punch or kick Ameca’s roasts to pop them out of the air! Every roast that lands does EMOTIONAL DAMAGE and fills your 💔 meter – fill it and you are EMOTIONALLY DAMAGED, stunned for a moment. It drains again if you stop getting roasted.',
  'COUNTER (PARRY): press Block at the exact moment an enemy’s blow is about to land. You parry it and hit back with a big knockdown – even the giant boss flinches. Holding Block from earlier just blocks; one clean press, no mashing!',
  'AMECA’S ROAST MODE: switch it on with Super (or click) when Ameca is picked. She moves and fights as normal, plus: Super = sarcastic roast, Down + Super = heavy burn (knockdown), full super bar = BRUTAL HONESTY barrage. Each slow speech bubble roasts the robot it’s aimed at and hits hard: jump over it, block it or parry it.',
  'AMECA ROAST BOSS: in Phase 1 she stands her ground and roasts you – then she gets back up, stops talking and fights for real in Phase 2.',
  'THE MOON: very low gravity – huge, slow, floaty jumps. Mind your head on the sky!',
  'DOUBLE JUMP: press jump again in mid-air. Down + Punch = uppercut anti-air. Down + Kick = spinning kick.',
  'Landing hits fills your SUPER bar. Supers are beams, dashes or ground-quakes – jump over quakes!',
  'Taller robots reach further; tiny robots are harder to hit. Every robot is its real-life height.',
  'DUCK WAVES & DUCK BOSS come in 1 PLAYER (any keyboard or pad) and CO-OP versions. In CO-OP and 2v2, each keyboard half (WASD / arrows) and each gamepad presses PUNCH in the lobby to join – up to 4 players. In co-op, Super adds a CPU buddy.',
  'GIANT MICRODUCK: normal hits barely make it flinch – land kombos and supers, block its slow swings and JUMP over its stomp shockwaves!',
  'Press M at any time to toggle sound, and O to turn the coloured outlines around the robots on or off (or use the corner buttons).',
];

const TESTED: [Button, string][] = [['left', '◀'], ['right', '▶'], ['up', '▲'], ['down', '▼'], ['punch', 'PUNCH'], ['kick', 'KICK'], ['block', 'BLOCK'], ['sprint', 'SPRINT'], ['super', 'SUPER'], ['home', 'HOME']];

/**
 * Live controller tester: for every gamepad, what the game reads right now (lit up) and
 * the raw values the browser reports – handy when a controller doesn't behave.
 */
function ControllerTester() {
  const { input } = useServices();
  const [readings, setReadings] = useState(() => input.gamepadReadings());
  useFrame(() => setReadings(input.gamepadReadings()));
  if (!readings.length) return <p className="hint">Controller tester: no gamepad found yet – press any button on it.</p>;
  return (
    <div className="pad-tester">
      {readings.map(({ raw, reads }) => (
        <div key={raw.id} className="pad-test">
          <div className="pad-test-name">🎮 {raw.name.replace(/\(.*?\)/g, '').trim() || 'Controller'} <span className="pad-layout">{raw.mapping === 'standard' ? 'standard layout' : 'generic layout'}</span></div>
          <div className="pad-pills">{TESTED.map(([b, label]) => <span key={b} className={`pad-pill${reads[b] ? ' on' : ''}`}>{label}</span>)}</div>
          <div className="pad-raw">Sticks/axes: {raw.axes.map((v, i) => <span key={i} className={raw.hatAxis === i ? 'hat' : raw.ignoredAxes.includes(i) ? 'ignored' : ''}>{v.toFixed(2)}{Math.abs(raw.rests[i]) >= 0.05 && <small> (rests {raw.rests[i].toFixed(2)})</small>}</span>)} · Buttons held: {raw.buttons.length ? raw.buttons.join(', ') : 'none'}</div>
        </div>
      ))}
    </div>
  );
}

/** Controls reference plus controller-to-player assignment. */
export function ControlsScreen({ onBack }: { onBack: () => void }) {
  const { input, audio } = useServices();
  const devices = useDevices();
  useMusic('select');

  useMenuNav(['any'], (a) => {
    if (a === 'back') {
      audio.sfx.play('back');
      onBack();
    }
  }, true);

  // Each controller moves itself between player 1 and player 2 with left/right.
  useFrame(() => {
    for (const d of input.listDevices()) {
      if (d.kind !== 'gamepad') continue;
      const f = input.device(d.id);
      if (f.pressed.left && d.slot !== 0) {
        input.setSlot(d.id, 0);
        audio.sfx.play('select');
      }
      if (f.pressed.right && d.slot !== 1) {
        input.setSlot(d.id, 1);
        audio.sfx.play('select');
      }
    }
  });

  return (
    <div className="screen controls-screen">
      <div className="bg-grid" />
      <Logo small />
      <div className="panel controls-panel">
        <h2>Controls</h2>
        <table className="controls-table">
          <thead>
            <tr><th /><th style={{ color: PLAYER_COLORS[0].main }}>Player 1 keys</th><th style={{ color: PLAYER_COLORS[1].main }}>Player 2 keys</th><th>Xbox (PlayStation)</th><th>Switch</th></tr>
          </thead>
          <tbody>
            {KEY_ROWS.map((r) => (
              <tr key={r[0]}>{r.map((c, i) => (i === 0 ? <th key={i}>{c}</th> : <td key={i}><kbd>{c}</kbd></td>))}</tr>
            ))}
          </tbody>
        </table>
        <ul className="tips">{TIPS.map((t) => <li key={t}>{t}</li>)}</ul>
      </div>
      <div className="panel devices-panel">
        <h2>Controllers</h2>
        <p className="hint">Press ◀ / ▶ on a gamepad to move it between players. Gamepads not showing? Press any button on them.</p>
        <div className="device-columns">
          {[0, 1].map((slot) => (
            <div key={slot} className="device-column" style={{ borderColor: PLAYER_COLORS[slot as 0 | 1].main }}>
              <div className="device-column-title" style={{ background: PLAYER_COLORS[slot as 0 | 1].main }}>PLAYER {slot + 1}</div>
              {devices.filter((d) => d.slot === slot).map((d) => (
                <div key={d.id} className="device-chip">
                  {d.kind === 'gamepad' ? '🎮' : '⌨️'} {d.label}
                  {d.kind === 'gamepad' && (
                    <button className="swap" onClick={() => input.setSlot(d.id, slot === 0 ? 1 : 0)}>{slot === 0 ? '▶' : '◀'}</button>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
        <p className="hint">In 1-player mode every keyboard and gamepad controls Player 1.</p>
        <h2>Controller tester</h2>
        <p className="hint">Move the stick or d-pad and press buttons – the game's reading lights up below.</p>
        <ControllerTester />
      </div>
      <button className="back-button" onClick={onBack}>◀ Back (Esc / B)</button>
    </div>
  );
}
