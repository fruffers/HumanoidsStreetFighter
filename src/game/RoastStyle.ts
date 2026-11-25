import { pickRoast } from '../data/roasts';
import type { Fighter, FighterWorld } from './Fighter';
import type { FighterIntent } from './FighterIntent';
import { RoastBubble, type RoastSize } from './Hazard';
import type { MoveId } from './moves';
import type { SuperMove } from './supers';

/** Base damage of each roast (multiplied by the robot's power) – they hit hard. */
export const ROAST_DAMAGE: Record<RoastSize, number> = { quip: 65, burn: 100, ultimate: 110 };
/** Seconds before the same kind of roast can be said again. */
const COOLDOWN: Record<'quip' | 'burn', number> = { quip: 2.2, burn: 3.4 };
/** The boss fires a stream of roasts, so each one hurts feelings a little less (4–5 to stun). */
const ROOTED_EMOTIONAL = 0.7;
/** She can punch and kick too, so her roasts hit softer than the stand-still boss's. */
const MOBILE_DAMAGE = 0.7;
/** Standing her ground (the boss), roasting is all she does – so a little faster. */
const ROOTED_COOLDOWN: Record<'quip' | 'burn', number> = { quip: 1.6, burn: 2.6 };
const MOVE: Record<'quip' | 'burn', MoveId> = { quip: 'roastQuip', burn: 'roastBurn' };

/**
 * Ameca's Roast Mode: she adds sarcastic speech bubbles to her moves. Each one is a
 * roast of whoever she is aiming at and drifts slowly enough to read.
 * - Normally she moves and fights as usual; Super fires a quick quip and Down + Super
 *   a heavier burn (a knockdown) as special moves, and a full bar is BRUTAL HONESTY.
 * - Rooted (the Ameca boss, phase 1) she stands her ground: Punch = quip, Kick = burn.
 */
export class RoastStyle {
  static readonly SUPER_NAME = 'Brutal Honesty';
  private cooldown = { quip: 0, burn: 0 };
  private pending: 'quip' | 'burn' | null = null;
  /** Lines used recently, so she doesn't repeat herself. */
  private recent: string[] = [];

  constructor(readonly rooted = false) {}

  /** Rooted: she never walks, sprints, jumps or crouches. */
  filterIntent(intent: FighterIntent): FighterIntent {
    return { ...intent, dir: 0, sprint: false, jump: false, down: false };
  }

  update(dt: number): void {
    this.cooldown.quip = Math.max(0, this.cooldown.quip - dt);
    this.cooldown.burn = Math.max(0, this.cooldown.burn - dt);
  }

  ready(kind: 'quip' | 'burn'): boolean {
    return this.cooldown[kind] <= 0;
  }

  /** Which move to play for this roast; the bubble is launched by `fire`. */
  begin(kind: 'quip' | 'burn'): MoveId {
    this.cooldown[kind] = (this.rooted ? ROOTED_COOLDOWN : COOLDOWN)[kind];
    this.pending = kind;
    return MOVE[kind];
  }

  get hasPending(): boolean {
    return this.pending !== null;
  }

  /** Cancelled (hit mid-sentence, round over...). */
  cancel(): void {
    this.pending = null;
  }

  /** Launches the pending roast at the nearest enemy. */
  fire(f: Fighter, world: FighterWorld): void {
    const size = this.pending;
    this.pending = null;
    if (!size) return;
    this.say(f, world, size);
  }

  /** Roast Mode's super: a barrage of big roasts. */
  createSuper(): SuperMove {
    return new RoastBarrage(this);
  }

  /** Says one roast to the nearest enemy (also used by the roast super). */
  say(f: Fighter, world: FighterWorld, size: RoastSize): void {
    const target = world.nearestEnemy(f);
    const text = pickRoast(target?.robot.id ?? '', this.recent);
    this.recent = [...this.recent.slice(-3), text];
    const mouthX = f.x + f.facing * (f.stats.hurtWidth * 0.5 + 0.2);
    const mouthY = f.y + f.height * 0.82;
    const tx = target ? target.x : mouthX + f.facing * 6;
    const ty = target ? target.y + target.height * 0.55 : mouthY;
    world.spawn(new RoastBubble(f.slot, f.team, mouthX, mouthY, tx, ty, ROAST_DAMAGE[size] * f.stats.damageMult * (this.rooted ? 1 : MOBILE_DAMAGE), text, size, f.robot.accent, this.rooted ? ROOTED_EMOTIONAL : 1));
    world.events.emit('roast', { slot: f.slot, text, size });
    world.events.emit('sfx', { name: size === 'quip' ? 'whoosh' : 'projectile' });
  }
}

/** BRUTAL HONESTY: three huge roasts in a row. Each one knocks down. */
class RoastBarrage implements SuperMove {
  private t = 0;
  private said = 0;
  private static readonly COUNT = 3;
  private static readonly GAP = 0.3;

  constructor(private style: RoastStyle) {}

  begin(): void {}

  update(dt: number, f: Fighter, world: FighterWorld): boolean {
    this.t += dt;
    f.vx = 0;
    while (this.said < RoastBarrage.COUNT && this.t >= 0.1 + this.said * RoastBarrage.GAP) {
      this.style.say(f, world, 'ultimate');
      this.said++;
    }
    return this.t > 0.1 + RoastBarrage.COUNT * RoastBarrage.GAP + 0.25;
  }

  frame(): 'super' {
    return 'super';
  }
}
