import type { EventBus } from '../core/EventBus';
import { clamp, type Box } from '../core/math';
import { PLAYER_COLORS, type FighterColors, type FrameName, type PlayerSlot } from '../core/types';
import type { RobotDefinition } from '../data/robots';
import { GAME } from './config';
import type { FighterIntent } from './FighterIntent';
import { deriveStats, type FighterStats } from './FighterStats';
import type { GameEvents } from './GameEvents';
import type { Hazard } from './Hazard';
import { MOVES, moveDuration, type MoveData, type MoveId } from './moves';
import { RoastStyle } from './RoastStyle';
import type { SuperMove } from './supers';

export type FighterState =
  | 'intro' | 'idle' | 'walk' | 'sprint' | 'crouch' | 'guard' | 'air' | 'land' | 'attack'
  | 'block' | 'hitstun' | 'knockdown' | 'getup' | 'super' | 'win' | 'ko'
  /** Emotionally damaged by too many roasts: slumped and stunned for a moment. */
  | 'dazed';

/** Kombo strings: each press of punch/kick advances one step; the 3rd step is the finisher. */
const CHAINS: Record<'punch' | 'kick', [MoveId, MoveId, MoveId]> = {
  punch: ['jab', 'hook', 'upper'],
  kick: ['frontKick', 'sideKick', 'spinKick'],
};
export const KOMBO_FINISHER_STAGE = 2;

/** Counterattack (parry): press Block at most this long before an enemy hit lands... */
const COUNTER_WINDOW = 0.15;
/** ...as a single, deliberate press (no counter if the previous press was this recent – no mashing)... */
const COUNTER_MASH_GAP = 0.3;
/** ...and at most once in this long. */
const COUNTER_COOLDOWN = 1.0;
/** The guard shield starts recharging this soon after the last blocked hit... */
const SHIELD_REGEN_DELAY = 0.5;
/** ...and refills super fast (hits' worth per second): only a sustained flurry breaks it. */
const SHIELD_REGEN_RATE = 5;
/** In low gravity, jumps go at most this many times higher than normal. */
const LOW_GRAVITY_MAX_HEIGHT = 2.6;
/** Emotional damage (Ameca's roasts): a full meter is this much... */
export const EMOTIONAL_MAX = 100;
/** ...it starts draining this long after the last roast... */
const EMOTIONAL_RECOVER_DELAY = 2.5;
/** ...at this much per second. */
const EMOTIONAL_RECOVER_RATE = 12;
/** How long an emotionally damaged robot is stunned. */
const DAZE_TIME = 1.6;
/** Walking behind a raised shield is a bit slower than a normal walk. */
const GUARD_WALK = 0.6;
/** Shuffling along while crouched: slower than a walk (and slower still backwards). */
const CROUCH_WALK = 0.45;
const CROUCH_WALK_BACK = 0.35;
/** A knocked-down robot can take this many follow-up hits before it's safe until it gets up. */
const MAX_DOWNED_HITS = 2;
/** The start of every sprint is a DODGE: attacks pass straight through for this long... */
const SPRINT_DODGE_TIME = 0.4;
/** ...and it recharges this long after it began (so you can't dodge forever by re-sprinting). */
const SPRINT_DODGE_RECHARGE = 1.0;
/** A burst of extra speed as a sprint begins. */
const SPRINT_BURST_TIME = 0.25;
const SPRINT_BURST = 1.35;
/** After a GUARD BREAK the robot can't block for this long. */
const GUARD_BREAK_TIME = 1.5;

/** Services a fighter needs from the match it is part of. */
export interface FighterWorld {
  readonly gravity: number;
  readonly events: EventBus<GameEvents>;
  /** The closest fighter on another team that is still in the fight (null if none). */
  nearestEnemy(self: Fighter): Fighter | null;
  spawn(hazard: Hazard): void;
  strike(attacker: Fighter, defender: Fighter, hit: HitSpec): 'hit' | 'blocked';
}

export interface HitSpec {
  damage: number;
  hitstun: number;
  blockstun: number;
  knockback: number;
  knockdown: boolean;
  impact: import('../data/comicWords').ImpactKind;
  x: number;
  y: number;
  isSuper?: boolean;
  /** Makes even an armoured boss flinch (counterattacks). */
  staggers?: boolean;
  /** A roast: hurts feelings as well as the body (Ameca's speech bubbles). */
  emotional?: boolean;
}

const NEUTRAL: ReadonlySet<FighterState> = new Set(['idle', 'walk', 'sprint', 'crouch', 'land']);

