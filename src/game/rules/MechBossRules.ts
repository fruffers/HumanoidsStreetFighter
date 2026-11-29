import { ENEMY_COLORS, type Difficulty } from '../../core/types';
import { MECH_BOSS_ID, MECH_QUAD_ID, getRobot } from '../../data/robots';
import { robotThemeId } from '../../audio/songs';
import { AIController } from '../controllers';
import type { Fighter } from '../Fighter';
import { createSuperOfKind } from '../supers';
import type { MatchPhase, MatchRules, RulesHost } from './MatchRules';

/** The team the mech fights for. Players are team 0. */
const BOSS_TEAM = 1;

const SPAWN_AT = 1.0;
const PHASE_TITLE = 2.6;
const INTRO_GO = 3.8;
/** The phase change: the mech goes down in slow motion, TRANSFORMS onto all fours, then OVERDRIVE. */
const OVERDRIVE_AT = 1.6;
const OVERDRIVE_TITLE = 2.5;
const PHASE_CHANGE_GO = 3.8;
const MATCH_END = 3.8;
/** Health of the second (OVERDRIVE) bar compared with the first. */
const OVERDRIVE_HEALTH = 0.7;
/** Downed heroes reboot with this much health when the mech goes into OVERDRIVE. */
const REVIVE_HEALTH = 0.4;

const DIFFICULTY_SCALE: Record<Difficulty, number> = { easy: 0.75, normal: 1, hard: 1.3 };

/**
 * The GD01 boss battle (one player, or everyone on one team).
 * Phase 1 – MECH MODE: the piloted mech drops in and fights like a heavyweight:
 * armour shrugs off normal hits, and its super is a MECHA CHARGE (jump over it or block).
 * Phase 2 – OVERDRIVE: once its first health bar is gone it TRANSFORMS – dropping onto
 * all fours like the real GD01 – and powers back up: lower and wider, faster, hitting
 * harder, charging its super quicker, and mixing ground-pound shockwaves (jump them!)
 * in with the charges.
 */
export class MechBossRules implements MatchRules {
  phase: MatchPhase = 'intro';
  readonly timer = null;
  readonly round = 1;
  readonly teamWins = [0, 0];
  timeScale = 1;
  boss: Fighter | null = null;
  private stage: 1 | 2 = 1;
  private t = 0;
  private landed = false;
  private titled = false;
  private overdrive = false;
  private overdriveTitled = false;
  private winner = 0;
  private reportedDown = new Set<number>();
  private readonly players: Fighter[];
  private readonly scale: number;

  constructor(private host: RulesHost, difficulty: Difficulty) {
    this.players = host.fighters.filter((f) => f.team !== BOSS_TEAM);
    this.scale = DIFFICULTY_SCALE[difficulty];
  }

  get inputEnabled(): boolean {
    return this.phase === 'fight';
  }

  get status(): string {
    return this.stage === 1 ? 'PHASE 1 · MECH MODE' : 'PHASE 2 · FOUR-LEGGED OVERDRIVE';
  }

  get bossTitle(): string {
    return this.stage === 1 ? '🤖 UNITREE GD01 · MECH MODE' : '🤖 UNITREE GD01 · FOUR-LEGGED OVERDRIVE';
  }

  start(): void {
    const { events } = this.host;
    const n = this.players.length;
    // Heroes start left of centre; the mech lands on the right.
    this.players.forEach((f, i) => f.resetForRound((i - (n - 1) / 2) * 1.3 - 1.2, 1));
    this.phase = 'intro';
    this.t = 0;
    events.emit('music', { song: 'boss' });
    events.emit('announce', { text: 'WARNING!', style: 'boss' });
    events.emit('sfx', { name: 'superCharge' });
  }

  update(dt: number): void {
    const { events } = this.host;
    this.t += dt;
    this.reportDowned();
    switch (this.phase) {
      case 'intro':
        this.updateIntro();
        break;
      case 'fight': {
        const boss = this.boss!;
        // The mech charges its super on its own – faster with more heroes, and in OVERDRIVE.
        const rate = this.stage === 1 ? 3 + 2 * this.players.length : 5 + 2.5 * this.players.length;
        if (boss.health > 0) boss.addMeter(dt * rate * this.scale);
        if (boss.health <= 0) {
          if (this.stage === 1) this.beginOverdrive();
          else this.finish(0);
        } else if (this.players.every((f) => f.health <= 0)) this.finish(BOSS_TEAM);
        break;
      }
      case 'waveClear':
        this.updateOverdrive();
        break;
      case 'matchEnd':
        this.timeScale = this.t < 1.2 ? 0.35 : 1;
        if (this.t > MATCH_END) {
          this.phase = 'done';
          events.emit('matchOver', { winner: this.winner });
        }
        break;
      default:
        break;
    }
  }

