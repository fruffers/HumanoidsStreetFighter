import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { isCoopMode, isMultiMode, type Difficulty, type GameMode, type MatchSetup, type SeatSetup } from '../core/types';
import { CharacterSelectScreen } from './screens/CharacterSelectScreen';
import { ControlsScreen } from './screens/ControlsScreen';
import { FightScreen } from './screens/FightScreen';
import { LobbyScreen } from './screens/LobbyScreen';
import { ResultScreen } from './screens/ResultScreen';
import { StageSelectScreen } from './screens/StageSelectScreen';
import { TitleScreen } from './screens/TitleScreen';
import { VsScreen } from './screens/VsScreen';
import { createServices, ServicesProvider } from './services';
import { MuteButton } from './components/MuteButton';
import { OutlineButton } from './components/OutlineButton';

type Screen =
  | { id: 'title' }
  | { id: 'controls' }
  | { id: 'select' }
  | { id: 'lobby' }
  | { id: 'stage' }
  | { id: 'vs' }
  | { id: 'fight'; key: number }
  | { id: 'result'; winner: number };

/**
 * Top-level flow: title -> select robots (1v1) or join lobby (2v2 / co-op) ->
 * stage -> VS -> fight -> result -> (repeat).
 */
export function App() {
  const services = useMemo(createServices, []);
  // Dev-only shortcut: ?quick=1&p1=h1&p2=nao&stage=moon&mode=versus jumps straight into a fight.
  const quick = useMemo(() => {
    const q = new URLSearchParams(window.location.search);
    return import.meta.env.DEV && q.has('quick') ? q : null;
  }, []);
  const [screen, setScreen] = useState<Screen>(() => {
    if (!quick) return { id: 'title' };
    // &screen=lobby|vs|select|stage|title|controls|result&winner=0 opens that screen instead of the fight.
    const s = quick.get('screen');
    if (s === 'result') return { id: 'result', winner: Number(quick.get('winner') ?? 0) };
    if (s === 'lobby' || s === 'vs' || s === 'select' || s === 'stage' || s === 'title' || s === 'controls') return { id: s };
    return { id: 'fight', key: 1 };
  });
  // The controller's Home button (or the Home key) goes back to the title screen from any
  // menu. A fight handles it itself: it pauses first, and a second press leaves.
  const screenRef = useRef(screen);
  screenRef.current = screen;
  useEffect(() => services.clock.subscribe(() => {
    if (!services.input.any().pressed.home) return;
    const id = screenRef.current.id;
    if (id === 'title' || id === 'fight') return;
    services.audio.sfx.play('back');
    setScreen({ id: 'title' });
  }), [services]);
  const [mode, setMode] = useState<GameMode>((quick?.get('mode') as GameMode) ?? 'cpu');
  const [difficulty, setDifficulty] = useState<Difficulty>((quick?.get('cpu') as Difficulty) ?? 'normal');
  const [robots, setRobots] = useState<[string, string]>([quick?.get('p1') ?? 'h1', quick?.get('p2') ?? 'g1']);
  const [stageId, setStageId] = useState(quick?.get('stage') ?? 'market');
  const [seats, setSeats] = useState<SeatSetup[]>(() => (quick ? quickSeats(quick, mode) : []));
  /** Single-player duck waves / boss: robot select instead of the join lobby. */
  const [solo, setSolo] = useState(quick?.get('solo') === '1');

  const coopSolo = solo && isCoopMode(mode);
  const lobby = isMultiMode(mode) && !coopSolo;
  // In single-player co-op, every keyboard and gamepad drives the one hero.
  const soloSeat: SeatSetup = { robotId: robots[0], team: 0, human: true, deviceIds: [], anyDevice: true, color: 0, label: 'YOU' };
  // Ameca's Roast Mode (a remembered setting; dev links can force it with &roast=1).
  const roastSetting = useSyncExternalStore((cb) => services.settings.subscribe(cb), () => services.settings.amecaRoast);
  const amecaRoast = quick?.has('roast') ? quick.get('roast') === '1' : roastSetting;
  const setup: MatchSetup = { mode, difficulty, robots, stageId, solo: coopSolo, amecaRoast, seats: lobby ? seats : coopSolo ? [soloSeat] : undefined };
  /** Where "change robots" goes for this mode. */
  const pickScreen: Screen = lobby ? { id: 'lobby' } : { id: 'select' };

  let content: React.ReactNode;
  switch (screen.id) {
    case 'title':
      content = (
        <TitleScreen
          onStart={(m, d, alone = false) => {
            setMode(m);
            setDifficulty(d);
            setSolo(alone);
            setScreen(isMultiMode(m) && !alone ? { id: 'lobby' } : { id: 'select' });
          }}
          onControls={() => setScreen({ id: 'controls' })}
        />
      );
      break;
    case 'controls':
      content = <ControlsScreen onBack={() => setScreen({ id: 'title' })} />;
      break;
    case 'select':
      content = (
        <CharacterSelectScreen
          mode={mode}
          solo={coopSolo}
          initial={robots}
          onBack={() => setScreen({ id: 'title' })}
          onDone={(picked) => {
            setRobots(picked);
            setScreen({ id: 'stage' });
          }}
        />
      );
      break;
    case 'lobby':
      content = (
        <LobbyScreen
          mode={mode}
          initial={seats}
          onBack={() => setScreen({ id: 'title' })}
          onDone={(picked) => {
            setSeats(picked);
            setScreen({ id: 'stage' });
          }}
        />
      );
      break;
    case 'stage':
      content = (
        <StageSelectScreen
          mode={mode}
          initial={stageId}
          onBack={() => setScreen(pickScreen)}
          onDone={(id) => {
            setStageId(id);
            setScreen({ id: 'vs' });
          }}
        />
      );
      break;
    case 'vs':
      content = <VsScreen setup={setup} onDone={() => setScreen({ id: 'fight', key: Date.now() })} />;
      break;
    case 'fight':
      content = (
        <FightScreen
          key={screen.key}
          setup={setup}
          onMatchOver={(winner) => setScreen({ id: 'result', winner })}
          onQuit={() => setScreen(pickScreen)}
          onRestart={() => setScreen({ id: 'fight', key: Date.now() })}
          onTitle={() => setScreen({ id: 'title' })}
        />
      );
      break;
    case 'result':
      content = (
        <ResultScreen
          setup={setup}
          winner={screen.winner}
          onRematch={() => setScreen({ id: 'vs' })}
          onSelect={() => setScreen(pickScreen)}
          onTitle={() => setScreen({ id: 'title' })}
        />
      );
      break;
  }

  return (
    <ServicesProvider services={services}>
      <div className="app">
        {content}
        <MuteButton />
        <OutlineButton />
      </div>
    </ServicesProvider>
  );
}

/**
 * Dev-only (add &solo=1 for single-player duck modes, using p1): seats for ?quick=1&mode=teams|waves|boss&seats=h1,g1,nao,atlas&humans=1.
 * Humans use the WASD keyboard, then the arrow keys. Teams alternate in 2v2.
 */
function quickSeats(q: URLSearchParams, mode: GameMode): SeatSetup[] {
  if (!isMultiMode(mode) || q.get('solo') === '1') return [];
  const ids = (q.get('seats') ?? (mode === 'teams' ? 'h1,g1,nao,atlas' : 'h1,nao')).split(',');
  const humans = Number(q.get('humans') ?? 1);
  const devices = ['kb-left', 'kb-right'];
  return ids.map((robotId, i) => ({
    robotId,
    team: mode === 'teams' ? i % 2 : 0,
    human: i < humans,
    deviceIds: i < humans ? [devices[i] ?? 'kb-left'] : [],
    color: i,
    label: i < humans ? `P${i + 1}` : 'CPU',
  }));
}