/** Per-fighter match settings (team, colours, and overrides used by enemies/bosses). */
export interface FighterOptions {
  team?: number;
  colors?: FighterColors;
  label?: string;
  /** Replaces the health derived from the robot's stats (wave ducks, bosses). */
  maxHealth?: number;
  /** Multiplies the damage this fighter deals. */
  damageScale?: number;
  /** Ameca's Roast Mode: sarcastic speech-bubble roasts as special moves. */
  roastMode?: boolean;
  /** Roast Mode standing her ground: never moves, Punch/Kick are roasts (the Ameca boss, phase 1). */
  roastRooted?: boolean;
}

export class Fighter {
  readonly stats: FighterStats;
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  facing: 1 | -1 = 1;
  health: number;
  meter = 0;
  roundWins = 0;

  state: FighterState = 'intro';
  stateTime = 0;
  move: MoveData | null = null;
  moveConnected = false;
  private queuedMove: MoveId | null = null;
  private stunTime = 0;
  private usedDoubleJump = false;
  private usedAirAttack = false;
  private punchBuffer = 0;
  private kickBuffer = 0;
  private jumpBuffer = 0;
  invulnerable = 0;
  /** Time left in the current sprint dodge, and until the next one is ready. */
  private dodgeTime = 0;
  private dodgeRecharge = 0;
  /** Something already passed through this dodge (the WHOOSH! is shown once). */
  dodgeShown = false;
  /** The current attack was started out of a sprint (and the run speed it lunges with). */
  dashAttack = false;
  private dashVx = 0;
  comboCount = 0;
  activeSuper: SuperMove | null = null;
  /** Presentation hints. */
  flash = 0;
  isDoubleJumping = false;
  holdingBack = false;
  private intent: FighterIntent | null = null;
  private knockLanded = false;
  /** Position of the current move in its kombo string (0..2), -1 for air moves. */
  chainStage = -1;
  /** Buttons used so far in the current kombo string, e.g. ['punch', 'kick']. */
  chainKinds: ('punch' | 'kick')[] = [];
  /** How many moves of the current string have landed cleanly. */
  chainHits = 0;
  private queuedStage = 0;
  /** Everyone already hit by the current attack (one swing can clip several ducks). */
  private hitTargets = new Set<number>();
  /** Boss armour: damage soaked since the last stagger. */
  private armourDamage = 0;
  readonly team: number;
  readonly colors: FighterColors;
  readonly label: string;
  /** Taken out of the match entirely (defeated wave enemies). Never rendered or updated. */
  removed = false;
  /** Guard shield strength left, in blocked hits. */
  shield: number;
  private guardBrokenFor = 0;
  private lastBlockTime = -10;
  /** Seconds since the fight began for this fighter (for counter timing). */
  private clock = 0;
  private lastBlockPress = -10;
  private prevBlockPress = -10;
  private blockHeld = false;
  private counterCooldown = 0;
  /** Follow-up hits taken during the current knockdown. */
  private downedHits = 0;
  /** Holding the shield up while jumping. */
  private airGuard = false;
  /** Emotional damage from Ameca's roasts (0..EMOTIONAL_MAX); full = stunned. */
  emotional = 0;
  private lastEmotional = -10;
  /** Meter filled while knocked down: be stunned once back on its feet. */
  private dazePending = false;
  /** Roast Mode behaviour (null when fighting normally). */
  roast: RoastStyle | null = null;
  /**
   * Whose pictures (and body shape) the fighter currently has. Normally its own robot;
   * a transforming fighter (the GD01 dropping onto all fours) switches to another form.
   */
  look: RobotDefinition;

  constructor(readonly slot: PlayerSlot, readonly robot: RobotDefinition, private createSuper: () => SuperMove, opts: FighterOptions = {}) {
    this.look = robot;
    const base = deriveStats(robot);
    this.stats = {
      ...base,
      maxHealth: opts.maxHealth ?? base.maxHealth,
      damageMult: base.damageMult * (opts.damageScale ?? 1),
    };
    this.health = this.stats.maxHealth;
    this.team = opts.team ?? slot;
    this.colors = opts.colors ?? PLAYER_COLORS[slot % PLAYER_COLORS.length];
    this.label = opts.label ?? `P${slot + 1}`;
    this.shield = this.stats.shieldHits;
    if (opts.roastMode) this.roast = new RoastStyle(!!opts.roastRooted);
  }

  /** Swaps the super move (the GD01 boss adds ground-pound slams in OVERDRIVE). */
  setSuperMove(create: () => SuperMove): void {
    this.createSuper = create;
  }

  /** Switches Roast Mode on or off (the Ameca boss drops it in phase 2). */
  setRoastMode(on: boolean, rooted = false): void {
    this.roast = on ? new RoastStyle(rooted) : null;
  }

  /**
   * Changes into another form: its pictures, height and body width (the hit box)
   * follow the new form; everything else (health, speed, power, armour) stays the same.
   */
  transform(form: RobotDefinition): void {
    const shape = deriveStats(form);
    this.look = form;
    this.stats.heightM = shape.heightM;
    this.stats.hurtWidth = shape.hurtWidth;
  }

