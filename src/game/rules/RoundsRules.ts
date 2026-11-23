import { GAME } from '../config';
import type { Fighter } from '../Fighter';
import type { MatchPhase, MatchRules, RulesHost } from './MatchRules';

const INTRO_ROUND = 1.5;
const INTRO_FIGHT = 2.3;
const ROUND_END = 3.6;
const MATCH_END = 3.4;

/**
 * Classic best-of-three rounds for any number of teams (1v1 is simply two teams
 * of one). A team loses the round when all its members are knocked out, or on
 * time-up when its average health is lower.
 */
export class RoundsRules implements MatchRules {
  phase: MatchPhase = 'intro';
  round = 1;
  timer: number = GAME.roundTime;
  timeScale = 1;
  readonly status = null;
  readonly boss = null;
  teamWins: number[];
  private t = 0;
  private announcedFight = false;
  private roundWinner: number | null = null;
  private matchWinner: number | null = null;
  private celebrated = false;
  private lastTick = Math.ceil(GAME.roundTime);
  private downed = new Set<number>();

  constructor(private host: RulesHost) {
    const teams = Math.max(...host.fighters.map((f) => f.team)) + 1;
    this.teamWins = new Array(teams).fill(0);
  }

  get inputEnabled(): boolean {
    return this.phase === 'fight';
  }

  private members(team: number): Fighter[] {
    return this.host.fighters.filter((f) => f.team === team && !f.removed);
  }

  private teamAlive(team: number): boolean {
    return this.members(team).some((f) => f.health > 0);
  }

  private teamHealth(team: number): number {
    const m = this.members(team);
    return m.reduce((sum, f) => sum + f.healthFraction, 0) / Math.max(1, m.length);
  }

  start(): void {
    this.startRound();
  }

  private startRound(): void {
    const { events } = this.host;
    this.phase = 'intro';
    this.t = 0;
    this.timer = GAME.roundTime;
    this.lastTick = Math.ceil(GAME.roundTime);
    this.announcedFight = false;
    this.roundWinner = null;
    this.celebrated = false;
    this.timeScale = 1;
    this.downed.clear();
    // Team 0 lines up on the left, team 1 on the right, team-mates side by side.
    this.teamWins.forEach((_, team) => {
      this.members(team).forEach((f, i) => {
        const side = team === 0 ? -1 : 1;
        f.resetForRound(side * (1.7 + i * 1.3), team === 0 ? 1 : -1);
      });
    });
    events.emit('roundStart', { round: this.round });
    const finalRound = this.teamWins.every((w) => w === GAME.roundsToWin - 1);
    events.emit('announce', { text: finalRound ? 'FINAL ROUND' : `ROUND ${this.round}`, style: 'round' });
    events.emit('sfx', { name: 'bell' });
  }

  update(dt: number): void {
    const { events, fighters } = this.host;
    this.t += dt;
    switch (this.phase) {
      case 'intro':
        if (!this.announcedFight && this.t > INTRO_ROUND) {
          this.announcedFight = true;
          events.emit('announce', { text: 'FIGHT!', style: 'fight' });
        }
        if (this.t > INTRO_FIGHT) {
          this.phase = 'fight';
          this.t = 0;
          for (const f of fighters) if (!f.removed) f.setState('idle');
        }
        break;
      case 'fight':
        this.timer = Math.max(0, this.timer - dt);
        if (this.timer <= 10 && Math.ceil(this.timer) < this.lastTick) {
          this.lastTick = Math.ceil(this.timer);
          events.emit('sfx', { name: 'tick' });
        }
        this.reportDowned();
        this.checkRoundOver();
        break;
      case 'roundEnd':
        this.timeScale = this.t < 1.1 ? 0.35 : 1;
        if (!this.celebrated && this.t > 1.6) {
          this.celebrated = true;
          if (this.roundWinner !== null) this.members(this.roundWinner).forEach((f) => f.celebrate());
        }
        if (this.t > ROUND_END) this.afterRound();
        break;
      case 'matchEnd':
        this.timeScale = 1;
        if (this.t > MATCH_END) {
          this.phase = 'done';
          events.emit('matchOver', { winner: this.matchWinner! });
        }
        break;
      default:
        break;
    }
  }

  /** In team fights, call out each robot as it goes down. */
  private reportDowned() {
    for (const f of this.host.fighters) {
      if (f.health <= 0 && !this.downed.has(f.slot)) {
        this.downed.add(f.slot);
        this.host.events.emit('ko', { loser: f.slot });
      }
    }
  }

  private checkRoundOver() {
    const alive = this.teamWins.map((_, team) => this.teamAlive(team));
    const standing = alive.filter(Boolean).length;
    if (standing <= 1) {
      const winner = standing === 1 ? alive.indexOf(true) : null;
      this.endRound(winner, 'ko');
    } else if (this.timer <= 0) {
      const health = this.teamWins.map((_, team) => this.teamHealth(team));
      const best = Math.max(...health);
      const leaders = health.filter((h) => Math.abs(h - best) < 0.001).length;
      this.endRound(leaders > 1 ? null : health.indexOf(best), 'time');
    }
  }

  private endRound(winner: number | null, reason: 'ko' | 'time') {
    const { events } = this.host;
    this.phase = 'roundEnd';
    this.t = 0;
    this.roundWinner = winner;
    if (winner !== null) this.teamWins[winner]++;
    for (const f of this.host.fighters) f.roundWins = this.teamWins[f.team] ?? 0;
    if (reason === 'ko') {
      events.emit('announce', { text: 'K.O.!', style: 'ko' });
      events.emit('sfx', { name: 'ko' });
      events.emit('shake', { amount: 0.45 });
    } else {
      events.emit('announce', { text: 'TIME UP!', style: 'time' });
      events.emit('sfx', { name: 'bell' });
    }
    if (winner === null) {
      window.setTimeout(() => events.emit('announce', { text: 'DRAW!', style: 'draw' }), 1300);
    } else if (this.members(winner).every((f) => f.health >= f.stats.maxHealth)) {
      window.setTimeout(() => events.emit('announce', { text: 'PERFECT!', style: 'perfect' }), 1300);
    }
    events.emit('roundOver', { winner });
  }

  private afterRound() {
    const champion = this.teamWins.findIndex((w) => w >= GAME.roundsToWin);
    if (champion >= 0 || this.round >= GAME.maxRounds) {
      const best = Math.max(...this.teamWins);
      const leaders = this.teamWins.map((w, i) => (w === best ? i : -1)).filter((i) => i >= 0);
      this.matchWinner = champion >= 0 ? champion
        : leaders.length === 1 ? leaders[0]
        : leaders.reduce((a, b) => (this.teamHealth(b) > this.teamHealth(a) ? b : a));
      this.phase = 'matchEnd';
      this.t = 0;
      this.members(this.matchWinner).forEach((f) => f.celebrate());
      return;
    }
    this.round++;
    this.startRound();
  }
}
