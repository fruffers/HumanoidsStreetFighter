import type { Difficulty } from '../core/types';
import type { InputFrame } from '../input/InputTypes';
import { GAME } from './config';
import type { Fighter } from './Fighter';
import { neutralIntent, type FighterIntent } from './FighterIntent';
import type { Hazard } from './Hazard';
import { MOVES } from './moves';

/** Read-only view of the match the controllers can look at. */
export interface ControllerContext {
  self: Fighter;
  /** Nearest enemy still in the fight (null when there is nobody left to fight). */
  opponent: Fighter | null;
  hazards: readonly Hazard[];
}

/** Anything that can drive a fighter: a human pad/keyboard or the CPU. */
export interface FighterController {
  readonly isHuman: boolean;
  next(dt: number, ctx: ControllerContext): FighterIntent;
}

/** Converts a player's devices into intents (incl. double-tap-to-sprint). */
export class HumanController implements FighterController {
  readonly isHuman = true;
  private lastTapDir: -1 | 0 | 1 = 0;
  private lastTapTime = -10;
  private sprinting = false;
  private time = 0;
  private lastPressedDir: -1 | 1 = 1;

  /** @param read returns this player's input for the frame (whichever devices they use). */
  constructor(private read: () => InputFrame) {}

  next(dt: number): FighterIntent {
    this.time += dt;
    const { held, pressed } = this.read();
    // Left and right held together (two controllers, or a drifting stick plus the d-pad):
    // the one pressed most recently wins, instead of cancelling each other out.
    if (pressed.left && !pressed.right) this.lastPressedDir = -1;
    if (pressed.right && !pressed.left) this.lastPressedDir = 1;
    const dir: -1 | 0 | 1 = held.left && held.right ? this.lastPressedDir : held.left ? -1 : held.right ? 1 : 0;
    const tapDir: -1 | 0 | 1 = pressed.left ? -1 : pressed.right ? 1 : 0;
    if (tapDir !== 0) {
      this.sprinting = tapDir === this.lastTapDir && this.time - this.lastTapTime < GAME.doubleTapWindow;
      this.lastTapDir = tapDir;
      this.lastTapTime = this.time;
    }
    if (dir === 0) this.sprinting = false;
    return {
      dir,
      down: held.down,
      // Sprint: hold the sprint button, or double-tap a direction.
      sprint: held.sprint || this.sprinting,
      block: held.block,
      jump: pressed.up || pressed.jump,
      punch: pressed.punch,
      kick: pressed.kick,
      super: pressed.super || (pressed.punch && held.kick) || (pressed.kick && held.punch),
    };
  }
}

interface DifficultyProfile {
  reaction: number;
  blockChance: number;
  antiAirChance: number;
  aggression: number;
  comboChance: number;
  dodgeChance: number;
  /** Chance to try a timed counterattack when it sees a blow about to land. */
  counterChance: number;
}

/** CPU personalities: the three difficulties plus the duck horde and the giant boss. */
export type AIProfileName = Difficulty | 'duck' | 'boss';

const PROFILES: Record<AIProfileName, DifficultyProfile> = {
  easy: { reaction: 0.5, blockChance: 0.15, antiAirChance: 0.15, aggression: 0.45, comboChance: 0.2, dodgeChance: 0.15, counterChance: 0.05 },
  normal: { reaction: 0.3, blockChance: 0.45, antiAirChance: 0.4, aggression: 0.65, comboChance: 0.5, dodgeChance: 0.45, counterChance: 0.15 },
  hard: { reaction: 0.16, blockChance: 0.72, antiAirChance: 0.7, aggression: 0.8, comboChance: 0.8, dodgeChance: 0.75, counterChance: 0.35 },
  // Ducks: reckless little biters – they never block and just keep coming.
  duck: { reaction: 0.4, blockChance: 0, antiAirChance: 0.1, aggression: 0.8, comboChance: 0.25, dodgeChance: 0.15, counterChance: 0 },
  // The boss: slow to think, never blocks, hits very hard and stomps when charged.
  boss: { reaction: 0.6, blockChance: 0, antiAirChance: 0.35, aggression: 0.6, comboChance: 0.35, dodgeChance: 0, counterChance: 0 },
};

type Plan = { at: number; intent: Partial<FighterIntent> }[];

/**
 * An enemy projectile heading for this fighter that will arrive in under half a
 * second – the moment to jump over it or block (works for fast beams and slow roasts).
 */
function arrivingSoon(h: Hazard, self: Fighter): boolean {
  if (h.team === self.team || !h.alive || Math.sign(self.x - h.x) !== h.dir) return false;
  const gap = Math.abs(self.x - h.x) - self.stats.hurtWidth / 2;
  // Closing speed includes this fighter running towards it.
  const towards = Math.max(0, self.vx * Math.sign(h.x - self.x));
  return gap / Math.max(0.5, h.speed + towards) < 0.45;
}

