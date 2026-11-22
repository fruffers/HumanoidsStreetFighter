import { PLAYER_COLORS } from '../../core/types';
import { Logo } from '../components/Logo';
import { useMusic } from '../hooks';
import { useDevices, useFrame, useMenuNav, useServices } from '../services';

const KEY_ROWS: [string, string, string, string][] = [
  ['Move', 'A / D', '← / →', 'D-pad / Left stick'],
  ['Jump (tap again to double jump)', 'W', '↑', 'Up or Y / △'],
  ['Crouch', 'S', '↓', 'Down'],
  ['Punch', 'F', 'Numpad 1 or ,', 'X / □  (or LB)'],
  ['Kick', 'G', 'Numpad 2 or .', 'A / ✕  (or LT)'],
  ['SUPER (when bar is full)', 'H  or  F+G', 'Numpad 3 or /', 'B / ○, RB, RT'],
  ['Pause', 'Esc', 'Numpad Enter', 'Start'],
];

const TIPS = [
  'Double-tap forward to SPRINT. Punch or kick while sprinting for a dash attack!',
  'Press punch or kick repeatedly for 3-hit combos (Straight → Hook → Uppercut).',
  'Down + Punch = rising uppercut (great anti-air). Down + Kick = spinning kick.',
  'Hold BACK (away from your opponent) to block. Blocking still fills your super bar.',
  'Landing hits fills your SUPER bar. Supers are beams, dashes or ground-quakes – jump over quakes!',
  'Taller robots reach further; tiny robots are harder to hit. Every robot is its real-life height.',
  'Press M at any time to toggle sound.',
];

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
            <tr><th /><th style={{ color: PLAYER_COLORS[0].main }}>Player 1 keys</th><th style={{ color: PLAYER_COLORS[1].main }}>Player 2 keys</th><th>Gamepad</th></tr>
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
      </div>
      <button className="back-button" onClick={onBack}>◀ Back (Esc / B)</button>
    </div>
  );
}
