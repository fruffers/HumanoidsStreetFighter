/** Canonical animation frames every robot provides (see scripts/prepare-sprites.mjs). */
export const FRAME_NAMES = [
  'idle1', 'idle2', 'walk1', 'walk2', 'sprint1', 'sprint2', 'jump', 'jump2', 'land',
  'punch1', 'punch2', 'punch3', 'kick1', 'kick2', 'kick3', 'super', 'win', 'lose', 'block',
] as const;
export type FrameName = (typeof FRAME_NAMES)[number];

/** Index of a fighter in the match (0..n-1). In 1v1 modes it equals the player number. */
export type PlayerSlot = number;
export type GameMode = 'versus' | 'cpu' | 'teams' | 'waves' | 'boss' | 'ameca' | 'mech';
export type Difficulty = 'easy' | 'normal' | 'hard';

/** Modes with more than two fighters, set up through the join lobby. */
export const isMultiMode = (mode: GameMode) => mode === 'teams' || mode === 'waves' || mode === 'boss' || mode === 'mech';

/** Everyone (team 0) against the game's enemies: duck waves, the giant duck, the Ameca boss or the GD01 mech. */
export const isCoopMode = (mode: GameMode) => mode === 'waves' || mode === 'boss' || mode === 'ameca' || mode === 'mech';

export interface Vec2 { x: number; y: number }

export interface FighterColors {
  main: string;
  glow: string;
  rgb: [number, number, number];
}

/** Colours used to tell players apart everywhere (player 1..4). */
export const PLAYER_COLORS: FighterColors[] = [
  { main: '#ff4fa3', glow: '#ff9fd0', rgb: [1.0, 0.31, 0.64] },
  { main: '#22d3ee', glow: '#9cf3ff', rgb: [0.13, 0.83, 0.93] },
  { main: '#facc15', glow: '#fde68a', rgb: [0.98, 0.8, 0.08] },
  { main: '#4ade80', glow: '#bbf7d0', rgb: [0.29, 0.87, 0.5] },
];

/** Outline colour for the Microduck horde and the giant boss. */
export const ENEMY_COLORS: FighterColors = { main: '#fb923c', glow: '#fed7aa', rgb: [0.98, 0.57, 0.24] };

/** Team colours/names for 2v2. */
export const TEAMS = [
  { name: 'TEAM PINK', color: '#ff4fa3' },
  { name: 'TEAM BLUE', color: '#22d3ee' },
];

/** One fighter's place in a multi-player match (set up in the lobby). */
export interface SeatSetup {
  robotId: string;
  team: number;
  human: boolean;
  /** Input devices controlling this seat (empty for CPU). */
  deviceIds: string[];
  /** Index into PLAYER_COLORS. */
  color: number;
  /** "P1", "P2", "CPU"... */
  label: string;
  /** Single player: every keyboard and gamepad controls this seat. */
  anyDevice?: boolean;
}

export interface MatchSetup {
  mode: GameMode;
  difficulty: Difficulty;
  /** 1v1 modes: player 1 and player 2's robots. */
  robots: [string, string];
  stageId: string;
  /** Multi-player modes: everyone taking part. */
  seats?: SeatSetup[];
  /** Duck waves / boss played by one player (no join lobby). */
  solo?: boolean;
  /** Ameca fights in Roast Mode (adds sarcastic speech-bubble roasts as special moves). */
  amecaRoast?: boolean;
}
