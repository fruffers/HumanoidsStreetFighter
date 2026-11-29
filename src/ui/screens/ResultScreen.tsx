import { useEffect, useMemo, useState } from 'react';
import { ENEMY_COLORS, PLAYER_COLORS, TEAMS, isCoopMode, type MatchSetup } from '../../core/types';
import { pick } from '../../core/math';
import { BOSS_ROBOT_ID, MECH_BOSS_ID, TALLEST_CM, getRobot, type RobotDefinition } from '../../data/robots';
import { getRobotTheme, robotThemeId } from '../../audio/songs';
import { DancingRobot } from '../components/DancingRobot';
import { RobotSprite } from '../components/RobotSprite';
import { useViewport } from '../hooks';
import { seatsOf } from '../matchFactory';
import { useMenuNav, useServices } from '../services';

interface Props {
  setup: MatchSetup;
  /** Winning team. */
  winner: number;
  onRematch: () => void;
  onSelect: () => void;
  onTitle: () => void;
}

interface Standee { robot: RobotDefinition; color: string }

const LOSER_LINES = ['I… need a reboot.', 'Error 404: victory not found.', 'Ow. My servos.', 'Is it too late to call tech support?', 'Blue screen of… defeat.'];
const DUCK_LOSER_LINES = ['Beaten by a duck. A DUCK.', 'I\'ll never feed the ducks again.', 'Quack… quack… (shutting down)', 'Note to self: ducks bite.'];
const MECH_LOSER_LINES = ['Squashed by half a tonne of steel.', 'That pilot was REALLY good.', 'Note to self: never fight a mech.', 'I need a bigger robot.'];
const ROASTED_LINES = ['That roast was… accurate.', 'I need a hug. And a reboot.', 'Words DO hurt, actually.', 'I’ll think of a comeback tomorrow.'];
const BEEP_WORDS = ['BEEP BOOP!', 'BWEEP!', 'BEEP-BEEP!', 'BOOP!', 'WHIRRR-BEEP!', 'BLEEP BLOOP!'];
const SAD_WORDS = ['bwooo...', 'beep... boop.', 'b-b-bzzt...', 'wheeoooww...', '...meep.'];
const CONFETTI = ['#ff4fa3', '#22d3ee', '#ffe14d', '#5ef2b8', '#c4a6ff', '#ff9f43'];

/** Works out who won, who lost and what to shout about it, for every game mode. */
function describe(setup: MatchSetup, winner: number) {
  const seats = seatsOf(setup);
  const standee = (s: (typeof seats)[number]): Standee => ({ robot: getRobot(s.robotId), color: PLAYER_COLORS[s.color % PLAYER_COLORS.length].main });
  if (isCoopMode(setup.mode)) {
    const heroes = seats.map(standee);
    const ameca = setup.mode === 'ameca';
    const mech = setup.mode === 'mech';
    const boss: Standee = { robot: getRobot(ameca ? 'ameca' : mech ? MECH_BOSS_ID : BOSS_ROBOT_ID), color: ENEMY_COLORS.main };
    const won = winner === 0;
    const headline = won
      ? setup.mode === 'waves' ? 'DUCKS DEFEATED!' : ameca ? 'AMECA DEFEATED!' : mech ? 'MECH DEFEATED!' : 'BOSS DEFEATED!'
      : ameca ? 'ROASTED…' : mech ? 'CRUSHED…' : 'QUACKED OUT…';
    return {
      winners: won ? heroes : [boss],
      losers: won ? [boss] : heroes,
      headline,
      playerLost: !won,
      bossWon: !won,
      groans: won ? LOSER_LINES : ameca ? ROASTED_LINES : mech ? MECH_LOSER_LINES : DUCK_LOSER_LINES,
    };
  }
  const winners = seats.filter((s) => s.team === winner);
  const losers = seats.filter((s) => s.team !== winner);
  const humansWon = winners.some((s) => s.human);
  const humansLost = losers.some((s) => s.human);
  let headline: string;
  if (setup.mode === 'cpu') headline = winner === 0 ? 'YOU WIN!' : 'YOU LOSE…';
  else if (setup.mode === 'teams') headline = `${TEAMS[winner]?.name ?? 'TEAM'} WINS!`;
  else headline = `PLAYER ${winner + 1} WINS!`;
  return {
    winners: winners.map(standee),
    losers: losers.map(standee),
    headline,
    playerLost: !humansWon && humansLost,
    bossWon: false,
    groans: LOSER_LINES,
  };
}

