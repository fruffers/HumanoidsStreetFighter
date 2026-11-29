import { useEffect, useMemo, useRef, useState } from 'react';
import type { Difficulty, GameMode } from '../../core/types';
import { SELECTABLE_ROBOTS, TALLEST_CM } from '../../data/robots';
import { STAGES, stageThumbUrl } from '../../data/stages';
import type { NavAction } from '../../input/MenuNavigator';
import { Logo } from '../components/Logo';
import { RobotSprite } from '../components/RobotSprite';
import { useMusic, useViewport } from '../hooks';
import { useMenuNav, useServices } from '../services';

const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];
const DIFF_LABEL: Record<Difficulty, string> = { easy: 'Easy-peasy', normal: 'Normal', hard: 'Ultra Hard' };
/** Menu index of the CPU LEVEL row above the grid of modes. */
const DIFFICULTY_ROW = -1;

interface Props {
  /** `solo`: the duck modes played by one player (no join lobby). */
  onStart: (mode: GameMode, difficulty: Difficulty, solo?: boolean) => void;
  onControls: () => void;
}

/** Splash + main menu, with the whole roster lined up at true relative heights. */
export function TitleScreen({ onStart, onControls }: Props) {
  const { audio } = useServices();
  const [started, setStarted] = useState(false);
  const [index, setIndex] = useState(0);
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const menuRef = useRef<HTMLDivElement>(null);
  const { w, h } = useViewport();
  useMusic('title');
  // Preload stage thumbnails while the player reads the title screen.
  useEffect(() => {
    for (const s of STAGES) new Image().src = stageThumbUrl(s);
  }, []);

  const lineup = useMemo(() => {
    // V-shaped line-up: tallest at the edges, tiny NAO front and centre.
    // Robots only – the Autodiscovery team are playable but stay off the title screen.
    const sorted = SELECTABLE_ROBOTS.filter((r) => !r.human).sort((a, b) => a.heightCm - b.heightCm);
    const out: typeof sorted = [];
    sorted.forEach((r, i) => (i % 2 === 0 ? out.push(r) : out.unshift(r)));
    return out;
  }, []);
  const pxPerMeter = Math.min((h * 0.34) / (TALLEST_CM / 100), (w * 0.92) / lineup.length / 0.55);

  const items = [
    { label: '1 PLAYER vs CPU', run: () => onStart('cpu', difficulty) },
    { label: '2 PLAYER VERSUS', run: () => onStart('versus', difficulty) },
    { label: '🦆 DUCK WAVES · 1 PLAYER', run: () => onStart('waves', difficulty, true) },
    { label: '🦆 DUCK WAVES · CO-OP', run: () => onStart('waves', difficulty) },
    { label: '🦆 DUCK BOSS · 1 PLAYER', run: () => onStart('boss', difficulty, true) },
    { label: '🦆 DUCK BOSS · CO-OP', run: () => onStart('boss', difficulty) },
    { label: '👑 AMECA ROAST BOSS', run: () => onStart('ameca', difficulty, true) },
    { label: '🤖 GD01 MECH BOSS · 1 PLAYER', run: () => onStart('mech', difficulty, true) },
    { label: '🤖 GD01 MECH BOSS · CO-OP', run: () => onStart('mech', difficulty) },
    { label: '2 vs 2 TEAM BATTLE', run: () => onStart('teams', difficulty) },
    { label: 'CONTROLS & HOW TO PLAY', run: onControls },
  ];

  const changeDifficulty = (step: -1 | 1) => {
    setDifficulty((d) => DIFFICULTIES[Math.max(0, Math.min(2, DIFFICULTIES.indexOf(d) + step))]);
    audio.sfx.play('select');
  };

  /** How many columns the menu grid has right now (it depends on the screen width). */
  const menuColumns = () => {
    const menu = menuRef.current;
    return menu ? Math.max(1, getComputedStyle(menu).gridTemplateColumns.split(' ').filter(Boolean).length) : 1;
  };

  /**
   * Grid navigation (stick, d-pad or keys): up/down move between rows, left/right
   * between columns. Index -1 is the CPU LEVEL row above the grid, where left/right
   * change the difficulty.
   */
  const navigate = (a: 'up' | 'down' | 'left' | 'right') => {
    const n = items.length;
    if (index === DIFFICULTY_ROW) {
      if (a === 'left' || a === 'right') changeDifficulty(a === 'left' ? -1 : 1);
      else if (a === 'down') {
        setIndex(0);
        audio.sfx.play('select');
      }
      return;
    }
    const cols = menuColumns();
    let next = index;
    if (a === 'left') next = (index + n - 1) % n;
    if (a === 'right') next = (index + 1) % n;
    if (a === 'up') next = index - cols >= 0 ? index - cols : DIFFICULTY_ROW;
    // Down from a row above a shorter last row lands on that row's last item.
    if (a === 'down') next = index + cols < n ? index + cols : Math.floor(index / cols) < Math.floor((n - 1) / cols) ? n - 1 : index;
    if (next !== index) {
      setIndex(next);
      audio.sfx.play('select');
    }
  };

  const act = (a: NavAction) => {
    if (!started) {
      if (a === 'confirm' || a === 'start') {
        audio.unlock();
        audio.sfx.play('confirm');
        setStarted(true);
      }
      return;
    }
    if (a === 'up' || a === 'down' || a === 'left' || a === 'right') navigate(a);
    else if ((a === 'confirm' || a === 'start') && index !== DIFFICULTY_ROW) {
      audio.sfx.play('confirm');
      items[index].run();
    } else if (a === 'back') {
      setStarted(false);
    }
  };
  useMenuNav(['any'], act, true);

  return (
    <div className="screen title-screen" onClick={() => !started && act('confirm')}>
      <div className="bg-grid" />
      <div className="bg-glow" />
      <Logo />
      {!started ? (
        <div className="press-start">PRESS START <span className="press-hint">(any key, click or button)</span></div>
      ) : (
        <div className="menu" ref={menuRef}>
          <div
            className={`menu-item difficulty-row ${index === DIFFICULTY_ROW ? 'active' : ''}`}
            onMouseEnter={() => setIndex(DIFFICULTY_ROW)}
            onClick={(e) => e.stopPropagation()}
          >
            CPU LEVEL
            <span className="difficulty">
              <span className="arrow" onClick={() => changeDifficulty(-1)}>◀</span>
              {DIFF_LABEL[difficulty]}
              <span className="arrow" onClick={() => changeDifficulty(1)}>▶</span>
            </span>
          </div>
          {items.map((it, i) => (
            <button
              key={it.label}
              className={`menu-item ${i === index ? 'active' : ''}`}
              onMouseEnter={() => setIndex(i)}
              onClick={(e) => {
                e.stopPropagation();
                audio.sfx.play('confirm');
                it.run();
              }}
            >
              {it.label}
            </button>
          ))}
        </div>
      )}
      <div className="lineup">
        {lineup.map((r, i) => (
          <div key={r.id} className="lineup-slot" style={{ left: `${((i + 0.5) / lineup.length) * 100}%` }}>
            <RobotSprite robotId={r.id} pxPerMeter={pxPerMeter} faceLeft={i > lineup.length / 2} />
            <div className="lineup-label">{r.heightCm}cm</div>
          </div>
        ))}
      </div>
      <div className="footer">Presented by Autodiscovery · Affordable Mobile Robots &amp; Humanoids</div>
    </div>
  );
}
