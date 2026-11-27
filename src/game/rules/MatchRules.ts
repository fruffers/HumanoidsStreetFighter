import type { EventBus } from '../../core/EventBus';
import type { Fighter } from '../Fighter';
import type { Participant } from '../FightSimulation';
import type { GameEvents } from '../GameEvents';

export type MatchPhase = 'intro' | 'fight' | 'roundEnd' | 'waveClear' | 'matchEnd' | 'done';

/** What the rules can see and do in the match (implemented by FightSimulation). */
export interface RulesHost {
  readonly fighters: readonly Fighter[];
  readonly events: EventBus<GameEvents>;
  /** Half the width of the fighting area (metres). */
  readonly arenaHalfWidth: number;
  /** Where something entering from one side should appear (the edge of the screen around `team`). */
  entryX(side: 1 | -1, team?: number): number;
  /** Brings a new fighter onto the stage mid-match. */
  addFighter(p: Participant): Fighter;
}

/**
 * The rules of a game mode: when it starts, when rounds/waves end, who wins.
 * New modes plug in a new MatchRules without touching the simulation (open/closed).
 */
export interface MatchRules {
  readonly phase: MatchPhase;
  readonly inputEnabled: boolean;
  /** Slow-motion multiplier the simulation should apply (KO drama). */
  readonly timeScale: number;
  /** Seconds left on the clock, or null when the mode has no clock. */
  readonly timer: number | null;
  readonly round: number;
  /** Round wins per team (HUD stars). */
  readonly teamWins: readonly number[];
  /** Short status line for co-op modes, e.g. "WAVE 2/3 · 5 DUCKS LEFT". */
  readonly status: string | null;
  /** The boss while one is on the stage (the HUD shows its big health bar). */
  readonly boss: Fighter | null;
  /** Name shown on the boss health bar. */
  readonly bossTitle?: string;
  start(): void;
  update(dt: number): void;
}