  get height(): number {
    return this.stats.heightM;
  }

  /** Giant fighters (the bosses) sweep the floor with every attack – in any form. */
  get isGiant(): boolean {
    return this.robot.heightCm > 250;
  }

  /** Still taking part (not knocked out, not removed). */
  get isActive(): boolean {
    return !this.removed && this.health > 0;
  }

  /** Has this attack already struck that fighter? */
  hasHit(target: Fighter): boolean {
    return this.hitTargets.has(target.slot);
  }

  markHit(target: Fighter): void {
    this.hitTargets.add(target.slot);
    this.moveConnected = true;
  }

  get grounded(): boolean {
    return this.y <= 0.0001 && this.vy <= 0;
  }

  get healthFraction(): number {
    return clamp(this.health / this.stats.maxHealth, 0, 1);
  }

  get isNeutral(): boolean {
    return NEUTRAL.has(this.state);
  }

  /** True while the guard is up (used for the shield visual). */
  get isGuarding(): boolean {
    return this.state === 'guard' || this.state === 'block' || (this.state === 'air' && this.airGuard);
  }

  get shieldFraction(): number {
    return clamp(this.shield / this.stats.shieldHits, 0, 1);
  }

  /** The shield has been smashed and can't be raised for a moment. */
  get guardBroken(): boolean {
    return this.guardBrokenFor > 0;
  }

  /**
   * Wears the guard shield down after a blocked hit (`cost` in hits: heavier blows
   * cost more). Returns true when this hit breaks it.
   */
  wearShield(cost: number): boolean {
    this.lastBlockTime = this.clock;
    this.shield = Math.max(0, this.shield - cost);
    if (this.shield > 0.001) return false;
    this.shield = 0;
    this.guardBrokenFor = GUARD_BREAK_TIME;
    return true;
  }

  /** Back on its feet with this much health (the Ameca boss's second phase). */
  revive(healthFraction = 1): void {
    this.health = this.stats.maxHealth * healthFraction;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.comboCount = 0;
    this.activeSuper = null;
    this.setState('getup');
    this.invulnerable = 1.5;
  }

  get emotionalFraction(): number {
    return clamp(this.emotional / EMOTIONAL_MAX, 0, 1);
  }

  /**
   * Hurt feelings from a roast. Returns true when the meter fills up and the robot is
   * left EMOTIONALLY DAMAGED (stunned now, or as soon as it gets back up).
   */
  addEmotionalDamage(amount: number): boolean {
    if (this.health <= 0 || this.state === 'dazed') return false;
    this.lastEmotional = this.clock;
    this.emotional = Math.min(EMOTIONAL_MAX, this.emotional + amount);
    if (this.emotional < EMOTIONAL_MAX) return false;
    if (this.state === 'knockdown' || this.state === 'getup' || !this.grounded) this.dazePending = true;
    else this.startDaze();
    return true;
  }

  private startDaze() {
    this.dazePending = false;
    this.activeSuper = null;
    this.setState('dazed');
    this.stunTime = DAZE_TIME;
    this.vx = 0;
  }

  /** After a GUARD BREAK: reeling, wide open. */
  guardCrushed(): void {
    if (this.state === 'hitstun') this.stunTime = Math.max(this.stunTime, 1.0);
  }

  /**
   * Did this fighter press Block at the exact moment `attacker`'s blow lands (a parry)?
   * The press must be a reaction – made after the attacker started swinging – and a
   * fresh one: holding Block from earlier is just a normal block.
   */
  canCounter(attacker: Fighter): boolean {
    if (this.health <= 0 || !this.grounded || this.counterCooldown > 0 || this.guardBroken) return false;
    const sincePress = this.clock - this.lastBlockPress;
    if (sincePress > COUNTER_WINDOW || sincePress > attacker.stateTime + 1e-6) return false;
    if (this.lastBlockPress - this.prevBlockPress < COUNTER_MASH_GAP) return false;
    return this.isNeutral || this.state === 'guard';
  }

  /**
   * Performs a counterattack: parries the incoming blow and snaps straight into the
   * follow-through of a finisher (uppercut or spin kick). Returns that move so the
   * combat system can deal its damage.
   */
  startCounter(): MoveData {
    // Powerful robots counter with an uppercut, nimble ones with a spinning kick.
    const kind = this.robot.stats.power >= this.robot.stats.speed ? 'punch' : 'kick';
    const move = MOVES[CHAINS[kind][KOMBO_FINISHER_STAGE]];
    this.counterCooldown = COUNTER_COOLDOWN;
    this.lastBlockPress = -10;
    this.punchBuffer = 0;
    this.kickBuffer = 0;
    this.state = 'attack';
    this.move = move;
    this.stateTime = move.startup + move.active; // already past its own hitbox
    this.moveConnected = true;
    this.queuedMove = null;
    this.chainStage = -1;
    this.vx = 0;
    this.invulnerable = Math.max(this.invulnerable, 0.3);
    return move;
  }

