import type { Box } from '../core/math';
import type { PlayerSlot } from '../core/types';
import type { ProjectileLook } from '../data/robots';
import { GAME } from './config';

/** Anything other than a fighter's limbs that can hurt someone. */
export interface Hazard {
  readonly owner: PlayerSlot;
  readonly kind: 'projectile' | 'shockwave';
  readonly damage: number;
  readonly hitsAirborne: boolean;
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
  alive = true;
  age = 0;
  readonly radius = 0.32;
  private speed = 7.5;

  constructor(
    readonly owner: PlayerSlot,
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

/** Ground-hugging wave from a quake super – jump over it! */
export class Shockwave implements Hazard {
  readonly kind = 'shockwave' as const;
  readonly hitsAirborne = false;
  alive = true;
  age = 0;
  y = 0;
  private speed = 6.5;

  constructor(readonly owner: PlayerSlot, public x: number, public dir: 1 | -1, readonly damage: number, readonly color: string) {}

  update(dt: number): void {
    this.age += dt;
    this.x += this.dir * this.speed * dt;
    if (Math.abs(this.x) > GAME.stageHalfWidth + 2 || this.age > 1.6) this.alive = false;
  }

  hitbox(): Box {
    return { x0: this.x - 0.35, x1: this.x + 0.35, y0: 0, y1: 0.45 };
  }
}