/** Win / lose screen: the winners dance to their theme, the losers sulk. */
export function ResultScreen({ setup, winner, onRematch, onSelect, onTitle }: Props) {
  const { audio } = useServices();
  const { h } = useViewport();
  const [index, setIndex] = useState(0);
  const [beep, setBeep] = useState(0);
  const [sadBeep, setSadBeep] = useState(0);
  const [dancing, setDancing] = useState(false);
  const result = useMemo(() => describe(setup, winner), [setup, winner]);
  const { winners, losers, headline, playerLost, bossWon, groans } = result;
  const winBot = winners[0].robot;
  const loseBot = losers[0].robot;
  const quote = useMemo(() => pick(winBot.winQuotes), [winBot]);
  const groan = useMemo(() => pick(groans), [groans]);
  const theme = getRobotTheme(winBot.id);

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
    // ...and the winners start dancing to it, on the beat.
    const dance = window.setTimeout(() => setDancing(true), musicAt + 120);
    return () => {
      window.clearTimeout(music);
      window.clearTimeout(dance);
      timers.forEach((t) => window.clearTimeout(t));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const coop = isCoopMode(setup.mode);
  const items = [
    { label: coop ? 'TRY AGAIN!' : 'REMATCH!', run: onRematch },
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

  // Scale so the tallest winner fits (the giant duck is much bigger than everyone).
  const tallest = Math.max(TALLEST_CM, ...winners.map((s) => s.robot.heightCm));
  const pxPerMeter = (h * 0.55) / (tallest / 100);
  // Losers shrink back a bit (not when a giant boss won – the heroes are small enough next
  // to it) – but a defeated giant still has to fit on screen.
  const loserCm = Math.max(...losers.map((s) => s.robot.heightCm));
  const giantWon = bossWon && winBot.heightCm > TALLEST_CM;
  const loserScale = Math.min(giantWon ? 1 : 0.6, (h * 0.42) / (loserCm / 100) / pxPerMeter);
  const confetti = useMemo(() => Array.from({ length: playerLost ? 0 : 60 }, (_, i) => ({
    left: Math.random() * 100, delay: Math.random() * 2.5, dur: 2.5 + Math.random() * 2, color: CONFETTI[i % CONFETTI.length], rot: Math.random() * 360,
  })), [playerLost]);
  // Groups are spread around their anchor (winners left of centre, losers right).
  const spread = (i: number, n: number, gap: number) => `${(i - (n - 1) / 2) * gap}vw`;

  return (
    <div className={`screen result-screen ${playerLost ? 'lost' : 'won'}`} style={{ ['--pc' as string]: winners[0].color }}>
      <div className="bg-grid" />
      {confetti.map((c, i) => (
        <span key={i} className="confetti" style={{ left: `${c.left}%`, animationDelay: `${c.delay}s`, animationDuration: `${c.dur}s`, background: c.color, ['--r' as string]: `${c.rot}deg` }} />
      ))}
      <h1 className="result-headline">{headline}</h1>
      <div className="result-stage">
        {winners.map((s, i) => (
          <div key={`w${i}`} className="result-winner" style={{ marginLeft: spread(i, winners.length, 13) }}>
            {beep > 0 && i === 0 && <div key={beep} className="beep-bubble" style={{ bottom: (s.robot.heightCm / 100) * pxPerMeter + 20 }}>{BEEP_WORDS[beep % BEEP_WORDS.length]}</div>}
            <div className="spotlight" />
            <DancingRobot robotId={s.robot.id} bpm={theme?.bpm ?? 125} dancing={dancing} pxPerMeter={pxPerMeter} style={{ left: '50%', bottom: 0, top: 'auto' }} />
          </div>
        ))}
        {losers.map((s, i) => (
          <div key={`l${i}`} className="result-loser" style={{ marginLeft: spread(i, losers.length, 9) }}>
            {sadBeep > 0 && i === 0 && <div key={sadBeep} className="beep-bubble sad" style={{ bottom: (s.robot.heightCm / 100) * pxPerMeter * loserScale + 20 }}>{SAD_WORDS[sadBeep % SAD_WORDS.length]}</div>}
            <RobotSprite robotId={s.robot.id} anim="lose" pxPerMeter={pxPerMeter * loserScale} faceLeft style={{ left: '50%', bottom: 0, top: 'auto' }} />
            {i === 0 && <div className="loser-caption">{losers.length > 1 && !bossWon ? 'The losers' : s.robot.name}: "{groan}"</div>}
          </div>
        ))}
      </div>
      {theme && (
        <div className="now-playing">
          <span className="np-icon">♪</span> {winBot.name}'s theme: <b>{theme.title}</b> <span className="np-genre">{theme.genre}</span>
        </div>
      )}
      <div className="result-card">
        <div className="result-name">
          {winners.length > 1 ? winners.map((s) => s.robot.name).join(' & ') : winBot.name} <span>"{winBot.tagline}"</span>
        </div>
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