  get isAttacking(): boolean {
    return this.state === 'attack' || this.state === 'super';
  }

  /**
   * Knocked-down robots can be hit too (a couple of follow-ups per knockdown). Only KO'd
   * robots, the intro, and the brief moment of rising back up (a fair wake-up) are safe.
   */
  get canBeHit(): boolean {
    if (this.isDowned && this.downedHits >= MAX_DOWNED_HITS) return false; // no endless pile-ons
    return this.invulnerable <= 0 && !this.isDodging && this.state !== 'ko' && this.state !== 'intro' && this.state !== 'getup';
  }

  /** In the dodge at the start of a sprint: attacks pass straight through. */
  get isDodging(): boolean {
    return this.dodgeTime > 0 && this.state === 'sprint';
  }

  /** Lying on the floor after a knockdown (hits do less and don't keep it down longer). */
  get isDowned(): boolean {
    return this.state === 'knockdown';
  }

  resetForRound(x: number, facing: 1 | -1): void {
    this.x = x;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.health = this.stats.maxHealth;
    this.move = null;
    this.activeSuper = null;
    this.comboCount = 0;
    this.invulnerable = 0;
    this.flash = 0;
    this.shield = this.stats.shieldHits;
    this.emotional = 0;
    this.dazePending = false;
    this.guardBrokenFor = 0;
    this.counterCooldown = 0;
    this.setState('intro');
  }

  setState(state: FighterState): void {
    this.state = state;
    this.stateTime = 0;
    if (state !== 'attack') {
      this.move = null;
      this.queuedMove = null;
      this.roast?.cancel(); // interrupted mid-sentence
    }
    if (state !== 'air') this.isDoubleJumping = false;
  }

  /** Hurtbox in world space. */
  hurtbox(): Box {
    const w = this.stats.hurtWidth;
    let h = this.height;
    if (this.state === 'crouch') h *= 0.62;
    else if (this.state === 'air' && this.isDoubleJumping) h *= 0.8;
    else if (this.state === 'knockdown' || this.state === 'ko') {
      // Lying down: low and long – low attacks connect best.
      const lw = Math.max(w, this.height * 0.75);
      return { x0: this.x - lw / 2, x1: this.x + lw / 2, y0: this.y, y1: this.y + Math.max(0.25, h * 0.35) };
    }
    return { x0: this.x - w / 2, x1: this.x + w / 2, y0: this.y, y1: this.y + h };
  }

  /** Active attack hitbox, if the current move is in its active window. */
  attackBox(): Box | null {
    const m = this.move;
    if (!m || this.state !== 'attack' || m.noHitbox) return null;
    if (this.stateTime < m.startup || this.stateTime > m.startup + m.active) return null;
    const near = this.x + this.facing * this.stats.hurtWidth * 0.2;
    // A giant's arms don't reach in proportion to its size, or nobody could get close.
    const reachHeight = this.isGiant ? Math.min(this.height, 2.4) : this.height;
    const far = this.x + this.facing * (this.stats.hurtWidth * 0.5 + m.reachBase + m.reach * reachHeight);
    // A giant's swipes come down to the floor so they can still hit tiny robots.
    const y0 = this.isGiant ? this.y : this.y + m.bandLow * this.height;
    const y1 = this.isGiant ? this.y + this.height * 0.55 : this.y + m.bandHigh * this.height;
    return { x0: Math.min(near, far), x1: Math.max(near, far), y0, y1 };
  }

  addMeter(amount: number): void {
    this.meter = clamp(this.meter + amount, 0, GAME.maxMeter);
  }

  // ---------------------------------------------------------------------------

