/** What a fighter wants to do this frame – produced by a human or the AI. */
export interface FighterIntent {
  /** -1 left, 0 none, 1 right (world direction, not relative to facing). */
  dir: -1 | 0 | 1;
  down: boolean;
  sprint: boolean;
  /** Hold to raise a guard (blocks attacks from the front). */
  block: boolean;
  jump: boolean;
  punch: boolean;
  kick: boolean;
  super: boolean;
}

export const neutralIntent = (): FighterIntent => ({
  dir: 0, down: false, sprint: false, block: false, jump: false, punch: false, kick: false, super: false,
});
