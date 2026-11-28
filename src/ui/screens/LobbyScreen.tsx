import { useEffect, useRef, useState } from 'react';
import { PLAYER_COLORS, TEAMS, type GameMode, type SeatSetup } from '../../core/types';
import { pick } from '../../core/math';
import { SELECTABLE_ROBOTS, TALLEST_CM, getRobot } from '../../data/robots';
import { MenuNavigator, type NavAction } from '../../input/MenuNavigator';
import { Portrait, RobotSprite } from '../components/RobotSprite';
import { RoastToggle } from '../components/RoastToggle';
import { AMECA_ID } from '../matchFactory';
import { useMusic, useViewport } from '../hooks';
import { useDevices, useFrame, useServices } from '../services';

const MAX_SEATS = 4;
const RANDOM = 'random';
const CHOICES = [...SELECTABLE_ROBOTS.map((r) => r.id), RANDOM];
const COUNTDOWN = 3;

/** A seat while it is being set up. `deviceId` null = CPU. */
interface LobbySeat {
  deviceId: string | null;
  choice: number;
  team: number;
  ready: boolean;
}

interface Props {
  mode: GameMode;
  /** Seats from the last match (so "Change Robots" keeps everyone). */
  initial?: SeatSetup[];
  onBack: () => void;
  onDone: (seats: SeatSetup[]) => void;
}

const MODE_TITLE: Partial<Record<GameMode, string>> = {
  teams: '2 vs 2 TEAM BATTLE',
  waves: 'DUCK WAVES · CO-OP',
  boss: 'GIANT DUCK BOSS · CO-OP',
  mech: 'GD01 MECH BOSS · CO-OP',
};
const MODE_BLURB: Partial<Record<GameMode, string>> = {
  teams: 'Two teams of two. Knock out BOTH enemy robots to win the round. Empty seats are filled by CPU robots.',
  waves: 'Team up against three waves of Microducks – then the GIANT MICRODUCK shows up. Downed robots reboot between waves.',
  boss: 'Everyone vs the GIANT MICRODUCK. Normal hits barely make it flinch – land kombos and supers, and JUMP over its stomp shockwaves!',
  mech: 'Everyone vs the UNITREE GD01, a 3 m piloted mech. Its armour shrugs off normal hits – JUMP over its Mecha Charge. Knock it down once and it comes back in OVERDRIVE!',
};

const deviceName = (id: string) =>
  id === 'kb-left' ? 'Keyboard WASD' : id === 'kb-right' ? 'Keyboard ARROWS' : id.startsWith('gamepad-') ? `Gamepad ${Number(id.slice(8)) + 1}` : id;

/**
 * Join screen for the multi-player modes: every keyboard half / gamepad presses
 * PUNCH to grab a seat, picks a robot (and a team in 2v2) and readies up.
 */
