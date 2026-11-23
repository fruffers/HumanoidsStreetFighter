import { PLAYER_COLORS, isMultiMode, type GameMode, type PlayerSlot } from '../../core/types';
import { useDevices } from '../services';

type Hint = [keys: string[], action: string];

const P1_KEYS: Hint[] = [
  [['A', 'D'], 'Move'],
  [['W'], 'Jump'],
  [['Space'], 'Jump'],
  [['W', 'W'], 'Double jump'],
  [['Shift'], 'Sprint'],
  [['Q'], 'Block'],
  [['F'], 'Punch'],
  [['G'], 'Kick'],
  [['F', 'F', 'F'], 'Kombo'],
  [['H'], 'Super'],
];

const P2_KEYS: Hint[] = [
  [['←', '→'], 'Move'],
  [['↑'], 'Jump'],
  [['↑', '↑'], 'Double jump'],
  [['K'], 'Sprint'],
  [['L'], 'Block'],
  [[','], 'Punch'],
  [['.'], 'Kick'],
  [[',', ',', ','], 'Kombo'],
  [['/'], 'Super'],
];

const PAD: Hint[] = [
  [['Stick'], 'Move'],
  [['Y'], 'Jump'],
  [['Y', 'Y'], 'Double jump'],
  [['RB'], 'Sprint'],
  [['LB'], 'Block'],
  [['X'], 'Punch'],
  [['A'], 'Kick'],
  [['X', 'X', 'X'], 'Kombo'],
  [['B'], 'Super'],
];

function Row({ hints, label, slot }: { hints: Hint[]; label: string; slot: PlayerSlot }) {
  return (
    <div className={`strip-row strip-row-${slot}`} style={{ ['--pc' as string]: PLAYER_COLORS[slot].main }}>
      <span className="strip-label">{label}</span>
      {hints.map(([keys, action]) => (
        <span key={keys.join("") + action} className="strip-hint">
          {keys.map((k, i) => <kbd key={i}>{k}</kbd>)}
          <span className="strip-action">{action}</span>
        </span>
      ))}
    </div>
  );
}

/**
 * Always-visible control reminder across the top of the fight screen.
 * `solo`: single-player duck modes use the 1-player layout.
 */
export function ControlsStrip({ mode, solo = false }: { mode: GameMode; solo?: boolean }) {
  const devices = useDevices();
  const hasPad = devices.some((d) => d.kind === 'gamepad');
  const single = mode === 'cpu' || solo;
  if (isMultiMode(mode) && !solo) {
    // Lobby modes: players are whoever joined with these devices.
    return (
      <div className="controls-strip">
        <Row hints={P1_KEYS} label="⌨ WASD" slot={0} />
        <Row hints={P2_KEYS} label="⌨ ARROWS" slot={1} />
        {hasPad && <Row hints={PAD} label="🎮 PAD" slot={2} />}
      </div>
    );
  }
  return (
    <div className="controls-strip">
      <Row hints={P1_KEYS} label={single ? 'YOU' : 'P1'} slot={0} />
      {mode === 'versus' ? <Row hints={P2_KEYS} label="P2" slot={1} /> : <Row hints={PAD} label="🎮 PAD" slot={1} />}
      {mode === 'versus' && hasPad && <Row hints={PAD} label="🎮 PAD" slot={0} />}
    </div>
  );
}
