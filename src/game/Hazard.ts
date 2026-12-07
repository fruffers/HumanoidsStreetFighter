import type { Box } from '../core/math';
import type { PlayerSlot } from '../core/types';
import type { ProjectileLook } from '../data/robots';
import { GAME } from './config';

/** Anything other than a fighter's limbs that can hurt someone. */
export interface Hazard {
  /** Fighter who created it (credited with the hit). */
  readonly owner: PlayerSlot;
  /** It only hurts fighters on other teams. */
  readonly team: number;
  readonly kind: 'projectile' | 'shockwave';
  readonly damage: number;
  readonly hitsAirborne: boolean;
  /** Keeps going after a hit (hitting each enemy once) instead of vanishing. */
  readonly pierces: boolean;
  /** Fighters already hit by a piercing hazard. */
  readonly struck: Set<PlayerSlot>;
  /** Knocks the target down (default true). */
  readonly knockdown?: boolean;
  /** Counts as a super: big shield wear and chip damage (default true). */
  readonly isSuper?: boolean;
  /** Stun on a clean hit when it doesn't knock down (default 0.6 s). */
  readonly hitstun?: number;
  alive: boolean;
  x: number;
  y: number;
  dir: 1 | -1;
  /** Horizontal speed (m/s), so dodgers can judge when it will arrive. */
  readonly speed: number;
  /** Can be popped with a punch or kick (Ameca's speech bubbles). */
  readonly poppable?: boolean;
  /** Hurts feelings too: fills the target's emotional damage meter by this much. */
  readonly emotionalDamage?: number;
  age: number;
  update(dt: number): void;
  hitbox(): Box;
}

export class Projectile implements Hazard {
  readonly kind = 'projectile' as const;
  readonly hitsAirborne = true;
  readonly pierces = false;
  readonly struck = new Set<PlayerSlot>();
  alive = true;
  age = 0;
  readonly radius = 0.32;
  readonly speed = 7.5;

  /** How fast (m/s) it glides up or down to its aim height. */
  readonly climb = 3;

  constructor(
    readonly owner: PlayerSlot,
    readonly team: number,
    public x: number,
    public y: number,
    public dir: 1 | -1,
    readonly damage: number,
    readonly look: ProjectileLook,
    readonly color: string,
    /** Height it glides to after leaving the shooter's hands (the target's chest). */
    readonly aimY = y,
  ) {}

  update(dt: number): void {
    this.age += dt;
    this.x += this.dir * this.speed * dt;
    const dy = this.aimY - this.y;
    this.y += Math.sign(dy) * Math.min(Math.abs(dy), this.climb * dt);
    if (Math.abs(this.x) > GAME.maxArenaHalfWidth + 3 || this.age > 3) this.alive = false;
  }

  hitbox(): Box {
    const r = this.radius;
    return { x0: this.x - r, x1: this.x + r, y0: this.y - r, y1: this.y + r };
  }
}

/** Ground-hugging wave from a quake super – jump over it! It rolls through every grounded enemy. */
export class Shockwave implements Hazard {
  readonly kind = 'shockwave' as const;
  readonly hitsAirborne = false;
  readonly pierces = true;
  readonly struck = new Set<PlayerSlot>();
  alive = true;
  age = 0;
  y = 0;
  readonly speed = 6.5;

  constructor(readonly owner: PlayerSlot, readonly team: number, public x: number, public dir: 1 | -1, readonly damage: number, readonly color: string) {}

  update(dt: number): void {
    this.age += dt;
    this.x += this.dir * this.speed * dt;
    if (Math.abs(this.x) > GAME.maxArenaHalfWidth + 3 || this.age > 1.8) this.alive = false;
  }

  hitbox(): Box {
    return { x0: this.x - 0.35, x1: this.x + 0.35, y0: 0, y1: 0.45 };
  }
}

/** How big a roast is: a quick quip, a proper burn, or part of the super barrage. */
export type RoastSize = 'quip' | 'burn' | 'ultimate';

/** How much each size of roast fills the emotional damage meter (100 = stunned). */
const ROAST_EMOTIONAL: Record<RoastSize, number> = { quip: 34, burn: 45, ultimate: 40 };

const ROAST_SPEC: Record<RoastSize, { speed: number; w: number; h: number; knockdown: boolean; isSuper: boolean }> = {
  // Slow enough to read every word as it drifts across the stage.
  quip: { speed: 2.2, w: 1.5, h: 0.72, knockdown: false, isSuper: false },
  burn: { speed: 1.8, w: 1.9, h: 0.9, knockdown: true, isSuper: false },
  ultimate: { speed: 2.4, w: 2.2, h: 1.05, knockdown: true, isSuper: true },
};

/**
 * Ameca's Roast Mode: a speech bubble carrying a sarcastic one-liner. It flies in a
 * straight line towards where the target was when it was said – jump or move to
 * dodge it, block it, or parry it.
 */
export class RoastBubble implements Hazard {
  readonly kind = 'projectile' as const;
  readonly hitsAirborne = true;
  readonly pierces = false;
  readonly poppable = true;
  readonly emotionalDamage: number;
  readonly struck = new Set<PlayerSlot>();
  readonly knockdown: boolean;
  readonly isSuper: boolean;
  /** Quips only make you flinch briefly. */
  readonly hitstun = 0.35;
  /** Size of the bubble as drawn (metres). */
  readonly width: number;
  readonly height: number;
  alive = true;
  age = 0;
  dir: 1 | -1;
  readonly speed: number;
  private vx: number;
  private vy: number;

  constructor(
    readonly owner: PlayerSlot,
    readonly team: number,
    public x: number,
    public y: number,
    targetX: number,
    targetY: number,
    readonly damage: number,
    readonly text: string,
    readonly size: RoastSize,
    readonly color: string,
    /** Scales how much it fills the emotional damage meter. */
    emotionalScale = 1,
  ) {
    const spec = ROAST_SPEC[size];
    this.width = spec.w;
    this.height = spec.h;
    this.knockdown = spec.knockdown;
    this.isSuper = spec.isSuper;
    const dx = targetX - x;
    this.dir = dx >= 0 ? 1 : -1;
    // Always travel mostly sideways, so a bubble can be jumped over or ducked.
    const flight = Math.max(0.35, Math.abs(dx) / spec.speed);
    this.speed = spec.speed;
    this.emotionalDamage = ROAST_EMOTIONAL[size] * emotionalScale;
    this.vx = this.dir * spec.speed;
    this.vy = (targetY - y) / flight;
  }

  update(dt: number): void {
    this.age += dt;
    this.x += this.vx * dt;
    this.y = Math.max(0.2, this.y + this.vy * dt);
    if (Math.abs(this.x) > GAME.maxArenaHalfWidth + 3 || this.age > 9) this.alive = false;
  }

  /** A bit smaller than the drawn bubble, so near-misses feel fair. */
  hitbox(): Box {
    const w = this.width * 0.32;
    const h = this.height * 0.36;
    return { x0: this.x - w, x1: this.x + w, y0: this.y - h, y1: this.y + h };
  }
}