  /** The mech drops in from the sky, lands with a crash, and the fight begins. */
  private updateIntro() {
    const { events } = this.host;
    if (!this.boss && this.t > SPAWN_AT) {
      const robot = getRobot(MECH_BOSS_ID);
      const spec = robot.boss!;
      const boss = this.host.addFighter({
        robot,
        controller: new AIController('boss'),
        options: {
          team: BOSS_TEAM,
          colors: ENEMY_COLORS,
          label: 'BOSS',
          maxHealth: (spec.baseHealth + spec.healthPerPlayer * (this.players.length - 1)) * this.scale,
          damageScale: 0.62 * this.scale,
        },
      });
      boss.resetForRound(this.host.entryX(1, 0) - 1.2, -1);
      boss.y = 7;
      this.boss = boss;
    }
    const boss = this.boss;
    if (boss && !this.landed && boss.y <= 0 && boss.stateTime > 0.1) {
      this.landed = true;
      events.emit('shake', { amount: 0.7 });
      events.emit('sfx', { name: 'shockwave' });
      events.emit('land', { slot: boss.slot, x: boss.x, y: 0, hard: true });
      events.emit('announce', { text: 'UNITREE GD01', style: 'boss' });
    }
    if (!this.titled && this.t > PHASE_TITLE) {
      this.titled = true;
      events.emit('announce', { text: 'PHASE 1: MECH MODE', style: 'wave' });
    }
    if (this.t > INTRO_GO) {
      events.emit('announce', { text: 'FIGHT!', style: 'fight' });
      boss?.setState('idle');
      this.goFight();
    }
  }

  private goFight() {
    this.phase = 'fight';
    this.t = 0;
    this.timeScale = 1;
    for (const f of this.host.fighters) if (f.state === 'intro' && f.health > 0) f.setState('idle');
  }

  private reportDowned() {
    for (const f of this.players) {
      if (f.health <= 0 && !this.reportedDown.has(f.slot)) {
        this.reportedDown.add(f.slot);
        this.host.events.emit('ko', { loser: f.slot });
      } else if (f.health > 0) this.reportedDown.delete(f.slot);
    }
  }

  /** Phase 1 cleared: the mech goes down in slow motion... */
  private beginOverdrive() {
    const { events } = this.host;
    this.phase = 'waveClear';
    this.t = 0;
    this.overdrive = false;
    this.overdriveTitled = false;
    events.emit('announce', { text: 'K.O.?', style: 'ko' });
    events.emit('shake', { amount: 0.5 });
    events.emit('sfx', { name: 'ko' });
  }

  /** ...then transforms onto all fours and powers back up into OVERDRIVE. */
  private updateOverdrive() {
    const { events } = this.host;
    const boss = this.boss!;
    this.timeScale = this.t < 1.1 ? 0.35 : 1;
    if (!this.overdrive && this.t > OVERDRIVE_AT) {
      this.overdrive = true;
      this.stage = 2;
      boss.revive(OVERDRIVE_HEALTH);
      // Like the real GD01, it switches from two legs to four: new pictures, lower and wider.
      boss.transform(getRobot(MECH_QUAD_ID));
      boss.stats.walkSpeed *= 1.35;
      boss.stats.sprintSpeed *= 1.3;
      boss.stats.damageMult *= 1.25;
      boss.meter = 50;
      // Its super now mixes ground-pound shockwaves in with the charges.
      boss.setSuperMove(() => createSuperOfKind(Math.random() < 0.5 ? 'quake' : 'rush'));
      // The heroes get a breather: downed ones reboot, everyone else is topped up.
      for (const f of this.players) {
        if (f.health <= 0) {
          f.health = f.stats.maxHealth * REVIVE_HEALTH;
          f.setState('getup');
          f.invulnerable = 1.5;
        } else f.health = Math.min(f.stats.maxHealth, f.health + f.stats.maxHealth * 0.3);
      }
      events.emit('announce', { text: 'TRANSFORM!', style: 'boss' });
      events.emit('land', { slot: boss.slot, x: boss.x, y: 0, hard: true });
      events.emit('shake', { amount: 0.7 });
      events.emit('sfx', { name: 'superCharge' });
      events.emit('music', { song: robotThemeId(MECH_BOSS_ID) });
    }
    if (this.overdrive && !this.overdriveTitled && this.t > OVERDRIVE_TITLE) {
      this.overdriveTitled = true;
      events.emit('announce', { text: 'PHASE 2: OVERDRIVE', style: 'boss' });
      events.emit('sfx', { name: 'shockwave' });
    }
    if (this.t > PHASE_CHANGE_GO) {
      events.emit('announce', { text: 'FIGHT!', style: 'fight' });
      this.goFight();
    }
  }

  private finish(winner: number) {
    const { events } = this.host;
    this.winner = winner;
    this.teamWins[winner] = 1;
    this.phase = 'matchEnd';
    this.t = 0;
    if (winner === 0) {
      events.emit('announce', { text: 'K.O.!', style: 'ko' });
      events.emit('shake', { amount: 0.7 });
      events.emit('sfx', { name: 'ko' });
      window.setTimeout(() => events.emit('announce', { text: 'MECH DEFEATED!', style: 'perfect' }), 1400);
      for (const f of this.players) f.celebrate();
    } else {
      events.emit('announce', { text: 'GAME OVER', style: 'ko' });
      events.emit('sfx', { name: 'ko' });
      this.boss?.celebrate();
    }
  }
}
