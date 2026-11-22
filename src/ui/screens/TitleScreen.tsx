import { useEffect, useMemo, useState } from 'react';
import type { Difficulty, GameMode } from '../../core/types';
import { ROBOTS, TALLEST_CM } from '../../data/robots';
import { STAGES } from '../../data/stages';
import { warmStageThumbnails } from '../../render/stages/StageArt';
import type { NavAction } from '../../input/MenuNavigator';
import { Logo } from '../components/Logo';
import { RobotSprite } from '../components/RobotSprite';
import { useMusic, useViewport } from '../hooks';
import { useMenuNav, useServices } from '../services';

const DIFFICULTIES: Difficulty[] = ['easy', 'normal', 'hard'];
const DIFF_LABEL: Record<Difficulty, string> = { easy: 'Easy-peasy', normal: 'Normal', hard: 'Ultra Hard' };

interface Props {
  onStart: (mode: GameMode, difficulty: Difficulty) => void;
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
  // Pre-paint stage thumbnails while the player reads the title screen.
  useEffect(() => warmStageThumbnails(STAGES.map((s) => s.id), 480, 270), []);

  const lineup = useMemo(() => {
    // V-shaped line-up: tallest at the edges, tiny NAO front and centre.
    const sorted = [...ROBOTS].sort((a, b) => a.heightCm - b.heightCm);
    const out: typeof sorted = [];
    sorted.forEach((r, i) => (i % 2 === 0 ? out.push(r) : out.unshift(r)));
    return out;
  }, []);
  const pxPerMeter = Math.min((h * 0.34) / (TALLEST_CM / 100), (w * 0.072) / 0.55);

  const items = [
    { label: '1 PLAYER vs CPU', run: () => onStart('cpu', difficulty) },
    { label: '2 PLAYER VERSUS', run: () => onStart('versus', difficulty) },
    { label: 'CONTROLS & HOW TO PLAY', run: onControls },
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
    } else if ((a === 'left' || a === 'right') && index === 0) {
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
              {i === 0 && (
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
