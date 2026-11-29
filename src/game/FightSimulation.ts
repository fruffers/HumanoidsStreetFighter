import { EventBus } from '../core/EventBus';
import { clamp } from '../core/math';
import type { PlayerSlot } from '../core/types';
import type { RobotDefinition } from '../data/robots';
import { CombatSystem } from './CombatSystem';
import { GAME } from './config';
import type { FighterController } from './controllers';
import { Fighter, type FighterOptions, type FighterWorld, type HitSpec } from './Fighter';
import { neutralIntent, type FighterIntent } from './FighterIntent';
import type { GameEvents } from './GameEvents';
import type { Hazard } from './Hazard';
import type { MatchRules, RulesHost } from './rules/MatchRules';
import { createSuper } from './supers';

/** Someone taking part in the match: a robot, who drives it, and their team. */
export interface Participant {
  robot: RobotDefinition;
  controller: FighterController;
  options: FighterOptions;
}

export interface SimulationOptions {
  participants: Participant[];
  gravityScale: number;
  /** Builds the game mode's rules (rounds, waves, boss...) for this match. */
  rules: (host: RulesHost) => MatchRules;
  /** Highest point (metres) a robot's head can reach: the top of the stage picture. */
  ceiling?: number;
  /** Half the width of the fighting area (metres); defaults to GAME.stageHalfWidth. */
  arenaHalfWidth?: number;
  /** Furthest apart the fighters can be (one screen): its edges act as walls. */
  maxSpread?: number;
}

/**
 * The pure game model of one match with any number of fighters on any number of
 * teams. Knows nothing about rendering, audio or the DOM – presentation layers
 * subscribe to `events` and read public state.
 */
export class FightSimulation implements FighterWorld, RulesHost {
  readonly events = new EventBus<GameEvents>();
  /** Every fighter ever in the match, indexed by slot (wave enemies are appended). */
  readonly fighters: Fighter[] = [];
  readonly rules: MatchRules;
  readonly hazards: Hazard[] = [];
  readonly gravity: number;
  private readonly ceiling: number;
  /** Fighters can't go further than this from the centre. */
  readonly arenaHalfWidth: number;
  /** Furthest apart the fighters can be: the edges of the screen act as walls. */
  readonly maxSpread: number;
  private combat: CombatSystem;
  private controllers: FighterController[] = [];
  /** Presses made during hit-stop / super-freeze, so kombo inputs are never lost. */
  private frozenPresses: FighterIntent[] = [];
  /** Enemy pairs currently overlapping because one sprinted through the other. */
  private passingThrough = new Set<string>();
  hitstop = 0;
  superFreeze: { slot: PlayerSlot; t: number } | null = null;
  paused = false;
  elapsed = 0;

  constructor(opts: SimulationOptions) {
    this.gravity = GAME.gravity * opts.gravityScale;
    this.ceiling = opts.ceiling ?? Infinity;
    this.arenaHalfWidth = opts.arenaHalfWidth ?? GAME.stageHalfWidth;
    this.maxSpread = opts.maxSpread ?? Infinity;
    this.combat = new CombatSystem(this.events);
    for (const p of opts.participants) this.addFighter(p);
    this.rules = opts.rules(this);
    this.events.on('superStart', ({ slot }) => {
      this.superFreeze = { slot, t: GAME.superFreeze };
    });
  }

  start(): void {
    this.rules.start();
  }

  /** Adds a fighter mid-match (e.g. the next wave of ducks). */
  addFighter(p: Participant): Fighter {
    const slot = this.fighters.length;
    const f = new Fighter(slot, p.robot, () => createSuper(p.robot), p.options);
    this.fighters.push(f);
    this.controllers.push(p.controller);
    this.frozenPresses.push(neutralIntent());
    this.events.emit('fighterAdded', { slot });
    return f;
  }

  /** Fighters still on the stage (knocked-out ones included until removed). */
  get present(): Fighter[] {
    return this.fighters.filter((f) => !f.removed);
  }

  /** Leftmost and rightmost fighters still in the fight (optionally of one team). */
  private spread(team?: number): { lo: number; hi: number } {
    let lo = Infinity;
    let hi = -Infinity;
    for (const f of this.fighters) {
      if (f.removed || f.health <= 0 || (team !== undefined && f.team !== team)) continue;
      lo = Math.min(lo, f.x);
      hi = Math.max(hi, f.x);
    }
    return { lo, hi };
  }

  /** Where something entering from one side should appear: the edge of the screen around `team` (or everyone). */
  entryX(side: 1 | -1, team?: number): number {
    const { lo, hi } = this.spread(team);
    const limit = this.arenaHalfWidth - 0.2;
    if (!Number.isFinite(lo)) return side * limit;
    const edge = side === 1 ? lo + this.maxSpread - 0.3 : hi - this.maxSpread + 0.3;
    return clamp(edge, -limit, limit);
  }

  // --- FighterWorld -----------------------------------------------------------
  nearestEnemy(self: Fighter): Fighter | null {
    let best: Fighter | null = null;
    let bestDist = Infinity;
    for (const f of this.fighters) {
      if (f.team === self.team || !f.isActive) continue;
      const d = Math.abs(f.x - self.x);
      if (d < bestDist) {
        best = f;
        bestDist = d;
      }
    }
    return best;
  }

  spawn(hazard: Hazard): void {
    this.hazards.push(hazard);
  }