  update(dt: number, intent: FighterIntent, world: FighterWorld): void {
    if (this.roast) {
      if (this.roast.rooted) intent = this.roast.filterIntent(intent);
      this.roast.update(dt);
    }
    this.intent = intent;
    // Giants attack in slow, heavy swings you can see coming (block or jump away!).
    this.stateTime += this.isGiant && this.state === 'attack' ? dt * 0.6 : dt;
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.dodgeTime = this.state === 'sprint' ? Math.max(0, this.dodgeTime - dt) : 0;
    this.dodgeRecharge = Math.max(0, this.dodgeRecharge - dt);
    this.flash = Math.max(0, this.flash - dt * 5);
    this.clock += dt;
    this.counterCooldown = Math.max(0, this.counterCooldown - dt);
    if (this.emotional > 0 && this.state !== 'dazed' && this.clock - this.lastEmotional > EMOTIONAL_RECOVER_DELAY) {
      this.emotional = Math.max(0, this.emotional - EMOTIONAL_RECOVER_RATE * dt);
    }
    // A fresh press of Block (not holding it) can parry: see canCounter.
    if (intent.block && !this.blockHeld) {
      this.prevBlockPress = this.lastBlockPress;
      this.lastBlockPress = this.clock;
    }
    this.blockHeld = intent.block;
    if (this.guardBrokenFor > 0) {
      this.guardBrokenFor -= dt;
      if (this.guardBrokenFor <= 0) this.shield = Math.max(this.shield, this.stats.shieldHits * 0.4);
    } else if (this.clock - this.lastBlockTime > SHIELD_REGEN_DELAY) {
      this.shield = Math.min(this.stats.shieldHits, this.shield + SHIELD_REGEN_RATE * dt);
    }
    this.punchBuffer = intent.punch ? GAME.inputBuffer : Math.max(0, this.punchBuffer - dt);
    this.kickBuffer = intent.kick ? GAME.inputBuffer : Math.max(0, this.kickBuffer - dt);
    this.jumpBuffer = intent.jump ? GAME.inputBuffer * 0.7 : Math.max(0, this.jumpBuffer - dt);
    const opponent = world.nearestEnemy(this);
    this.holdingBack = !!opponent && intent.dir !== 0 && intent.dir === -Math.sign(opponent.x - this.x);

    switch (this.state) {
      case 'intro':
      case 'win':
        this.applyFriction(dt, 12);
        if (this.y > 0 || this.vy > 0) this.applyGravity(dt, world);
        else this.vy = 0;
        this.facePlayer(opponent);
        break;
      case 'idle':
      case 'walk':
      case 'sprint':
      case 'crouch':
        this.updateNeutral(intent, world, opponent);
        break;
      case 'guard':
        this.facePlayer(opponent);
        // Jump (keeping the shield up if Block is still held) or attack out of the guard.
        if (this.tryActions(intent, world)) break;
        if (!intent.block || this.guardBroken) {
          this.setState('idle');
          break;
        }
        // Step forwards or backwards behind the shield.
        this.vx = intent.dir * this.stats.walkSpeed * GUARD_WALK;
        break;
      case 'land':
        this.facePlayer(opponent);
        this.applyFriction(dt, 20);
        if (this.stateTime > 0.05 && this.tryActions(intent, world)) break;
        if (this.stateTime > 0.09) this.setState('idle');
        break;
      case 'air':
        // Keep facing the opponent even when jumping over them.
        this.facePlayer(opponent);
        this.updateAir(dt, intent, world);
        break;
      case 'attack':
        this.updateAttack(dt, intent, world);
        break;
      case 'block':
      case 'hitstun':
        this.facePlayer(opponent);
        this.stunTime -= dt;
        this.applyFriction(dt, 7);
        if (!this.grounded) this.applyGravity(dt, world);
        if (this.stunTime <= 0 && this.grounded) {
          this.comboCount = 0;
          this.setState('idle');
        }
        break;
      case 'dazed':
        // Slumped, feelings hurt: can't act (but can be hit) until it pulls itself together.
        this.facePlayer(opponent);
        this.applyFriction(dt, 9);
        if (!this.grounded) this.applyGravity(dt, world);
        this.stunTime -= dt;
        if (this.stunTime <= 0) {
          this.emotional = 0;
          this.setState('idle');
        }
        break;
      case 'knockdown':
      case 'ko':
        this.updateKnockdown(dt, world);
        break;
      case 'getup':
        this.facePlayer(opponent);
        this.vx = 0;
        if (this.stateTime > 0.3) {
          // Feelings caught up with it while it was down.
          if (this.dazePending) this.startDaze();
          else {
            this.invulnerable = 0.25;
            this.setState('idle');
          }
        }
        break;
      case 'super':
        if (!this.activeSuper || this.activeSuper.update(dt, this, world)) {
          this.activeSuper = null;
          this.setState(this.grounded ? 'idle' : 'air');
        }
        break;
    }

    this.x += this.vx * dt;
    this.y = Math.max(0, this.y + this.vy * dt);
  }

  private facePlayer(opponent: Fighter | null) {
    if (opponent && Math.abs(opponent.x - this.x) > 0.05) this.facing = opponent.x > this.x ? 1 : -1;
  }

  private applyFriction(dt: number, k: number) {
    this.vx *= Math.exp(-k * dt);
    if (Math.abs(this.vx) < 0.02) this.vx = 0;
  }

  private applyGravity(dt: number, world: FighterWorld) {
    this.vy -= world.gravity * dt;
  }

