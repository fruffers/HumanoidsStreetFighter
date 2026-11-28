import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { PLAYER_COLORS, isMultiMode, type GameMode } from '../../core/types';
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

/** Xbox-style pads (and PlayStation, by position). */
const XBOX: Hint[] = [
  [['Stick', 'D-pad'], 'Move'],
  [['Y'], 'Jump'],
  [['Y', 'Y'], 'Double jump'],
  [['RB'], 'Sprint'],
  [['LB'], 'Block'],
  [['X'], 'Punch'],
  [['A'], 'Kick'],
  [['X', 'X', 'X'], 'Kombo'],
  [['B'], 'Super'],
];

/**
 * Switch controllers: the buttons work by position, so the letters differ from Xbox
 * (Switch Y is where Xbox X is, B where A is, A where B is, X where Y is).
 */
const SWITCH: Hint[] = [
  [['Stick', 'D-pad'], 'Move'],
  [['X'], 'Jump'],
  [['X', 'X'], 'Double jump'],
  [['R'], 'Sprint'],
  [['L'], 'Block'],
  [['Y'], 'Punch'],
  [['B'], 'Kick'],
  [['Y', 'Y', 'Y'], 'Kombo'],
  [['A'], 'Super'],
];

/** Pad rows are grey when any player may use a pad (lobby modes, 2-player versus). */
const PAD_COLOR = '#8b86a8';

function Row({ hints, label, color, right = false }: { hints: Hint[]; label: string; color: string; right?: boolean }) {
  return (
    <div className={`strip-row${right ? ' strip-row-right' : ''}`} style={{ ['--pc' as string]: color }}>
      <span className="strip-label">{label}</span>
      {hints.map(([keys, action]) => (
        <span key={keys.join('') + action} className="strip-hint">
          {keys.map((k, i) => <kbd key={i}>{k}</kbd>)}
          <span className="strip-action">{action}</span>
        </span>
      ))}
    </div>
  );
}

/** One row each for Xbox and Switch controllers (their button letters differ). */
function PadRows({ color }: { color: string }) {
  return (
    <>
      <Row hints={XBOX} label="🎮 XBOX" color={color} />
      <Row hints={SWITCH} label="🎮 SWITCH" color={color} />
    </>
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
  const [p1, p2] = [PLAYER_COLORS[0].main, PLAYER_COLORS[1].main];
  let rows: ReactNode;
  if (isMultiMode(mode) && !solo) {
    // Lobby modes: players are whoever joined with these devices.
    rows = (
      <>
        <Row hints={P1_KEYS} label="⌨ WASD" color={p1} />
        <Row hints={P2_KEYS} label="⌨ ARROWS" color={p2} right />
        {hasPad && <PadRows color={PAD_COLOR} />}
      </>
    );
  } else if (single) {
    // One player: every keyboard and pad controls them.
    rows = (
      <>
        <Row hints={P1_KEYS} label="YOU" color={p1} />
        <PadRows color={p1} />
      </>
    );
  } else {
    rows = (
      <>
        <Row hints={P1_KEYS} label="P1" color={p1} />
        <Row hints={P2_KEYS} label="P2" color={p2} right />
        {hasPad && <PadRows color={PAD_COLOR} />}
      </>
    );
  }

  // The strip's height depends on the rows and the window width: the health bars below
  // it follow (CSS variable --strip-h on the fight screen), so nothing is covered.
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const screen = el?.parentElement;
    if (!el || !screen) return;
    const update = () => screen.style.setProperty('--strip-h', `${el.offsetHeight}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return <div className="controls-strip" ref={ref}>{rows}</div>;
}