/**
 * A simple but lively CPU opponent. Every "reaction" interval it looks at the
 * situation and commits to a short plan (walk in, combo, block, jump...).
 */
export class AIController implements FighterController {
  readonly isHuman = false;
  private profile: DifficultyProfile;
  private thinkTimer = 0.4;
  private plan: Plan = [];
  private planTime = 0;
  private hold: Partial<FighterIntent> = {};
  private holdTimer = 0;

  constructor(profile: AIProfileName) {
    this.profile = PROFILES[profile];
  }

  next(dt: number, ctx: ControllerContext): FighterIntent {
    const intent = neutralIntent();
    if (!ctx.opponent) return intent; // nobody left to fight: stand and wait
    this.thinkTimer -= dt;
    this.holdTimer -= dt;
    if (this.holdTimer <= 0) this.hold = {};

    if (this.plan.length) {
      this.planTime += dt;
      while (this.plan.length && this.plan[0].at <= this.planTime) Object.assign(intent, this.plan.shift()!.intent);
    }
    if (this.thinkTimer <= 0 && !this.plan.length) {
      this.thinkTimer = this.profile.reaction * (0.6 + Math.random() * 0.8);
      this.think(ctx);
    }
    // Continuous "held" inputs (walking / blocking / crouching) are converted to world direction.
    const { self } = ctx;
    const opponent = ctx.opponent;
    const toward: -1 | 1 = opponent.x >= self.x ? 1 : -1;
    if (this.hold.dir !== undefined) intent.dir = (this.hold.dir === 0 ? 0 : this.hold.dir === 1 ? toward : -toward) as -1 | 0 | 1;
    if (this.hold.sprint) intent.sprint = true;
    if (this.hold.down) intent.down = true;
    if (this.hold.block) intent.block = true;
    if (intent.dir === 0 && intent.sprint) intent.dir = toward;
    return intent;
  }

  private startPlan(steps: Plan) {
    this.plan = steps;
    this.planTime = 0;
  }

  /** hold.dir is RELATIVE here: 1 = toward opponent, -1 = away. */
  private holdFor(seconds: number, h: Partial<FighterIntent>) {
    this.hold = h;
    this.holdTimer = seconds;
  }

  /**
   * Rooted Roast Mode (the Ameca boss stands still and fights with words): raise the guard against
   * anything incoming, otherwise keep the roasts coming, and BRUTAL HONESTY when charged.
   */
  private thinkRoast({ self, opponent, hazards }: ControllerContext) {
    if (!opponent) return;
    const p = this.profile;
    const dist = Math.abs(opponent.x - self.x);
    const incoming = hazards.some((h) => arrivingSoon(h, self));
    const closeThreat = opponent.isAttacking && dist < 2.2;
    const guardChance = incoming ? p.blockChance : closeThreat ? p.blockChance * 0.35 : 0;
    if (guardChance > 0 && !self.guardBroken && Math.random() < guardChance) {
      this.holdFor(0.45, { block: true });
      return;
    }
    if (self.meter >= GAME.maxMeter && Math.random() < 0.5 + 0.3 * p.aggression) {
      this.startPlan([{ at: 0, intent: { super: true } }]);
      return;
    }
    if (Math.random() < 0.35 + 0.6 * p.aggression) {
      // Heavier burns more often at range; quick quips up close.
      const burn = Math.random() < (dist > 2.5 ? 0.45 : 0.25);
      this.startPlan([{ at: 0, intent: { [burn ? 'kick' : 'punch']: true } }]);
    }
  }