  /** Attack / jump / super checks shared by every neutral state. */
  private tryActions(intent: FighterIntent, world: FighterWorld): boolean {
    if (intent.super && this.meter >= GAME.maxMeter) {
      this.startSuper(world);
      return true;
    }
    if (this.roast?.rooted) {
      // Rooted Roast Mode (the boss): Punch = quick quip, Kick = heavy burn.
      const kind = this.punchBuffer > 0 ? 'quip' : this.kickBuffer > 0 ? 'burn' : null;
      if (kind && this.roast.ready(kind)) {
        this.punchBuffer = 0;
        this.kickBuffer = 0;
        this.chainStage = -1;
        this.startMove(this.roast.begin(kind), world);
        return true;
      }
      return false;
    }
    if (this.roast && intent.super) {
      // Roast Mode special move: Super = sarcastic quip, Down + Super = heavy burn.
      const kind = intent.down ? 'burn' : 'quip';
      if (this.roast.ready(kind)) {
        this.chainStage = -1;
        this.startMove(this.roast.begin(kind), world);
        return true;
      }
    }
    const forward = intent.dir === this.facing;
    const sprinting = this.state === 'sprint';
    if (this.punchBuffer > 0) {
      this.punchBuffer = 0;
      // Down = straight to the finisher (uppercut); sprinting = dash hook.
      const runVx = this.vx;
      this.startChain('punch', intent.down ? 2 : sprinting ? 1 : 0, world);
      if (sprinting) this.beginDashAttack(runVx);
      return true;
    }
    if (this.kickBuffer > 0) {
      this.kickBuffer = 0;
      const runVx = this.vx;
      this.startChain('kick', intent.down ? 2 : forward || sprinting ? 1 : 0, world);
      if (sprinting) this.beginDashAttack(runVx);
      return true;
    }
    if (this.jumpBuffer > 0) {
      this.jumpBuffer = 0;
      this.jump(intent, world, false);
      return true;
    }
    return false;
  }

  private updateNeutral(intent: FighterIntent, world: FighterWorld, opponent: Fighter | null) {
    this.facePlayer(opponent);
    if (this.tryActions(intent, world)) return;
    if (intent.block && !this.guardBroken) {
      this.setState('guard');
      this.vx = 0;
      this.vx = 0;
      return;
    }
    if (intent.down) {
      if (this.state !== 'crouch') this.setState('crouch');
      // Crouch-walk: shuffle along low (Down + a direction).
      this.vx = intent.dir * this.stats.walkSpeed * (intent.dir === this.facing ? CROUCH_WALK : CROUCH_WALK_BACK);
      return;
    }
    if (intent.dir === 0) {
      if (this.state !== 'idle') this.setState('idle');
      this.vx = 0;
      return;
    }
    const forward = intent.dir === this.facing;
    if (intent.sprint) {
      // Sprint either way, but always keep facing the opponent (back-dash when retreating).
      if (this.state !== 'sprint') {
        this.setState('sprint');
        world.events.emit('dust', { x: this.x, y: 0, dir: -intent.dir });
        world.events.emit('sfx', { name: 'whoosh' });
        if (this.dodgeRecharge <= 0) {
          this.dodgeTime = SPRINT_DODGE_TIME;
          this.dodgeRecharge = SPRINT_DODGE_RECHARGE;
          this.dodgeShown = false;
        }
      }
      // A burst of speed off the mark, then a fast run.
      this.vx = intent.dir * this.stats.sprintSpeed * (this.stateTime < SPRINT_BURST_TIME ? SPRINT_BURST : 1);
    } else {
      if (this.state !== 'walk') this.setState('walk');
      this.vx = intent.dir * this.stats.walkSpeed * (forward ? 1 : 0.8);
    }
  }

  private jump(intent: FighterIntent, world: FighterWorld, double: boolean) {
    const s = this.stats;
    const run = this.state === 'sprint' ? 1.5 : 1;
    // Low gravity (the Moon) is dramatic but not orbital: jumps reach up to
    // LOW_GRAVITY_MAX_HEIGHT x their normal height and hang in the air for ages.
    const floaty = Math.sqrt(Math.min(1, (LOW_GRAVITY_MAX_HEIGHT * world.gravity) / GAME.gravity));
    this.vy = s.jumpVelocity * floaty * (double ? 0.85 : 1);
    this.vx = intent.dir * s.jumpSpeed * run;
    this.y = Math.max(this.y, 0.001);
    if (!double) {
      this.usedDoubleJump = false;
      this.usedAirAttack = false;
      this.setState('air');
    } else {
      this.usedDoubleJump = true;
      this.isDoubleJumping = true;
    }
    world.events.emit('jump', { slot: this.slot, x: this.x, y: this.y, double });
    world.events.emit('sfx', { name: double ? 'doubleJump' : 'jump' });
  }