export function LobbyScreen({ mode, initial, onBack, onDone }: Props) {
  const { input, audio } = useServices();
  const devices = useDevices();
  const { h } = useViewport();
  const teams = mode === 'teams';
  const [seats, setSeats] = useState<LobbySeat[]>(() =>
    (initial ?? []).map((s) => ({
      deviceId: s.human ? s.deviceIds[0] ?? null : null,
      choice: Math.max(0, CHOICES.indexOf(s.robotId)),
      team: s.team,
      ready: !s.human,
    })).filter((s) => !teams || s.deviceId !== null),
  );
  const seatsRef = useRef(seats);
  seatsRef.current = seats;
  const navs = useRef(new Map<string, MenuNavigator>());
  const [countdown, setCountdown] = useState<number | null>(null);
  const doneRef = useRef(false);
  useMusic('select');

  const humans = seats.filter((s) => s.deviceId !== null);
  const allReady = humans.length > 0 && humans.every((s) => s.ready);

  const update = (fn: (s: LobbySeat[]) => LobbySeat[]) => setSeats((prev) => fn(prev.map((s) => ({ ...s }))));

  const teamSize = (list: LobbySeat[], team: number) => list.filter((s) => s.team === team).length;

  const join = (deviceId: string) => {
    update((list) => {
      if (list.length >= MAX_SEATS || list.some((s) => s.deviceId === deviceId)) return list;
      const team = teams ? (teamSize(list, 0) <= teamSize(list, 1) ? 0 : 1) : 0;
      return [...list, { deviceId, choice: Math.floor(Math.random() * SELECTABLE_ROBOTS.length), team, ready: false }];
    });
    audio.sfx.play('confirm');
  };

  const act = (deviceId: string, a: NavAction) => {
    if (doneRef.current) return;
    const list = seatsRef.current;
    const i = list.findIndex((s) => s.deviceId === deviceId);
    if (i < 0) {
      if (a === 'confirm') join(deviceId);
      else if (a === 'back' && list.every((s) => s.deviceId === null)) {
        audio.sfx.play('back');
        onBack();
      }
      return;
    }
    const seat = list[i];
    if (a === 'back') {
      audio.sfx.play('back');
      update((l) => (seat.ready ? l.map((s, k) => (k === i ? { ...s, ready: false } : s)) : l.filter((_, k) => k !== i)));
      return;
    }
    if (seat.ready) return;
    if (a === 'left' || a === 'right') {
      const d = a === 'left' ? -1 : 1;
      update((l) => l.map((s, k) => (k === i ? { ...s, choice: (s.choice + d + CHOICES.length) % CHOICES.length } : s)));
      audio.sfx.play('select');
    } else if ((a === 'up' || a === 'down') && teams) {
      const other = seat.team === 0 ? 1 : 0;
      if (teamSize(list, other) < 2) {
        update((l) => l.map((s, k) => (k === i ? { ...s, team: other } : s)));
        audio.sfx.play('select');
      }
    } else if (a === 'confirm' || a === 'start') {
      update((l) => l.map((s, k) => (k === i ? { ...s, ready: true } : s)));
      audio.sfx.play('confirm');
    }
  };

  // Every device navigates on its own, so up to four players can set up at once.
  useFrame((dt) => {
    for (const d of devices) {
      let nav = navs.current.get(d.id);
      if (!nav) navs.current.set(d.id, (nav = new MenuNavigator()));
      const frame = input.device(d.id);
      for (const a of nav.step(frame, dt)) act(d.id, a);
      // SUPER adds a CPU buddy in co-op; BLOCK removes one.
      if (!teams && !doneRef.current && seatsRef.current.some((s) => s.deviceId === d.id)) {
        if (frame.pressed.super) addCpu();
        if (frame.pressed.block) removeCpu();
      }
    }
  });

  const addCpu = () => {
    update((l) => (l.length >= MAX_SEATS ? l : [...l, { deviceId: null, choice: Math.floor(Math.random() * SELECTABLE_ROBOTS.length), team: 0, ready: true }]));
    audio.sfx.play('confirm');
  };
  const removeCpu = () => {
    update((l) => {
      const k = l.map((s) => s.deviceId).lastIndexOf(null);
      return k < 0 ? l : l.filter((_, j) => j !== k);
    });
    audio.sfx.play('back');
  };

  // Everyone ready: count down, then go (cancelled if anybody changes their mind).
  useEffect(() => {
    if (!allReady) {
      setCountdown(null);
      return;
    }
    setCountdown(COUNTDOWN);
    const id = window.setInterval(() => setCountdown((c) => (c === null ? null : c - 1)), 700);
    return () => window.clearInterval(id);
  }, [allReady, seats.length]);

  useEffect(() => {
    if (countdown === null || countdown > 0 || doneRef.current) return;
    doneRef.current = true;
    onDone(finalSeats(seatsRef.current, teams));
  }, [countdown, onDone, teams]);

  const previewPx = (Math.min(h * 0.3, 300) * 0.9) / (TALLEST_CM / 100);
  const cards: (LobbySeat | null)[] = [...seats, ...Array(MAX_SEATS - seats.length).fill(null)];

  return (
    <div className="screen lobby-screen">
      <div className="bg-grid" />
      <h1 className="screen-title">{MODE_TITLE[mode]}</h1>
      <div className="select-instructions">{MODE_BLURB[mode]}</div>
      <div className="lobby-seats">
        {cards.map((seat, i) => {
          const color = PLAYER_COLORS[seat ? seatColor(seats, i, teams) : i];
          if (!seat) {
            return (
              <div key={`empty${i}`} className="seat seat-empty" style={{ ['--pc' as string]: color.main }}>
                <div className="seat-join">PRESS PUNCH<br />TO JOIN</div>
                <div className="seat-keys">F · , · X</div>
                {teams && <div className="seat-cpu-note">(or leave it for a CPU)</div>}
              </div>
            );
          }
          const id = CHOICES[seat.choice];
          const robot = id === RANDOM ? null : getRobot(id);
          const label = seat.deviceId ? `P${seats.filter((s, k) => k <= i && s.deviceId).length}` : 'CPU';
          return (
            <div key={`seat${i}`} className={`seat ${seat.ready ? 'ready' : ''}`} style={{ ['--pc' as string]: color.main }}>
              <div className="seat-head">
                <span className="seat-label">{label}</span>
                <span className="seat-device">{seat.deviceId ? deviceName(seat.deviceId) : 'Computer'}</span>
              </div>
              {teams && (
                <div className="seat-team" style={{ background: TEAMS[seat.team].color }}>
                  {seat.team === 0 ? '▲ ' : ''}{TEAMS[seat.team].name}{seat.team === 1 ? ' ▼' : ''}
                </div>
              )}
              <div className="seat-stage">
                {robot ? (
                  <RobotSprite key={robot.id + seat.ready} robotId={robot.id} anim={seat.ready ? 'win' : 'idle'} pxPerMeter={previewPx} style={{ left: '50%', bottom: 0, top: 'auto' }} />
                ) : (
                  <div className="random-big">?</div>
                )}
              </div>
              <div className="seat-pick">
                <button className="arrow" onClick={() => seat.deviceId && act(seat.deviceId, 'left')}>◀</button>
                <div className="seat-name">{robot?.name ?? 'Random!'}</div>
                <button className="arrow" onClick={() => seat.deviceId && act(seat.deviceId, 'right')}>▶</button>
              </div>
              <div className="seat-sub">{robot ? `${robot.heightCm}cm · ${robot.superName}` : 'Feeling lucky?'}</div>
              {robot?.id === AMECA_ID && <RoastToggle hint={false} />}
              <div className="seat-status">{seat.ready ? 'READY!' : 'Punch = ready'}</div>
            </div>
          );
        })}
      </div>
      <div className="lobby-roster">
        {SELECTABLE_ROBOTS.map((r) => <Portrait key={r.id} robotId={r.id} size={34} />)}
      </div>
      <div className="lobby-help">
        ◀ ▶ choose robot{teams ? ' · ▲ ▼ switch team' : ''} · Punch: join / ready · Back: un-ready / leave
        {!teams && ' · Super: add CPU buddy · Block: remove CPU buddy'}
      </div>
      {!teams && (
        <div className="lobby-cpu-buttons">
          <button className="menu-item" onClick={addCpu}>+ CPU buddy</button>
          <button className="menu-item" onClick={removeCpu}>− CPU buddy</button>
        </div>
      )}
      {countdown !== null && countdown > 0 && <div className="lobby-countdown">ALL READY! {countdown}…</div>}
    </div>
  );
}

