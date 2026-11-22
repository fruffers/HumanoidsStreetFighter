/** Canonical animation frames every robot provides (see scripts/prepare-sprites.mjs). */
export const FRAME_NAMES = [
  'idle1', 'idle2', 'walk1', 'walk2', 'sprint1', 'sprint2', 'jump', 'jump2', 'land',
  'punch1', 'punch2', 'punch3', 'kick1', 'kick2', 'kick3', 'super', 'win', 'lose',
] as const;
export type FrameName = (typeof FRAME_NAMES)[number];

export type PlayerSlot = 0 | 1;
export type GameMode = 'versus' | 'cpu';
export type Difficulty = 'easy' | 'normal' | 'hard';

export interface Vec2 { x: number; y: number }

/** Colours used to tell player 1 and player 2 apart everywhere. */
export const PLAYER_COLORS: Record<PlayerSlot, { main: string; glow: string; rgb: [number, number, number] }> = {
  0: { main: '#ff4fa3', glow: '#ff9fd0', rgb: [1.0, 0.31, 0.64] },
  1: { main: '#22d3ee', glow: '#9cf3ff', rgb: [0.13, 0.83, 0.93] },
};

export interface MatchSetup {
  mode: GameMode;
  difficulty: Difficulty;
  robots: [string, string];
  stageId: string;
}
