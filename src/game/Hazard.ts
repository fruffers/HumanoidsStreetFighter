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
  alive: boolean;
  x: number;
  y: number;
  dir: 1 | -1;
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
  private speed = 7.5;

  constructor(
    readonly owner: PlayerSlot,
    readonly team: number,
    public x: number,
    public y: number,
    public dir: 1 | -1,
    readonly damage: number,
    readonly look: ProjectileLook,
    readonly color: string,
  ) {}

  update(dt: number): void {
    this.age += dt;
    this.x += this.dir * this.speed * dt;
    if (Math.abs(this.x) > GAME.stageHalfWidth + 3 || this.age > 3) this.alive = false;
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
  private speed = 6.5;

  constructor(readonly owner: PlayerSlot, readonly team: number, public x: number, public dir: 1 | -1, readonly damage: number, readonly color: string) {}

  update(dt: number): void {
    this.age += dt;
    this.x += this.dir * this.speed * dt;
    if (Math.abs(this.x) > GAME.stageHalfWidth + 2 || this.age > 1.8) this.alive = false;
  }

  hitbox(): Box {
    return { x0: this.x - 0.35, x1: this.x + 0.35, y0: 0, y1: 0.45 };
  }
}
