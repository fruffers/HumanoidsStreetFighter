import { EventBus } from '../core/EventBus';
import { clamp } from '../core/math';
import type { PlayerSlot } from '../core/types';
import type { RobotDefinition } from '../data/robots';
import { CombatSystem } from './CombatSystem';
import { GAME } from './config';
import type { FighterController } from './controllers';
import { Fighter, type FighterWorld, type HitSpec } from './Fighter';
import { neutralIntent, type FighterIntent } from './FighterIntent';
import type { GameEvents } from './GameEvents';
import type { Hazard } from './Hazard';
import { MatchDirector } from './MatchDirector';
import { createSuper } from './supers';

export interface SimulationOptions {
  robots: [RobotDefinition, RobotDefinition];
  controllers: [FighterController, FighterController];
  gravityScale: number;
}

/**
 * The pure game model of one match. Knows nothing about rendering, audio or
 * the DOM – presentation layers subscribe to `events` and read public state.
 */
export class FightSimulation implements FighterWorld {
  readonly events = new EventBus<GameEvents>();
  readonly fighters: [Fighter, Fighter];
  readonly director: MatchDirector;
  readonly hazards: Hazard[] = [];
  readonly gravity: number;
  private combat: CombatSystem;
  private controllers: [FighterController, FighterController];
  hitstop = 0;
  superFreeze: { slot: PlayerSlot; t: number } | null = null;
  paused = false;
  elapsed = 0;

  constructor(opts: SimulationOptions) {
    this.gravity = GAME.gravity * opts.gravityScale;
    this.controllers = opts.controllers;
    this.fighters = [
      new Fighter(0, opts.robots[0], () => createSuper(opts.robots[0])),
      new Fighter(1, opts.robots[1], () => createSuper(opts.robots[1])),
    ];
    this.combat = new CombatSystem(this.events);
    this.director = new MatchDirector(this.fighters, this.events);
    this.events.on('superStart', ({ slot }) => {
      this.superFreeze = { slot, t: GAME.superFreeze };
    });
  }

  start(): void {
    this.director.startRound();
  }

  // --- FighterWorld -----------------------------------------------------------
  opponentOf(slot: PlayerSlot): Fighter {
    return this.fighters[slot === 0 ? 1 : 0];
  }

  spawn(hazard: Hazard): void {
    this.hazards.push(hazard);
  }

  strike(attacker: Fighter, defender: Fighter, hit: HitSpec): 'hit' | 'blocked' {
    return this.combat.strike(attacker, defender, hit);
  }

  /** Presses made during hit-stop / super-freeze, so kombo inputs are never lost. */
  private frozenPresses: [FighterIntent, FighterIntent] = [neutralIntent(), neutralIntent()];

  private bufferFrozenInput(): void {
    if (!this.director.inputEnabled) return;
    for (const f of this.fighters) {
      const i = this.controllers[f.slot].next(0, { self: f, opponent: this.opponentOf(f.slot), hazards: this.hazards });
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

    this.director.update(realDt);
    const dt = realDt * this.director.timeScale;
    const [a, b] = this.fighters;
    const inputOn = this.director.inputEnabled;

    for (const f of this.fighters) {
      const ctrl = this.controllers[f.slot];
      const intent = inputOn ? ctrl.next(dt, { self: f, opponent: this.opponentOf(f.slot), hazards: this.hazards }) : neutralIntent();
      // Replay any button presses made while the action was frozen.
      const held = this.frozenPresses[f.slot];
      intent.punch ||= held.punch;
      intent.kick ||= held.kick;
      intent.jump ||= held.jump;
      intent.super ||= held.super;
      this.frozenPresses[f.slot] = neutralIntent();
      f.update(dt, intent, this);
    }

    this.separate(a, b);
    for (const f of this.fighters) f.x = clamp(f.x, -GAME.stageHalfWidth, GAME.stageHalfWidth);

    for (const h of this.hazards) h.update(dt);
    if (this.director.phase === 'fight' || this.director.phase === 'roundEnd') {
      this.combat.resolveMelee(a, b);
      this.combat.resolveMelee(b, a);
      this.combat.resolveHazards(this.hazards, this.fighters);
    }
    for (let i = this.hazards.length - 1; i >= 0; i--) if (!this.hazards[i].alive) this.hazards.splice(i, 1);

    if (this.combat.pendingHitstop > 0) {
      this.hitstop = this.combat.pendingHitstop;
      this.combat.pendingHitstop = 0;
    }
  }

  /** Keeps bodies from overlapping and limits how far apart fighters can drift. */
  private separate(a: Fighter, b: Fighter) {
    const minGap = (a.stats.hurtWidth + b.stats.hurtWidth) * 0.42;
    const ha = a.hurtbox();
    const hb = b.hurtbox();
    const verticalOverlap = ha.y0 < hb.y1 && ha.y1 > hb.y0;
    const dx = b.x - a.x;
    if (verticalOverlap && Math.abs(dx) < minGap && a.state !== 'ko' && b.state !== 'ko') {
      const push = (minGap - Math.abs(dx)) / 2;
      const dir = dx === 0 ? (a.facing === 1 ? 1 : -1) : Math.sign(dx);
      a.x -= dir * push;
      b.x += dir * push;
      // Pinned against a wall: the other fighter takes the whole push.
      const lim = GAME.stageHalfWidth;
      if (Math.abs(a.x) > lim) { b.x += a.x - Math.sign(a.x) * lim; a.x = Math.sign(a.x) * lim; }
      if (Math.abs(b.x) > lim) { a.x += b.x - Math.sign(b.x) * lim; b.x = Math.sign(b.x) * lim; }
    }
    const sep = b.x - a.x;
    if (Math.abs(sep) > GAME.maxSeparation) {
      const excess = (Math.abs(sep) - GAME.maxSeparation) / 2;
      a.x += Math.sign(sep) * excess;
      b.x -= Math.sign(sep) * excess;
    }
  }
}
