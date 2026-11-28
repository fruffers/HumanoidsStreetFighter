import { useEffect, useRef, useState } from 'react';
import type { MatchSetup, PlayerSlot } from '../../core/types';
import { randRange } from '../../core/math';
import { comicWord } from '../../data/comicWords';
import { getStage } from '../../data/stages';
import { FightSimulation } from '../../game/FightSimulation';
import type { AnnounceStyle } from '../../game/GameEvents';
import { FightRenderer, loadFightAssets } from '../../render/FightRenderer';
import { backdropCeiling, backdropSize } from '../../render/StageView';
import { bindFightAudio } from '../AudioBinder';
import { ControlsStrip } from '../components/ControlsStrip';
import { Hud, type HudHandle } from '../components/Hud';
import { Portrait } from '../components/RobotSprite';
import { useMusic } from '../hooks';
import { buildMatch, robotsNeeded } from '../matchFactory';
import { useMenuNav, useServices } from '../services';

interface Label { id: number; text: string; color: string; x: number; y: number; rot: number; size: number; kind: string }
interface Announcement { id: number; text: string; style: AnnounceStyle }
interface CutIn { id: number; side: 0 | 1; color: string; robotId: string; name: string }

interface Props {
  setup: MatchSetup;
  /** Called with the winning team. */
  onMatchOver: (winner: number) => void;
  onQuit: () => void;
  onRestart: () => void;
  /** Leave the match for the title screen (pause menu, or Home pressed twice). */
  onTitle: () => void;
}

let nextId = 1;