  strike(attacker: Fighter, defender: Fighter, hit: HitSpec): 'hit' | 'blocked' {
    return this.combat.strike(attacker, defender, hit);
  }

  private intentFor(f: Fighter, dt: number): FighterIntent {
    return this.controllers[f.slot].next(dt, { self: f, opponent: this.nearestEnemy(f), hazards: this.hazards });
  }

  private bufferFrozenInput(): void {
    if (!this.rules.inputEnabled) return;
    for (const f of this.present) {
      const i = this.intentFor(f, 0);
      const p = this.frozenPresses[f.slot];
      p.punch ||= i.punch;
      p.kick ||= i.kick;
      p.jump ||= i.jump;
      p.super ||= i.super;
    }
  }

  // ---------------------------------------------------------------------------
  step(realDt: number): void {
    if (this.paused) return;
    this.elapsed += realDt;

    if (this.superFreeze) {
      this.superFreeze.t -= realDt;
      if (this.superFreeze.t <= 0) this.superFreeze = null;
      this.bufferFrozenInput();
      return;
    }
    if (this.hitstop > 0) {
      this.hitstop -= realDt;
      this.bufferFrozenInput();
      return;
    }

    this.rules.update(realDt);
    const dt = realDt * this.rules.timeScale;
    const inputOn = this.rules.inputEnabled;
    const fighters = this.present;
    // Where the group stands before moving: nobody may stray further than one screen
    // (maxSpread) from the others, so the screen's edges act as walls on long stages.
    const { lo, hi } = this.spread();

    for (const f of fighters) {
      // Knocked-out fighters stop listening to their controller.
      const intent = inputOn && f.health > 0 ? this.intentFor(f, dt) : neutralIntent();
      // Replay any button presses made while the action was frozen.
      const held = this.frozenPresses[f.slot];
      intent.punch ||= held.punch;
      intent.kick ||= held.kick;
      intent.jump ||= held.jump;
      intent.super ||= held.super;
      this.frozenPresses[f.slot] = neutralIntent();
      f.update(dt, intent, this);
    }

    // Enemies can't walk through each other; team-mates can pass freely.
    for (let i = 0; i < fighters.length; i++) {
      for (let j = i + 1; j < fighters.length; j++) {
        if (fighters[i].team !== fighters[j].team) this.separate(fighters[i], fighters[j]);
      }
    }
    const wallLo = hi - this.maxSpread;
    const wallHi = lo + this.maxSpread;
    for (const f of fighters) {
      if (f.health > 0 && Number.isFinite(wallLo)) f.x = clamp(f.x, wallLo, wallHi);
      f.x = clamp(f.x, -this.arenaHalfWidth, this.arenaHalfWidth);
      // Bonk! Nobody floats off the top of the picture (matters in Moon gravity).
      if (f.y + f.height > this.ceiling) {
        f.y = Math.max(0, this.ceiling - f.height);
        f.vy = Math.min(f.vy, 0);
      }
    }

    for (const h of this.hazards) h.update(dt);
    const phase = this.rules.phase;
    if (phase === 'fight' || phase === 'roundEnd' || phase === 'waveClear') {
      for (const a of fighters) {
        if (a.health <= 0) continue;
        for (const d of fighters) if (d.team !== a.team) this.combat.resolveMelee(a, d);
      }
      this.combat.resolvePops(this.hazards, this.fighters);
      this.combat.resolveHazards(this.hazards, this.fighters);
    }
    for (let i = this.hazards.length - 1; i >= 0; i--) if (!this.hazards[i].alive) this.hazards.splice(i, 1);

    if (this.combat.pendingHitstop > 0) {
      this.hitstop = this.combat.pendingHitstop;
      this.combat.pendingHitstop = 0;
    }
  }

  /**
   * Keeps bodies from overlapping (pushes them apart) – except that a sprinting
   * robot runs straight through anyone, ducks and bosses included. A pair that
   * passed through each other stays "ghosted" until they no longer overlap, so
   * nobody gets shoved sideways when the sprint ends.
   */
  private separate(a: Fighter, b: Fighter) {
    if (a.health <= 0 || b.health <= 0) return;
    const minGap = (a.stats.hurtWidth + b.stats.hurtWidth) * 0.42;
    const ha = a.hurtbox();
    const hb = b.hurtbox();
    const verticalOverlap = ha.y0 < hb.y1 && ha.y1 > hb.y0;
    const dx = b.x - a.x;
    const overlapping = verticalOverlap && Math.abs(dx) < minGap;
    const key = a.slot < b.slot ? `${a.slot}:${b.slot}` : `${b.slot}:${a.slot}`;
    if (!overlapping) {
      this.passingThrough.delete(key);
      return;
    }
    if (a.state === 'sprint' || b.state === 'sprint') this.passingThrough.add(key);
    if (this.passingThrough.has(key)) return;
    const push = (minGap - Math.abs(dx)) / 2;
    const dir = dx === 0 ? (a.facing === 1 ? 1 : -1) : Math.sign(dx);
    a.x -= dir * push;
    b.x += dir * push;
    // Pinned against a wall: the other fighter takes the whole push.
    const lim = this.arenaHalfWidth;
    if (Math.abs(a.x) > lim) { b.x += a.x - Math.sign(a.x) * lim; a.x = Math.sign(a.x) * lim; }
    if (Math.abs(b.x) > lim) { a.x += b.x - Math.sign(b.x) * lim; b.x = Math.sign(b.x) * lim; }
  }
}