  private updateAir(dt: number, intent: FighterIntent, world: FighterWorld) {
    this.applyGravity(dt, world);
    // Holding Block in the air keeps the shield up (until an air attack).
    this.airGuard = intent.block && !this.guardBroken;
    if (intent.jump && !this.usedDoubleJump && this.stateTime > 0.08) {
      this.jump(intent, world, true);
    } else if (intent.super && this.meter >= GAME.maxMeter) {
      this.startSuper(world);
      return;
    } else if (!this.usedAirAttack && (intent.punch || intent.kick)) {
      this.usedAirAttack = true;
      this.chainStage = -1;
      this.startMove(intent.punch ? 'airPunch' : 'airKick', world);
      return;
    } else if (intent.dir !== 0) {
      // A little air control.
      this.vx += intent.dir * 6 * dt;
      const cap = Math.max(this.stats.walkSpeed * 1.8, this.stats.jumpSpeed * 1.2);
      this.vx = clamp(this.vx, -cap, cap);
    }
    if (this.y <= 0 && this.vy <= 0) this.land(world);
  }

  private land(world: FighterWorld) {
    const hard = this.vy < -9;
    this.y = 0;
    this.vy = 0;
    this.vx = 0; // land dead on the spot – no skid
    this.setState('land');
    world.events.emit('land', { slot: this.slot, x: this.x, y: 0, hard });
    world.events.emit('sfx', { name: 'land' });
  }

  /** An attack thrown out of a sprint: it hits harder and carries the run into the blow. */
  private beginDashAttack(runVx: number) {
    this.dashAttack = true;
    this.dashVx = runVx;
  }

  /** Begins a new kombo string (or jumps straight to a later step of one). */
  private startChain(kind: 'punch' | 'kick', stage: number, world: FighterWorld): void {
    this.chainKinds = [kind];
    this.chainHits = 0;
    this.chainStage = stage;
    this.startMove(CHAINS[kind][stage], world);
  }

  startMove(id: MoveId, world: FighterWorld): void {
    const move = MOVES[id];
    const airborne = !this.grounded;
    this.state = 'attack';
    this.stateTime = 0;
    this.move = move;
    this.moveConnected = false;
    this.dashAttack = false;
    this.hitTargets.clear();
    this.queuedMove = null;
    if (!airborne) {
      this.vy = 0;
      this.vx = 0; // attacks happen on the spot – no carry-over slide
    }
    world.events.emit('sfx', { name: 'whoosh' });
  }

  private updateAttack(dt: number, intent: FighterIntent, world: FighterWorld) {
    const m = this.move!;
    const t = this.stateTime;
    if (this.roast?.hasPending && t >= m.startup) this.roast.fire(this, world);
    if (m.air) {
      this.applyGravity(dt, world);
      if (this.y <= 0 && this.vy <= 0 && t > 0.03) {
        this.land(world);
        return;
      }
    } else if (this.dashAttack) {
      // A dash attack lunges with the run's momentum, slowing to a stop as the blow lands.
      this.vx = this.dashVx * Math.max(0, 1 - t / (m.startup + m.active));
    } else {
      // No lunge and no slide: grounded attacks are performed standing still.
      this.vx = 0;
    }
    // Kombo: punch or kick during an attack queues the next step of the string.
    // Mixing buttons is allowed – the 3rd step is always a knockdown finisher.
    if (!this.queuedMove && this.chainStage >= 0 && this.chainStage < KOMBO_FINISHER_STAGE && t > m.startup * 0.5) {
      const kind = this.punchBuffer > 0 ? 'punch' : this.kickBuffer > 0 ? 'kick' : null;
      if (kind) {
        this.queuedStage = this.chainStage + 1;
        this.queuedMove = CHAINS[kind][this.queuedStage];
        if (kind === 'punch') this.punchBuffer = 0;
        else this.kickBuffer = 0;
      }
    }
    if (intent.super && this.meter >= GAME.maxMeter && this.moveConnected) {
      this.startSuper(world); // super-cancel a connected hit
      return;
    }
    const cancelPoint = m.startup + m.active + m.recovery * (this.moveConnected ? 0.2 : 0.6);
    if (this.queuedMove && t >= cancelPoint) {
      const next = this.queuedMove;
      this.chainStage = this.queuedStage;
      this.chainKinds.push(MOVES[next].kind);
      this.startMove(next, world);
      return;
    }
    if (t >= moveDuration(m)) {
      if (m.air && !this.grounded) {
        this.state = 'air';
        this.move = null;
      } else this.setState('idle');
    }
  }

  private startSuper(world: FighterWorld) {
    this.meter = 0;
    this.vx = 0;
    if (this.grounded) this.vy = 0;
    this.setState('super');
    this.invulnerable = GAME.superFreeze + 0.2;
    this.activeSuper = this.roast?.createSuper() ?? this.createSuper();
    this.activeSuper.begin(this, world);
    world.events.emit('superStart', { slot: this.slot, name: this.roast ? RoastStyle.SUPER_NAME : this.robot.superName });
    world.events.emit('sfx', { name: 'superCharge' });
  }