/** Hosts one match: simulation + Three.js renderer + HUD/comic overlays + pause menu. */
export function FightScreen({ setup, onMatchOver, onQuit, onRestart, onTitle }: Props) {
  const services = useServices();
  const { input, audio, clock, settings } = services;
  const hostRef = useRef<HTMLDivElement>(null);
  const hudRef = useRef<HudHandle>(null);
  const simRef = useRef<FightSimulation | null>(null);
  const [sim, setSim] = useState<FightSimulation | null>(null);
  const [labels, setLabels] = useState<Label[]>([]);
  const [announce, setAnnounce] = useState<Announcement | null>(null);
  const [cutIn, setCutIn] = useState<CutIn | null>(null);
  const [paused, setPaused] = useState(false);
  const [pauseIndex, setPauseIndex] = useState(0);
  const [flash, setFlash] = useState(0);
  const pausedRef = useRef(false);
  pausedRef.current = paused;
  const onTitleRef = useRef(onTitle);
  onTitleRef.current = onTitle;
  const stage = getStage(setup.stageId);
  useMusic(stage.musicId);

  useEffect(() => {
    let disposed = false;
    const cleanups: (() => void)[] = [];
    void loadFightAssets(setup.stageId, robotsNeeded(setup)).then((assets) => {
      if (disposed || !hostRef.current) return;
      const simulation = new FightSimulation(buildMatch(setup, input, assets.stage, { ...backdropSize(assets.stage, assets.backdrop), ceiling: backdropCeiling(assets.stage) }));
      const sideOf = (slot: PlayerSlot): 0 | 1 => (simulation.fighters[slot].team === 0 ? 0 : 1);
      const colorOf = (slot: PlayerSlot) => simulation.fighters[slot].colors.main;
      const renderer = new FightRenderer(hostRef.current, simulation, assets, settings.outlines);
      cleanups.push(() => renderer.dispose());
      cleanups.push(settings.subscribe(() => renderer.setOutlines(settings.outlines)));
      cleanups.push(bindFightAudio(simulation, audio));

      const addLabel = (text: string, color: string, x: number, y: number, size: number, kind: string) => {
        const p = renderer.project(x, y);
        const host = hostRef.current!;
        const w = host.clientWidth;
        const h = host.clientHeight;
        // Kombo names go big in the middle; hit counters sit on the attacker's side; impacts pop at the hit.
        const pos = kind === 'kombo' ? { x: w / 2, y: h * 0.3, rot: -4 }
          : kind.startsWith('combo') ? { x: kind === 'combo0' ? w * 0.16 : w * 0.84, y: h * 0.32, rot: kind === 'combo0' ? -6 : 6 }
          // Keep words near the action but never hanging off the edge of the screen.
          : { x: Math.min(w * 0.8, Math.max(w * 0.2, p.x + randRange(-20, 20))), y: Math.max(h * 0.22, p.y + randRange(-30, 10)), rot: randRange(-16, 16) };
        const label: Label = { id: nextId++, text, color, x: pos.x, y: pos.y, rot: pos.rot, size, kind };
        // Only one hit counter / kombo banner at a time per slot.
        const unique = kind === 'kombo' || kind.startsWith('combo');
        setLabels((ls) => [...ls.filter((l) => !(unique && l.kind === kind)).slice(-7), label]);
        window.setTimeout(() => setLabels((ls) => ls.filter((l) => l.id !== label.id)), kind === 'kombo' || kind === 'counter' ? 1400 : 950);
      };
      const ev = simulation.events;
      cleanups.push(
        ev.on('hit', (h) => {
          const w = comicWord(h.blocked ? 'block' : h.impact);
          // EMOTIONAL DAMAGE! is a long phrase, so it's drawn smaller than a BONK!.
          const size = h.blocked ? 0.7 : h.impact === 'emotional' ? 0.62 : h.heavy ? 1.35 : 1;
          addLabel(w.text, w.color, h.x, h.y + 0.25, size, h.blocked ? 'block' : 'hit');
          if (h.heavy && !h.blocked) setFlash((f) => f + 1);
        }),
        ev.on('combo', (c) => addLabel(`${c.count} HITS!`, colorOf(c.attacker), c.x, c.y, 0.9, `combo${sideOf(c.attacker)}`)),
        ev.on('kombo', (k) => {
          addLabel(k.name, colorOf(k.attacker), k.x, k.y + 0.4, 1.05, 'kombo');
          setFlash((x) => x + 1);
        }),
        ev.on('counter', (c) => {
          addLabel('COUNTER!', colorOf(c.slot), c.x, c.y + 0.9, 1.45, 'counter');
          setFlash((x) => x + 1);
        }),
        ev.on('heartbreak', (h) => {
          addLabel('EMOTIONALLY DAMAGED!', '#7dd3fc', h.x, h.y + 1.1, 0.8, 'counter');
          setFlash((x) => x + 1);
        }),
        ev.on('pop', (p) => addLabel('POP!', '#ffe14d', p.x, p.y + 0.3, 1.1, 'hit')),
        ev.on('dodge', (d) => addLabel('WHOOSH!', colorOf(d.slot), d.x, d.y + 0.3, 1.1, 'hit')),
        ev.on('guardBreak', (g) => addLabel('GUARD BREAK!', '#ff3d5a', g.x, g.y + 0.4, 1.2, 'counter')),
        ev.on('announce', (a) => setAnnounce({ id: nextId++, text: a.text, style: a.style })),
        ev.on('superStart', ({ slot }) => {
          const f = simulation.fighters[slot];
          setCutIn({ id: nextId++, side: sideOf(slot), color: f.colors.main, robotId: f.robot.id, name: f.robot.superName });
          setFlash((x) => x + 1);
        }),
        ev.on('matchOver', ({ winner }) => onMatchOver(winner)),
      );

      cleanups.push(clock.subscribe((dt) => {
        // Home: pause first (a stray press never throws a match away); Home again = title screen.
        if (input.any().pressed.home) {
          if (pausedRef.current) {
            onTitleRef.current();
            return;
          }
          setPaused(true);
          setPauseIndex(0);
          audio.sfx.play('confirm');
        }
        if (input.any().pressed.start) {
          // Use the current value (not a functional toggle) so Esc = back + start never double-flips.
          const next = !pausedRef.current;
          setPaused(next);
          setPauseIndex(0);
          audio.sfx.play(next ? 'confirm' : 'back');
        }
        if (!pausedRef.current) simulation.step(dt);
        renderer.frame(pausedRef.current ? 0 : dt);
        hudRef.current?.update(simulation, dt);
      }));

      simRef.current = simulation;
      if (import.meta.env.DEV) (window as unknown as { __sim?: FightSimulation }).__sim = simulation;
      setSim(simulation);
      simulation.start();
    });
    return () => {
      disposed = true;
      cleanups.forEach((c) => c());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Clear announcements / cut-ins after they have played.
  useEffect(() => {
    if (!announce) return;
    const t = window.setTimeout(() => setAnnounce(null), announce.style === 'round' ? 1400 : 1200);
    return () => window.clearTimeout(t);
  }, [announce]);
  useEffect(() => {
    if (!cutIn) return;
    const t = window.setTimeout(() => setCutIn(null), 950);
    return () => window.clearTimeout(t);
  }, [cutIn]);

  const pauseItems = [
    { label: 'Resume', run: () => setPaused(false) },
    { label: 'Restart Match', run: onRestart },
    { label: 'Quit to Robot Select', run: onQuit },
    { label: 'Quit to Title Screen', run: onTitle },
  ];

  useMenuNav(['any'], (a) => {
    if (!pausedRef.current) return;
    if (a === 'up' || a === 'down') {
      setPauseIndex((i) => (i + (a === 'up' ? pauseItems.length - 1 : 1)) % pauseItems.length);
      audio.sfx.play('select');
    } else if (a === 'confirm') {
      audio.sfx.play('confirm');
      pauseItems[pauseIndex].run();
    } else if (a === 'back') setPaused(false);
  }, true);

  return (
    <div className={`screen fight-screen stage-${stage.id}`}>
      <div className="fight-host" ref={hostRef} />
      {!sim && <div className="loading">Booting robots… 🤖</div>}
      <ControlsStrip mode={setup.mode} solo={!!setup.solo} />
      {sim && <Hud ref={hudRef} sim={sim} />}
      <div className="labels-layer">
        {labels.map((l) => (
          <div key={l.id} className={`comic-label ${l.kind.startsWith('combo') ? 'combo' : l.kind}`} style={{ left: l.x, top: l.y, ['--rot' as string]: `${l.rot}deg`, ['--size' as string]: l.size, ['--fill' as string]: l.color }}>
            <span>{l.text}</span>
          </div>
        ))}
      </div>
      {flash > 0 && <div key={flash} className="screen-flash" />}
      {announce && (
        <div key={announce.id} className={`announce announce-${announce.style}`}>
          <span>{announce.text}</span>
        </div>
      )}
      {cutIn && (
        <div key={cutIn.id} className={`cutin cutin-${cutIn.side}`} style={{ ['--pc' as string]: cutIn.color }}>
          <div className="cutin-portrait"><Portrait robotId={cutIn.robotId} size={150} faceLeft={cutIn.side === 1} /></div>
          <div className="cutin-text">
            <div className="cutin-super">SUPER!</div>
            <div className="cutin-name">{cutIn.name}</div>
          </div>
        </div>
      )}
      {paused && (
        <div className="pause-overlay">
          <div className="pause-panel">
            <h2>PAUSED</h2>
            {pauseItems.map((it, i) => (
              <button key={it.label} className={`menu-item ${i === pauseIndex ? 'active' : ''}`} onMouseEnter={() => setPauseIndex(i)} onClick={it.run}>{it.label}</button>
            ))}
            <div className="pause-hint">Home button (or the Home key) again = title screen · Hold Block (or back) to guard – you can walk and jump with the shield up · Hold Sprint (or double-tap forward) to run · Jump again in the air to double jump · Punch/Kick x3 = KOMBO · Press Block right as a hit lands = COUNTER (parry) · Blocking wears your shield down – too many hits and it breaks!</div>
          </div>
        </div>
      )}
      <div className="stage-caption">{stage.name}</div>
    </div>
  );
}
