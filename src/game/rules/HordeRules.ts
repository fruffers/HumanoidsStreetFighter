import { ENEMY_COLORS, type Difficulty } from '../../core/types';
import { BOSS_ROBOT_ID, DUCK_ROBOT_ID, getRobot } from '../../data/robots';
import { AIController } from '../controllers';
import type { Fighter } from '../Fighter';
import type { MatchPhase, MatchRules, RulesHost } from './MatchRules';

/** The team every duck (and the giant boss) fights for. Players are team 0. */
export const DUCK_TEAM = 1;

export interface HordeOptions {
  /** Number of Microduck waves before the boss (0 = straight to the boss). */
  waves: number;
  difficulty: Difficulty;
}

const INTRO_TITLE = 1.5;
const INTRO_GO = 2.4;
const WAVE_CLEAR = 3.2;
const BOSS_INTRO = 3.6;
const MATCH_END = 3.8;
/** Defeated ducks stay on the floor this long before they vanish. */
const REMOVE_AFTER = 1.3;
/** Downed players are rebooted between waves with this much health. */
const REVIVE_HEALTH = 0.4;

const DIFFICULTY_SCALE: Record<Difficulty, number> = { easy: 0.75, normal: 1, hard: 1.3 };
const BASE_WAVE_SIZE = [4, 6, 8, 10, 12];

/**
 * Co-op modes: the players (team 0) fight waves of Microducks and then a
 * GIANT MICRODUCK boss. With zero waves it is a straight boss battle. There is
 * no clock – the match ends when the boss falls or every player is down.
 */
export class HordeRules implements MatchRules {
  phase: MatchPhase = 'intro';
  readonly timer = null;
  readonly round = 1;
  readonly teamWins = [0, 0];
  timeScale = 1;
  boss: Fighter | null = null;
  readonly bossTitle = '🦆 GIANT MICRODUCK';
  private t = 0;
  private wave = 0;
  private toSpawn = 0;
  private spawnTimer = 0;
  private spawnSide: 1 | -1 = 1;
  private announced = false;
  private bossArrived = false;
  private winner = 0;
  private downAt = new Map<number, number>();
  private clock = 0;
  private readonly scale: number;
  private readonly players: Fighter[];

  constructor(private host: RulesHost, private opts: HordeOptions) {
    this.players = host.fighters.filter((f) => f.team !== DUCK_TEAM);
    this.scale = DIFFICULTY_SCALE[opts.difficulty];
  }

  get inputEnabled(): boolean {
    return this.phase === 'fight' || this.phase === 'waveClear';
  }

  private get bossStage(): boolean {
    return this.wave > this.opts.waves;
  }

  get status(): string {
    if (this.bossStage) return 'BOSS BATTLE';
    const left = this.toSpawn + this.ducksAlive().length;
    return `WAVE ${this.wave}/${this.opts.waves} · ${left} ${left === 1 ? 'DUCK' : 'DUCKS'} LEFT`;
  }

  private ducksAlive(): Fighter[] {
    return this.host.fighters.filter((f) => f.team === DUCK_TEAM && f.isActive);
  }

  private playersAlive(): Fighter[] {
    return this.players.filter((f) => f.health > 0);
  }

  start(): void {
    const n = this.players.length;
    this.players.forEach((f, i) => f.resetForRound((i - (n - 1) / 2) * 1.3, 1));
    this.beginStage(1);
  }

  /** Announces the next wave (or the boss) and gets it ready to spawn. */
  private beginStage(wave: number) {
    this.wave = wave;
    this.phase = 'intro';
    this.t = 0;
    this.announced = false;
    const { events } = this.host;
    if (this.bossStage) {
      events.emit('announce', { text: 'WARNING!', style: 'boss' });
      events.emit('sfx', { name: 'superCharge' });
      events.emit('music', { song: 'boss' });
    } else {
      const size = BASE_WAVE_SIZE[Math.min(wave - 1, BASE_WAVE_SIZE.length - 1)];
      this.toSpawn = size + (this.players.length - 1) * 2;
      this.spawnTimer = 0;
      events.emit('announce', { text: wave === this.opts.waves ? 'FINAL WAVE' : `WAVE ${wave}`, style: 'wave' });
      events.emit('sfx', { name: 'bell' });
    }
  }