/** Turns the lobby into match seats: random picks resolved, CPUs fill a 2v2. */
function finalSeats(list: LobbySeat[], teams: boolean): SeatSetup[] {
  const seats = list.map((s) => ({ ...s }));
  if (teams) {
    for (const team of [0, 1]) {
      while (seats.filter((s) => s.team === team).length < 2) {
        seats.push({ deviceId: null, choice: CHOICES.length - 1, team, ready: true });
      }
    }
  }
  let player = 0;
  return seats.map((s, i) => {
    const id = CHOICES[s.choice];
    const human = s.deviceId !== null;
    if (human) player++;
    return {
      robotId: id === RANDOM ? pick(SELECTABLE_ROBOTS).id : id,
      team: s.team,
      human,
      deviceIds: human ? [s.deviceId!] : [],
      color: seatColor(seats, i, teams),
      label: human ? `P${player}` : 'CPU',
    };
  });
}

/** 2v2: team pink gets pink + yellow, team blue gets cyan + green. Otherwise one colour per seat. */
function seatColor(list: { team: number }[], i: number, teams: boolean): number {
  if (!teams) return i % PLAYER_COLORS.length;
  const nth = list.slice(0, i).filter((s) => s.team === list[i].team).length;
  return list[i].team === 0 ? [0, 2][nth % 2] : [1, 3][nth % 2];
}
