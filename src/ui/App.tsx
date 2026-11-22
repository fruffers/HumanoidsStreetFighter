import { useMemo, useState } from 'react';
import type { Difficulty, GameMode, MatchSetup, PlayerSlot } from '../core/types';
import { CharacterSelectScreen } from './screens/CharacterSelectScreen';
import { ControlsScreen } from './screens/ControlsScreen';
import { FightScreen } from './screens/FightScreen';
import { ResultScreen } from './screens/ResultScreen';
import { StageSelectScreen } from './screens/StageSelectScreen';
import { TitleScreen } from './screens/TitleScreen';
import { VsScreen } from './screens/VsScreen';
import { createServices, ServicesProvider } from './services';
import { MuteButton } from './components/MuteButton';

type Screen =
  | { id: 'title' }
  | { id: 'controls' }
  | { id: 'select' }
  | { id: 'stage' }
  | { id: 'vs' }
  | { id: 'fight'; key: number }
  | { id: 'result'; winner: PlayerSlot };

/** Top-level flow: title -> select robots -> stage -> VS -> fight -> result -> (repeat). */
export function App() {
  const services = useMemo(createServices, []);
  // Dev-only shortcut: ?quick=1&p1=h1&p2=nao&stage=moon&mode=versus jumps straight into a fight.
  const quick = useMemo(() => {
    const q = new URLSearchParams(window.location.search);
    return import.meta.env.DEV && q.has('quick') ? q : null;
  }, []);
  const [screen, setScreen] = useState<Screen>(quick ? { id: 'fight', key: 1 } : { id: 'title' });
  const [mode, setMode] = useState<GameMode>((quick?.get('mode') as GameMode) ?? 'cpu');
  const [difficulty, setDifficulty] = useState<Difficulty>((quick?.get('cpu') as Difficulty) ?? 'normal');
  const [robots, setRobots] = useState<[string, string]>([quick?.get('p1') ?? 'h1', quick?.get('p2') ?? 'g1']);
  const [stageId, setStageId] = useState(quick?.get('stage') ?? 'market');

  const setup: MatchSetup = { mode, difficulty, robots, stageId };

  let content: React.ReactNode;
  switch (screen.id) {
    case 'title':
      content = (
        <TitleScreen
          onStart={(m, d) => {
            setMode(m);
            setDifficulty(d);
            setScreen({ id: 'select' });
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
          initial={robots}
          onBack={() => setScreen({ id: 'title' })}
          onDone={(picked) => {
            setRobots(picked);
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
          onBack={() => setScreen({ id: 'select' })}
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
          onQuit={() => setScreen({ id: 'select' })}
          onRestart={() => setScreen({ id: 'fight', key: Date.now() })}
        />
      );
      break;
    case 'result':
      content = (
        <ResultScreen
          setup={setup}
          winner={screen.winner}
          onRematch={() => setScreen({ id: 'vs' })}
          onSelect={() => setScreen({ id: 'select' })}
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
      </div>
    </ServicesProvider>
  );
}
