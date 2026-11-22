import { useEffect, useMemo, useState } from 'react';
import { PLAYER_COLORS, type MatchSetup, type PlayerSlot } from '../../core/types';
import { pick } from '../../core/math';
import { TALLEST_CM, getRobot } from '../../data/robots';
import { getRobotTheme, robotThemeId } from '../../audio/songs';
import { DancingRobot } from '../components/DancingRobot';
import { RobotSprite } from '../components/RobotSprite';
import { useViewport } from '../hooks';
import { useMenuNav, useServices } from '../services';

interface Props {
  setup: MatchSetup;
  winner: PlayerSlot;
  onRematch: () => void;
  onSelect: () => void;
  onTitle: () => void;
}

const LOSER_LINES = ['I… need a reboot.', 'Error 404: victory not found.', 'Ow. My servos.', 'Is it too late to call tech support?', 'Blue screen of… defeat.'];
const BEEP_WORDS = ['BEEP BOOP!', 'BWEEP!', 'BEEP-BEEP!', 'BOOP!', 'WHIRRR-BEEP!', 'BLEEP BLOOP!'];
const SAD_WORDS = ['bwooo...', 'beep... boop.', 'b-b-bzzt...', 'wheeoooww...', '...meep.'];
const CONFETTI = ['#ff4fa3', '#22d3ee', '#ffe14d', '#5ef2b8', '#c4a6ff', '#ff9f43'];

/** Win / lose screen with the victor's victory pose and a cheeky quote. */
export function ResultScreen({ setup, winner, onRematch, onSelect, onTitle }: Props) {
  const { audio } = useServices();
  const { h } = useViewport();
  const [index, setIndex] = useState(0);
  const [beep, setBeep] = useState(0);
  const [sadBeep, setSadBeep] = useState(0);
  const [dancing, setDancing] = useState(false);
  const loser: PlayerSlot = winner === 0 ? 1 : 0;
  const winBot = getRobot(setup.robots[winner]);
  const loseBot = getRobot(setup.robots[loser]);
  const cpu = setup.mode === 'cpu';
  const playerLost = cpu && winner === 1;
  const quote = useMemo(() => pick(winBot.winQuotes), [winBot]);
  const groan = useMemo(() => pick(LOSER_LINES), []);
  const theme = getRobotTheme(winBot.id);
  const headline = cpu ? (playerLost ? 'YOU LOSE…' : 'YOU WIN!') : `PLAYER ${winner + 1} WINS!`;

  useEffect(() => {
    audio.music.stop(0.2);
    audio.sfx.play(playerLost ? 'lose' : 'win');
    // A short robot conversation: 2 or 3 rounds of the winner beeping happily and the
    // loser answering with sad beeps. Every round uses a different phrase.
    const rounds = 2 + Math.floor(Math.random() * 2);
    const first = playerLost ? 2100 : 1000;
    const timers: number[] = [];
    for (let i = 0; i < rounds; i++) {
      const at = first + i * 3800;
      timers.push(window.setTimeout(() => { audio.voice.happy(winBot.voice, i); setBeep((b) => b + 1); }, at));
      timers.push(window.setTimeout(() => { audio.voice.sad(loseBot.voice, i); setSadBeep((b) => b + 1); }, at + 1300));
    }
    // After the jingle, the winner's own theme song kicks in.
    const musicAt = playerLost ? 2300 : 1900;
    const music = window.setTimeout(() => audio.music.play(robotThemeId(winBot.id)), musicAt);
    // ...and the winner starts dancing to it, on the beat.
    const dance = window.setTimeout(() => setDancing(true), musicAt + 120);
    return () => {
      window.clearTimeout(music);
      window.clearTimeout(dance);
      timers.forEach((t) => window.clearTimeout(t));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const items = [
    { label: 'REMATCH!', run: onRematch },
    { label: 'Change Robots', run: onSelect },
    { label: 'Title Screen', run: onTitle },
  ];
  useMenuNav(['any'], (a) => {
    if (a === 'up' || a === 'left' || a === 'down' || a === 'right') {
      setIndex((i) => (i + (a === 'up' || a === 'left' ? items.length - 1 : 1)) % items.length);
      audio.sfx.play('select');
    } else if (a === 'confirm' || a === 'start') {
      audio.sfx.play('confirm');
      items[index].run();
    }
  }, true);

  const pxPerMeter = (h * 0.55) / (TALLEST_CM / 100);
  const confetti = useMemo(() => Array.from({ length: playerLost ? 0 : 60 }, (_, i) => ({
    left: Math.random() * 100, delay: Math.random() * 2.5, dur: 2.5 + Math.random() * 2, color: CONFETTI[i % CONFETTI.length], rot: Math.random() * 360,
  })), [playerLost]);

  return (
    <div className={`screen result-screen ${playerLost ? 'lost' : 'won'}`} style={{ ['--pc' as string]: PLAYER_COLORS[winner].main }}>
      <div className="bg-grid" />
      {confetti.map((c, i) => (
        <span key={i} className="confetti" style={{ left: `${c.left}%`, animationDelay: `${c.delay}s`, animationDuration: `${c.dur}s`, background: c.color, ['--r' as string]: `${c.rot}deg` }} />
      ))}
      <h1 className="result-headline">{headline}</h1>
      <div className="result-stage">
        <div className="result-winner">
          {beep > 0 && <div key={beep} className="beep-bubble" style={{ bottom: (winBot.heightCm / 100) * pxPerMeter + 20 }}>{BEEP_WORDS[beep % BEEP_WORDS.length]}</div>}
          <div className="spotlight" />
          <DancingRobot robotId={winBot.id} bpm={theme?.bpm ?? 125} dancing={dancing} pxPerMeter={pxPerMeter} style={{ left: '50%', bottom: 0, top: 'auto' }} />
        </div>
        <div className="result-loser">
          {sadBeep > 0 && <div key={sadBeep} className="beep-bubble sad" style={{ bottom: (loseBot.heightCm / 100) * pxPerMeter * 0.6 + 20 }}>{SAD_WORDS[sadBeep % SAD_WORDS.length]}</div>}
          <RobotSprite robotId={loseBot.id} anim="lose" pxPerMeter={pxPerMeter * 0.6} faceLeft style={{ left: '50%', bottom: 0, top: 'auto' }} />
          <div className="loser-caption">{loseBot.name}: "{groan}"</div>
        </div>
      </div>
      {theme && (
        <div className="now-playing">
          <span className="np-icon">♪</span> {winBot.name}'s theme: <b>{theme.title}</b> <span className="np-genre">{theme.genre}</span>
        </div>
      )}
      <div className="result-card">
        <div className="result-name">{winBot.name} <span>"{winBot.tagline}"</span></div>
        <div className="speech-bubble">{quote}</div>
      </div>
      <div className="result-menu">
        {items.map((it, i) => (
          <button key={it.label} className={`menu-item ${i === index ? 'active' : ''}`} onMouseEnter={() => setIndex(i)} onClick={() => { audio.sfx.play('confirm'); it.run(); }}>
            {it.label}
          </button>
        ))}
      </div>
    </div>
  );
}