  private updateKnockdown(dt: number, world: FighterWorld) {
    if (!this.knockLanded) {
      if (this.y > 0 || this.vy > 0) {
        this.applyGravity(dt, world);
        return;
      }
      this.knockLanded = true;
      this.y = 0;
      this.vy = 0;
      this.vx *= 0.25;
      this.stateTime = 0;
      world.events.emit('land', { slot: this.slot, x: this.x, y: 0, hard: true });
      world.events.emit('shake', { amount: 0.12 });
      world.events.emit('sfx', { name: 'land' });
      return;
    }
    this.applyFriction(dt, 9);
    if (this.state === 'knockdown' && this.stateTime > 0.65) {
      this.comboCount = 0;
      this.setState('getup');
    }
  }

  /** Called by the combat system when this fighter is struck. */
  receiveHit(hit: HitSpec, fromX: number, blocked: boolean): void {
    const dir: 1 | -1 = this.x >= fromX ? 1 : -1;
    this.flash = 1;
    if (blocked) {
      this.setState('block');
      this.stunTime = hit.blockstun;
      this.vx = dir * hit.knockback * 0.7;
      return;
    }
    this.comboCount++;
    this.health = Math.max(0, this.health - hit.damage);
    if (this.isDowned && this.health > 0) {
      // Hit while down: it hurts, but doesn't keep the robot down any longer.
      this.downedHits++;
      if (!this.knockLanded) this.vx += dir * 0.6;
      return;
    }
    // Boss armour: it shrugs off normal hits and only staggers every so often (or from supers).
    const boss = this.robot.boss;
    if (boss && this.health > 0) {
      this.armourDamage += hit.damage;
      if (!hit.isSuper && !hit.staggers && this.armourDamage < boss.staggerEvery) {
        this.comboCount = 0; // no combo damage-scaling against an armoured boss
        return;
      }
      this.armourDamage = 0;
      this.activeSuper = null;
      this.setState('hitstun');
      this.stunTime = 0.9;
      this.vx = dir * 1.2;
      return;
    }
    this.activeSuper = null;
    if (this.health <= 0) {
      this.setState('ko');
      this.knockLanded = false;
      this.vy = 5.5;
      this.vx = dir * 3.2;
      this.y = Math.max(this.y, 0.01);
      return;
    }
    if (hit.knockdown || !this.grounded) {
      this.setState('knockdown');
      this.downedHits = 0;
      this.knockLanded = false;
      this.vy = hit.knockdown ? 5 : 3.2;
      this.vx = dir * hit.knockback * 1.1;
      this.y = Math.max(this.y, 0.01);
      return;
    }
    this.setState('hitstun');
    this.stunTime = hit.hitstun;
    this.vx = dir * hit.knockback;
  }

  celebrate(): void {
    if (this.state !== 'ko') {
      this.setState('win');
      this.vx = 0;
    }
  }

  /**
   * Seconds per pose swap so the feet keep pace with the ground: one step covers
   * about `stride` x body height, so small robots scurry and big ones stride.
   */
  private stepPeriod(stride: number, min: number, max: number): number {
    const speed = Math.abs(this.vx);
    if (speed < 0.05) return max;
    return clamp((stride * this.height) / speed, min, max);
  }

  /** Which sprite frame to show right now (traditional pose swapping). */
  currentFrame(time: number): FrameName {
    const t = this.stateTime;
    switch (this.state) {
      case 'intro':
      case 'idle':
        return Math.floor(time / 0.42) % 2 === 0 ? 'idle1' : 'idle2';
      case 'walk':
        return Math.floor(t / this.stepPeriod(0.34, 0.1, 0.3)) % 2 === 0 ? 'walk1' : 'walk2';
      case 'sprint':
        // Retreating at speed: quick backwards steps rather than running away.
        if (Math.sign(this.vx) !== this.facing) return Math.floor(t / this.stepPeriod(0.34, 0.06, 0.2)) % 2 === 0 ? 'walk1' : 'walk2';
        return Math.floor(t / this.stepPeriod(0.55, 0.06, 0.16)) % 2 === 0 ? 'sprint1' : 'sprint2';
      case 'crouch':
      case 'land':
      case 'getup':
        return 'land';
      case 'air':
        return this.isDoubleJumping ? 'jump2' : 'jump';
      case 'attack':
        return this.move?.frame ?? 'idle1';
      case 'guard':
        // Walking behind the shield uses the walking poses (in step with the ground).
        if (Math.abs(this.vx) > 0.05) return Math.floor(t / this.stepPeriod(0.34, 0.12, 0.34)) % 2 === 0 ? 'walk1' : 'walk2';
        return 'block';
      case 'block':
        return 'block';
      case 'hitstun':
      case 'dazed':
        return 'land';
      case 'knockdown':
      case 'ko':
        return 'lose';
      case 'super':
        return this.activeSuper?.frame(this) ?? 'super';
      case 'win':
        return 'win';
    }
  }

  get lastIntent(): FighterIntent | null {
    return this.intent;
  }
}
