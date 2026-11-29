import { ENEMY_COLORS, type Difficulty } from '../../core/types';
import { getRobot } from '../../data/robots';
import { robotThemeId } from '../../audio/songs';
import { AIController } from '../controllers';
import type { Fighter } from '../Fighter';
import type { MatchPhase, MatchRules, RulesHost } from './MatchRules';

/** The team the boss fights for. Players are team 0. */
const BOSS_TEAM = 1;
export const AMECA_BOSS_ID = 'ameca';

const INTRO_TITLE = 1.4;
const INTRO_GO = 2.6;
/** The phase change: she goes down in slow motion, then gets back up angry. */
const PHASE_CHANGE_REVIVE = 1.6;
const PHASE_CHANGE_GO = 3.4;
const MATCH_END = 3.8;

const DIFFICULTY_SCALE: Record<Difficulty, number> = { easy: 0.75, normal: 1, hard: 1.3 };

/**
 * The Ameca boss battle.
 * Phase 1 – THE ROAST: she stands her ground in Roast Mode, firing sarcastic speech
 * bubbles (and BRUTAL HONESTY barrages) at the players.
 * Phase 2 – NO MORE TALKING: once her first health bar is gone she gets back up with
 * a fresh one, drops the talking and fights for real – moving, kombos and supers.
 */
export class AmecaBossRules implements MatchRules {
  phase: MatchPhase = 'intro';
  readonly timer = null;
  readonly round = 1;
  readonly teamWins = [0, 0];
  timeScale = 1;
  boss: Fighter | null = null;
  private stage: 1 | 2 = 1;
  private t = 0;
  private announced = false;
  private revived = false;
  private winner = 0;
  private reportedDown = new Set<number>();
  private readonly players: Fighter[];
  private readonly scale: number;

  constructor(private host: RulesHost, private difficulty: Difficulty) {
    this.players = host.fighters.filter((f) => f.team !== BOSS_TEAM);
    this.scale = DIFFICULTY_SCALE[difficulty];
  }

  get inputEnabled(): boolean {
    return this.phase === 'fight';
  }

  get status(): string {
    return this.stage === 1 ? 'PHASE 1 · THE ROAST' : 'PHASE 2 · NO MORE TALKING';
  }

  get bossTitle(): string {
    return this.stage === 1 ? '👑 AMECA · PHASE 1' : '👑 AMECA · PHASE 2 – FURIOUS';
  }

  start(): void {
    const { events } = this.host;
    const n = this.players.length;
    this.players.forEach((f, i) => f.resetForRound(-2.2 - i * 1.1 + (n - 1) * 0.55, 1));
    const boss = this.host.addFighter({
      robot: getRobot(AMECA_BOSS_ID),
      controller: new AIController(this.difficulty),
      options: {
        team: BOSS_TEAM,
        colors: ENEMY_COLORS,
        label: 'BOSS',
        // Each phase is a full health bar; more heroes, more health.
        maxHealth: (1500 + 900 * (n - 1)) * this.scale,
        damageScale: 0.75 * this.scale,
        roastMode: true,
        roastRooted: true,
      },
    });
    boss.resetForRound(3.2, -1);
    this.boss = boss;
    this.phase = 'intro';
    this.t = 0;
    events.emit('music', { song: 'boss' });
    events.emit('announce', { text: 'AMECA', style: 'boss' });
    events.emit('sfx', { name: 'superCharge' });
  }

  update(dt: number): void {
    const { events } = this.host;
    const boss = this.boss!;
    this.t += dt;
    this.reportDowned();
    switch (this.phase) {
      case 'intro':
        if (!this.announced && this.t > INTRO_TITLE) {
          this.announced = true;
          events.emit('announce', { text: 'PHASE 1: THE ROAST', style: 'wave' });
        }
        if (this.t > INTRO_GO) this.goFight();
        break;
      case 'fight':
        // In Roast Mode she charges BRUTAL HONESTY on her own as well.
        if (this.stage === 1 && boss.health > 0) boss.addMeter(dt * 5 * this.scale);
        if (boss.health <= 0) {
          if (this.stage === 1) this.beginPhaseChange();
          else this.finish(0);
        } else if (this.players.every((f) => f.health <= 0)) this.finish(BOSS_TEAM);
        break;
      case 'waveClear':
        this.updatePhaseChange();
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
      }
    }
  }

  /** Phase 1 cleared: she goes down in slow motion... */
  private beginPhaseChange() {
    const { events } = this.host;
    this.phase = 'waveClear';
    this.t = 0;
    this.revived = false;
    events.emit('announce', { text: 'K.O.?', style: 'ko' });
    events.emit('shake', { amount: 0.45 });
    events.emit('sfx', { name: 'ko' });
  }

  /** ...then gets back up with a fresh health bar, done talking. */
  private updatePhaseChange() {
    const { events } = this.host;
    const boss = this.boss!;
    this.timeScale = this.t < 1.1 ? 0.35 : 1;
    if (!this.revived && this.t > PHASE_CHANGE_REVIVE) {
      this.revived = true;
      this.stage = 2;
      boss.setRoastMode(false);
      boss.revive(1);
      // Furious: she hits 35% harder once she's done talking.
      boss.stats.damageMult *= 1.35;
      boss.meter = 50;
      // Players get a breather too.
      for (const f of this.players) if (f.health > 0) f.health = Math.min(f.stats.maxHealth, f.health + f.stats.maxHealth * 0.35);
      events.emit('announce', { text: 'PHASE 2: NO MORE TALKING', style: 'boss' });
      events.emit('shake', { amount: 0.6 });
      events.emit('sfx', { name: 'superCharge' });
      events.emit('music', { song: robotThemeId(AMECA_BOSS_ID) });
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
      events.emit('shake', { amount: 0.6 });
      events.emit('sfx', { name: 'ko' });
      window.setTimeout(() => events.emit('announce', { text: 'AMECA DEFEATED!', style: 'perfect' }), 1400);
      for (const f of this.players) f.celebrate();
    } else {
      events.emit('announce', { text: 'ROASTED!', style: 'ko' });
      events.emit('sfx', { name: 'ko' });
      this.boss?.celebrate();
    }
  }
}
