import type { FrameName } from '../core/types';
import type { RobotDefinition, SuperKind } from '../data/robots';
import type { Fighter, FighterWorld, HitSpec } from './Fighter';
import { GAME } from './config';
import { Projectile, Shockwave } from './Hazard';

/** Strategy for a fighter's super move. Runs after the dramatic super-freeze. */
export interface SuperMove {
  begin(f: Fighter, world: FighterWorld): void;
  /** Returns true when the move is finished. */
  update(dt: number, f: Fighter, world: FighterWorld): boolean;
  frame(f: Fighter): FrameName;
}

/** Fires a big energy projectile (orb, heart, football, star...). */
class BeamSuper implements SuperMove {
  private t = 0;
  private fired = false;

  begin(): void {}

  update(dt: number, f: Fighter, world: FighterWorld): boolean {
    this.t += dt;
    if (!this.fired) {
      this.fired = true;
      const robot = f.robot;
      const handY = f.y + Math.max(0.35, f.height * 0.55);
      // Aim at the target's chest: a tiny robot's beam rises to meet a tall one (instead of
      // skimming the floor, where any hop clears it) and a tall robot's dips to a tiny one
      // (instead of sailing over its head).
      const target = world.nearestEnemy(f);
      const aimY = target ? Math.max(0.35, target.y + target.height * 0.5) : handY;
      world.spawn(new Projectile(
        f.slot,
        f.team,
        f.x + f.facing * (f.stats.hurtWidth * 0.5 + 0.35),
        handY,
        f.facing,
        GAME.superDamage.beam * f.stats.damageMult,
        robot.projectile ?? 'orb',
        robot.accent,
        aimY,
      ));
      world.events.emit('superFire', { slot: f.slot });
      world.events.emit('sfx', { name: 'projectile' });
    }
    return this.t > 0.5;
  }

  frame(): FrameName {
    return 'super';
  }
}

/** Dashes across the stage and unleashes a three-hit flurry on contact. */
class RushSuper implements SuperMove {
  private t = 0;
  private phase: 'dash' | 'combo' | 'recover' = 'dash';
  private hits = 0;
  private comboT = 0;
  private finisher: FrameName = 'punch3';
  /** Whoever the dash connected with – the flurry stays on them. */
  private target: Fighter | null = null;

  begin(f: Fighter): void {
    this.finisher = f.robot.stats.power >= f.robot.stats.speed ? 'punch3' : 'kick3';
  }

  update(dt: number, f: Fighter, world: FighterWorld): boolean {
    this.t += dt;
    const opp = this.target ?? world.nearestEnemy(f);
    if (!opp) {
      f.vx = 0;
      return this.t > 0.3;
    }
    if (this.phase === 'dash') {
      f.vx = f.facing * 10.5;
      if (this.t > 0.02 && Math.floor(this.t / 0.08) !== Math.floor((this.t - dt) / 0.08)) {
        world.events.emit('dust', { x: f.x, y: 0, dir: -f.facing });
      }
      const gap = Math.abs(opp.x - f.x) - (f.stats.hurtWidth + opp.stats.hurtWidth) / 2;
      const verticalOverlap = opp.y < f.y + f.height && opp.y + opp.height > f.y;
      if (gap < 0.25 && verticalOverlap && opp.canBeHit) {
        this.target = opp;
        this.phase = 'combo';
        f.vx = 0;
        this.comboT = 0;
      } else if (this.t > 0.65) {
        this.phase = 'recover';
        this.t = 0;
        f.vx = 0;
      }
      return false;
    }
    if (this.phase === 'combo') {
      this.comboT += dt;
      f.vx = 0;
      const schedule = [0, 0.16, 0.34];
      while (this.hits < schedule.length && this.comboT >= schedule[this.hits]) {
        const last = this.hits === schedule.length - 1;
        const spec: HitSpec = {
          damage: (last ? GAME.superDamage.rushFinisher : GAME.superDamage.rushHit) * f.stats.damageMult,
          hitstun: 0.55, blockstun: 0.25,
          knockback: last ? 4.2 : 0.4,
          knockdown: last,
          impact: last ? 'super' : 'heavy',
          x: (f.x + opp.x) / 2,
          y: opp.y + opp.height * 0.6,
          isSuper: true,
        };
        const result = world.strike(f, opp, spec);
        this.hits++;
        if (result === 'blocked') {
          this.phase = 'recover';
          this.t = 0;
          return false;
        }
      }
      if (this.comboT > 0.62) {
        this.phase = 'recover';
        this.t = 0;
      }
      return false;
    }
    f.vx *= Math.exp(-10 * dt);
    return this.t > 0.3;
  }

  frame(f: Fighter): FrameName {
    if (this.phase === 'dash') return Math.floor(f.stateTime / 0.07) % 2 === 0 ? 'sprint1' : 'sprint2';
    if (this.phase === 'combo') return (['punch1', 'punch2', this.finisher] as FrameName[])[Math.max(0, this.hits - 1)];
    return this.hits >= 3 ? 'win' : 'land';
  }
}

/** Leaps up and slams down, sending shockwaves along the ground. Jump to dodge! */
class QuakeSuper implements SuperMove {
  private t = 0;
  private phase: 'rise' | 'slam' | 'recover' = 'rise';

  begin(f: Fighter): void {
    f.vy = 7.5;
    f.y = Math.max(f.y, 0.01);
  }

  update(dt: number, f: Fighter, world: FighterWorld): boolean {
    this.t += dt;
    f.vx = 0;
    if (this.phase === 'rise') {
      f.vy -= world.gravity * dt;
      if (f.vy < 0) {
        this.phase = 'slam';
        f.vy = -17;
      }
      return false;
    }
    if (this.phase === 'slam') {
      if (f.y <= 0.0001) {
        f.y = 0;
        f.vy = 0;
        this.phase = 'recover';
        this.t = 0;
        const dmg = GAME.superDamage.quake * f.stats.damageMult;
        world.spawn(new Shockwave(f.slot, f.team, f.x + 0.3, 1, dmg, f.robot.accent));
        world.spawn(new Shockwave(f.slot, f.team, f.x - 0.3, -1, dmg, f.robot.accent));
        world.events.emit('shockwave', { x: f.x, y: 0 });
        world.events.emit('shake', { amount: 0.4 });
        world.events.emit('sfx', { name: 'shockwave' });
        world.events.emit('superFire', { slot: f.slot });
      }
      return false;
    }
    return this.t > 0.45;
  }

  frame(): FrameName {
    return this.phase === 'rise' ? 'jump2' : 'super';
  }
}

/** Factory: picks the strategy declared in the robot's data (open for new kinds). */
export function createSuper(robot: RobotDefinition): SuperMove {
  return createSuperOfKind(robot.superKind);
}

/** A super of a given kind (e.g. for a boss that changes tactics mid-fight). */
export function createSuperOfKind(kind: SuperKind): SuperMove {
  switch (kind) {
    case 'beam':
      return new BeamSuper();
    case 'rush':
      return new RushSuper();
    case 'quake':
      return new QuakeSuper();
  }
}