  update(dt: number): void {
    const { events } = this.host;
    this.t += dt;
    this.clock += dt;
    this.removeDefeatedDucks();
    switch (this.phase) {
      case 'intro':
        if (this.bossStage) this.updateBossIntro();
        else {
          if (!this.announced && this.t > INTRO_TITLE) {
            this.announced = true;
            events.emit('announce', { text: 'QUACK ATTACK!', style: 'fight' });
          }
          if (this.t > INTRO_GO) this.goFight();
        }
        break;
      case 'fight':
        if (this.bossStage) this.updateBoss(dt);
        else this.updateWave(dt);
        if (this.playersAlive().length === 0) this.finish(DUCK_TEAM);
        break;
      case 'waveClear':
        if (this.t > WAVE_CLEAR) this.beginStage(this.wave + 1);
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
    for (const f of this.players) if (f.state === 'intro' && f.health > 0) f.setState('idle');
  }

  // --- waves -----------------------------------------------------------------
  private updateWave(dt: number) {
    const maxAlive = Math.min(7, 2 + this.players.length + Math.floor(this.wave / 2));
    this.spawnTimer -= dt;
    if (this.toSpawn > 0 && this.spawnTimer <= 0 && this.ducksAlive().length < maxAlive) {
      this.spawnDuck();
      this.spawnTimer = 0.9 + Math.random() * 0.8;
    }
    if (this.toSpawn === 0 && this.ducksAlive().length === 0) this.clearWave();
  }

  private spawnDuck() {
    this.toSpawn--;
    const side = this.spawnSide;
    this.spawnSide = side === 1 ? -1 : 1;
    const robot = getRobot(DUCK_ROBOT_ID);
    const duck = this.host.addFighter({
      robot,
      controller: new AIController('duck'),
      options: {
        team: DUCK_TEAM,
        colors: ENEMY_COLORS,
        label: 'DUCK',
        maxHealth: (150 + 35 * this.wave) * this.scale,
        damageScale: 0.42 * this.scale,
      },
    });
    // Hop in from the edge of the stage.
    // Ducks waddle in from the edge of the screen around the players.
    duck.resetForRound(this.host.entryX(side, 0), side === 1 ? -1 : 1);
    duck.y = 0.6;
    duck.vy = 5;
    duck.vx = -side * 2.2;
    duck.setState('air');
    this.host.events.emit('sfx', { name: 'jump' });
  }

  private clearWave() {
    const { events } = this.host;
    this.phase = 'waveClear';
    this.t = 0;
    events.emit('announce', { text: 'WAVE CLEAR!', style: 'perfect' });
    events.emit('sfx', { name: 'kombo' });
    // Reboot anyone who went down and give everyone a little top-up.
    let revived = false;
    for (const f of this.players) {
      if (f.health <= 0) {
        f.health = f.stats.maxHealth * REVIVE_HEALTH;
        f.setState('getup');
        f.invulnerable = 1.5;
        revived = true;
      } else {
        f.health = Math.min(f.stats.maxHealth, f.health + f.stats.maxHealth * 0.15);
      }
    }
    if (revived) window.setTimeout(() => events.emit('announce', { text: 'REBOOTED!', style: 'combo' }), 1200);
  }

  private removeDefeatedDucks() {
    for (const f of this.host.fighters) {
      if (f.team !== DUCK_TEAM || f.removed || f.health > 0 || f === this.boss) continue;
      const since = this.downAt.get(f.slot);
      if (since === undefined) {
        this.downAt.set(f.slot, this.clock);
        this.host.events.emit('ko', { loser: f.slot });
      } else if (this.clock - since > REMOVE_AFTER) {
        f.removed = true;
        this.host.events.emit('fighterRemoved', { slot: f.slot });
      }
    }
    for (const f of this.players) {
      if (f.health <= 0 && !this.downAt.has(f.slot)) {
        this.downAt.set(f.slot, this.clock);
        this.host.events.emit('ko', { loser: f.slot });
      } else if (f.health > 0) this.downAt.delete(f.slot);
    }
  }

  // --- boss --------------------------------------------------------------------
  private updateBossIntro() {
    const { events } = this.host;
    if (!this.bossArrived && this.t > 1.2) {
      this.bossArrived = true;
      const robot = getRobot(BOSS_ROBOT_ID);
      const spec = robot.boss!;
      const boss = this.host.addFighter({
        robot,
        controller: new AIController('boss'),
        options: {
          team: DUCK_TEAM,
          colors: ENEMY_COLORS,
          label: 'BOSS',
          maxHealth: (spec.baseHealth + spec.healthPerPlayer * (this.players.length - 1)) * this.scale,
          damageScale: 0.75 * this.scale,
        },
      });
      // Drops out of the sky on the far side from the players.
      boss.resetForRound(this.host.entryX(1, 0) - 1, -1);
      boss.y = 7;
      this.boss = boss;
      events.emit('announce', { text: 'GIANT MICRODUCK!', style: 'boss' });
    }
    const boss = this.boss;
    if (boss && boss.y <= 0 && boss.stateTime > 0.2 && !this.announced) {
      this.announced = true;
      events.emit('shake', { amount: 0.6 });
      events.emit('sfx', { name: 'shockwave' });
      events.emit('land', { slot: boss.slot, x: boss.x, y: 0, hard: true });
    }
    if (this.t > BOSS_INTRO) {
      events.emit('announce', { text: 'FIGHT!', style: 'fight' });
      boss?.setState('idle');
      this.goFight();
    }
  }

  private updateBoss(dt: number) {
    const boss = this.boss;
    if (!boss) return;
    // The boss charges its STOMP on its own – faster the more heroes there are to squash
    // (about every 15 s alone, every 8 s against four).
    if (boss.health > 0) boss.addMeter(dt * (4 + 2.5 * this.players.length) * this.scale);
    if (boss.health <= 0) this.finish(0);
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
      window.setTimeout(() => events.emit('announce', { text: 'DUCKS DEFEATED!', style: 'perfect' }), 1400);
      for (const f of this.players) f.celebrate();
    } else {
      events.emit('announce', { text: 'GAME OVER', style: 'ko' });
      events.emit('sfx', { name: 'ko' });
      for (const f of this.host.fighters) if (f.team === DUCK_TEAM && f.isActive) f.celebrate();
    }
  }
}
