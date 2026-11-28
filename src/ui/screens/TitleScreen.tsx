import { useEffect, useMemo, useState } from 'react';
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

  // `cpu`: the menu item shows the CPU difficulty picker (modes with computer fighters).
  const items = [
    { label: '1 PLAYER vs CPU', cpu: true, run: () => onStart('cpu', difficulty) },
    { label: '2 PLAYER VERSUS', cpu: false, run: () => onStart('versus', difficulty) },
    { label: '🦆 DUCK WAVES · 1 PLAYER', cpu: true, run: () => onStart('waves', difficulty, true) },
    { label: '🦆 DUCK WAVES · CO-OP', cpu: true, run: () => onStart('waves', difficulty) },
    { label: '🦆 DUCK BOSS · 1 PLAYER', cpu: true, run: () => onStart('boss', difficulty, true) },
    { label: '🦆 DUCK BOSS · CO-OP', cpu: true, run: () => onStart('boss', difficulty) },
    { label: '👑 AMECA ROAST BOSS', cpu: true, run: () => onStart('ameca', difficulty, true) },
    { label: '🤖 GD01 MECH BOSS · 1 PLAYER', cpu: true, run: () => onStart('mech', difficulty, true) },
    { label: '🤖 GD01 MECH BOSS · CO-OP', cpu: true, run: () => onStart('mech', difficulty) },
    { label: '2 vs 2 TEAM BATTLE', cpu: true, run: () => onStart('teams', difficulty) },
    { label: 'CONTROLS & HOW TO PLAY', cpu: false, run: onControls },
  ];

  const act = (a: NavAction) => {
    if (!started) {
      if (a === 'confirm' || a === 'start') {
        audio.unlock();
        audio.sfx.play('confirm');
        setStarted(true);
      }
      return;
    }
    if (a === 'up' || a === 'down') {
      setIndex((i) => (i + (a === 'up' ? items.length - 1 : 1)) % items.length);
      audio.sfx.play('select');
    } else if ((a === 'left' || a === 'right') && items[index].cpu) {
      setDifficulty((d) => DIFFICULTIES[Math.max(0, Math.min(2, DIFFICULTIES.indexOf(d) + (a === 'left' ? -1 : 1)))]);
      audio.sfx.play('select');
    } else if (a === 'confirm' || a === 'start') {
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
        <div className="menu">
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
              {it.cpu && i === index && (
                <span className="difficulty" onClick={(e) => e.stopPropagation()}>
                  <span className="arrow" onClick={() => act('left')}>◀</span>
                  {DIFF_LABEL[difficulty]}
                  <span className="arrow" onClick={() => act('right')}>▶</span>
                </span>
              )}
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