  private think(ctx: ControllerContext) {
    if (ctx.self.roast?.rooted) return this.thinkRoast(ctx);
    const { self, opponent, hazards } = ctx;
    if (!opponent) return;
    const p = this.profile;
    const dist = Math.abs(opponent.x - self.x);
    const reachH = self.isGiant ? Math.min(self.height, 2.4) : self.height;
    const reach = self.stats.hurtWidth * 0.5 + MOVES.frontKick.reachBase + MOVES.frontKick.reach * reachH + opponent.stats.hurtWidth * 0.4;
    const punchReach = self.stats.hurtWidth * 0.5 + MOVES.jab.reachBase + MOVES.jab.reach * reachH + opponent.stats.hurtWidth * 0.4;
    const r = Math.random();
    // A worn-out shield is no use: stop leaning on the guard and back off instead.
    const shieldWeak = self.guardBroken || self.shieldFraction < 0.35;
    const blockChance = shieldWeak ? p.blockChance * 0.25 : p.blockChance;

    // 1. Incoming super projectile / shockwave: dodge or block.
    const threat = hazards.find((h) => arrivingSoon(h, self));
    if (threat) {
      // A speech bubble: punch it out of the air!
      if (threat.poppable && self.grounded && Math.random() < p.dodgeChance + 0.2) {
        this.startPlan([{ at: 0, intent: { punch: true } }]);
        return;
      }
      if (Math.random() < p.dodgeChance) {
        // Jump over it towards the shooter – the classic way to close in.
        this.startPlan([{ at: 0, intent: { jump: true } }]);
        this.holdFor(0.5, { dir: 1 });
      } else if (Math.random() < blockChance) this.holdFor(0.6, { block: true });
      return;
    }

    // 2a. A blow is about to land: try a parry (a fresh Block press at the last moment).
    const om = opponent.move;
    const landingSoon = opponent.state === 'attack' && !!om && !om.air && opponent.stateTime < om.startup && om.startup - opponent.stateTime < 0.15;
    if (landingSoon && dist < reach + 0.6 && Math.random() < p.counterChance) {
      this.holdFor(0.3, { block: true });
      return;
    }

    // 2b. Opponent attacking nearby: block (or just back off if the shield is nearly gone).
    if (opponent.isAttacking && dist < reach + 0.6 && Math.random() < p.blockChance) {
      if (shieldWeak) {
        this.holdFor(0.4, { dir: -1, sprint: Math.random() < 0.4 });
        return;
      }
      // Sometimes raise the guard, sometimes just hold back. A blow landing right now is
      // met by holding back, so a plain block never turns into an accidental parry.
      this.holdFor(0.4, !landingSoon && Math.random() < 0.55 ? { block: true } : { dir: -1 });
      return;
    }

    // 3. Anti-air.
    if (!opponent.grounded && opponent.vy < 1 && dist < reach + 0.5 && Math.random() < p.antiAirChance) {
      this.startPlan([{ at: 0, intent: { down: true, punch: true } }]);
      return;
    }

    // 4. Super when it makes sense.
    if (self.meter >= GAME.maxMeter && Math.random() < 0.5 * p.aggression + 0.2) {
      const kind = self.robot.superKind;
      const good = kind === 'beam' ? dist > 1.4 : kind === 'rush' ? dist < 4.5 && opponent.grounded : dist < 4.5 && opponent.grounded;
      if (good) {
        this.startPlan([{ at: 0, intent: { super: true } }]);
        return;
      }
    }

    // 4b. Roast Mode: from range, roast them (Super) – sometimes a heavy burn (Down + Super).
    if (self.roast && dist > 1.6 && Math.random() < 0.3 + 0.4 * p.aggression) {
      const burn = Math.random() < 0.35;
      if (self.roast.ready(burn ? 'burn' : 'quip')) {
        this.startPlan([{ at: 0, intent: { super: true, down: burn } }]);
        return;
      }
    }

    // 5. In range: attack.
    if (dist < reach && r < p.aggression) {
      const usePunch = dist < punchReach && Math.random() < 0.55;
      const combo = Math.random() < p.comboChance;
      const button: keyof FighterIntent = usePunch ? 'punch' : 'kick';
      const other: keyof FighterIntent = usePunch ? 'kick' : 'punch';
      const steps: Plan = [{ at: 0, intent: { [button]: true } }];
      if (combo) {
        // Kombo strings – sometimes mixing punches and kicks.
        steps.push({ at: 0.14, intent: { [Math.random() < 0.3 ? other : button]: true } });
        if (Math.random() < 0.7) steps.push({ at: 0.3, intent: { [Math.random() < 0.3 ? other : button]: true } });
      } else if (Math.random() < 0.25) {
        steps[0].intent.down = true; // uppercut / spin kick
      }
      this.startPlan(steps);
      return;
    }

    // 6. Too far: close the gap (sometimes with a jump-in).
    if (dist >= reach) {
      if (dist > 2.2 && Math.random() < 0.08 * p.aggression) {
        // Jump in (sometimes with a double jump) and kick on the way down.
        const dbl = Math.random() < 0.4;
        this.startPlan(dbl
          ? [{ at: 0, intent: { jump: true } }, { at: 0.22, intent: { jump: true } }, { at: 0.5, intent: { kick: true } }]
          : [{ at: 0, intent: { jump: true } }, { at: 0.3, intent: { kick: true } }]);
        this.holdFor(0.5, { dir: 1 });
      } else {
        this.holdFor(0.25 + Math.random() * 0.35, { dir: 1, sprint: dist > 3.2 && Math.random() < 0.6 });
      }
      return;
    }

    // 7. Otherwise footsies: small step back, crouch or wait.
    if (Math.random() < 0.4) this.holdFor(0.25, { dir: -1 });
    else if (Math.random() < 0.2) this.holdFor(0.3, { down: true });
  }
}
