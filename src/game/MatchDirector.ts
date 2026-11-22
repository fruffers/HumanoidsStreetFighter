import type { EventBus } from '../core/EventBus';
import type { PlayerSlot } from '../core/types';
import { GAME } from './config';
import type { Fighter } from './Fighter';
import type { GameEvents } from './GameEvents';

export type MatchPhase = 'intro' | 'fight' | 'roundEnd' | 'matchEnd' | 'done';

const INTRO_ROUND = 1.5;
const INTRO_FIGHT = 2.3;
const ROUND_END = 3.6;
const MATCH_END = 3.4;

/** Runs rounds: intro call-outs, the clock, KO/time-up decisions and match results. */
export class MatchDirector {
  phase: MatchPhase = 'intro';
  round = 1;
  timer: number = GAME.roundTime;
  /** Slow-motion multiplier the simulation should apply (KO drama). */
  timeScale = 1;
  private t = 0;
  private announcedFight = false;
  private roundWinner: PlayerSlot | null = null;
  private matchWinner: PlayerSlot | null = null;
  private celebrated = false;
  private lastTick = Math.ceil(GAME.roundTime);

  constructor(private fighters: [Fighter, Fighter], private events: EventBus<GameEvents>) {}

  get inputEnabled(): boolean {
    return this.phase === 'fight';
  }

  startRound(): void {
    this.phase = 'intro';
    this.t = 0;
    this.timer = GAME.roundTime;
    this.lastTick = Math.ceil(GAME.roundTime);
    this.announcedFight = false;
    this.roundWinner = null;
    this.celebrated = false;
    this.timeScale = 1;
    this.fighters[0].resetForRound(-1.7, 1);
    this.fighters[1].resetForRound(1.7, -1);
    this.events.emit('roundStart', { round: this.round });
    const finalRound = this.fighters[0].roundWins === GAME.roundsToWin - 1 && this.fighters[1].roundWins === GAME.roundsToWin - 1;
    const text = finalRound ? 'FINAL ROUND' : `ROUND ${this.round}`;
    this.events.emit('announce', { text, style: 'round', voice: finalRound ? 'Final round!' : `Round ${this.round}!` });
    this.events.emit('sfx', { name: 'bell' });
  }

  update(dt: number): void {
    this.t += dt;
    switch (this.phase) {
      case 'intro':
        if (!this.announcedFight && this.t > INTRO_ROUND) {
          this.announcedFight = true;
          this.events.emit('announce', { text: 'FIGHT!', style: 'fight', voice: 'Fight!' });
        }
        if (this.t > INTRO_FIGHT) {
          this.phase = 'fight';
          this.t = 0;
          for (const f of this.fighters) f.setState('idle');
        }
        break;
      case 'fight':
        this.timer = Math.max(0, this.timer - dt);
        if (this.timer <= 10 && Math.ceil(this.timer) < this.lastTick) {
          this.lastTick = Math.ceil(this.timer);
          this.events.emit('sfx', { name: 'tick' });
        }
        this.checkRoundOver();
        break;
      case 'roundEnd':
        this.timeScale = this.t < 1.1 ? 0.35 : 1;
        if (!this.celebrated && this.t > 1.6) {
          this.celebrated = true;
          if (this.roundWinner !== null) this.fighters[this.roundWinner].celebrate();
        }
        if (this.t > ROUND_END) this.afterRound();
        break;
      case 'matchEnd':
        this.timeScale = 1;
        if (this.t > MATCH_END) {
          this.phase = 'done';
          this.events.emit('matchOver', { winner: this.matchWinner! });
        }
        break;
      case 'done':
        break;
    }
  }

  private checkRoundOver() {
    const [a, b] = this.fighters;
    const aKO = a.health <= 0;
    const bKO = b.health <= 0;
    if (aKO || bKO) {
      const winner: PlayerSlot | null = aKO && bKO ? null : aKO ? 1 : 0;
      this.endRound(winner, 'ko');
    } else if (this.timer <= 0) {
      const fa = a.healthFraction;
      const fb = b.healthFraction;
      const winner: PlayerSlot | null = Math.abs(fa - fb) < 0.001 ? null : fa > fb ? 0 : 1;
      this.endRound(winner, 'time');
    }
  }

  private endRound(winner: PlayerSlot | null, reason: 'ko' | 'time') {
    this.phase = 'roundEnd';
    this.t = 0;
    this.roundWinner = winner;
    if (winner !== null) this.fighters[winner].roundWins++;
    if (reason === 'ko') {
      this.events.emit('announce', { text: 'K.O.!', style: 'ko', voice: 'K O!' });
      this.events.emit('sfx', { name: 'ko' });
      this.events.emit('shake', { amount: 0.45 });
      if (winner !== null) this.events.emit('ko', { loser: winner === 0 ? 1 : 0 });
    } else {
      this.events.emit('announce', { text: 'TIME UP!', style: 'time', voice: 'Time up!' });
      this.events.emit('sfx', { name: 'bell' });
    }
    if (winner === null) {
      window.setTimeout(() => this.events.emit('announce', { text: 'DRAW!', style: 'draw', voice: 'Draw!' }), 1300);
    } else if (this.fighters[winner].health >= this.fighters[winner].stats.maxHealth) {
      window.setTimeout(() => this.events.emit('announce', { text: 'PERFECT!', style: 'perfect', voice: 'Perfect!' }), 1300);
    }
    this.events.emit('roundOver', { winner });
  }

  private afterRound() {
    const [a, b] = this.fighters;
    const champion = a.roundWins >= GAME.roundsToWin ? 0 : b.roundWins >= GAME.roundsToWin ? 1 : null;
    const outOfRounds = this.round >= GAME.maxRounds;
    if (champion !== null || outOfRounds) {
      this.matchWinner = champion ?? (a.roundWins > b.roundWins ? 0 : b.roundWins > a.roundWins ? 1 : a.healthFraction >= b.healthFraction ? 0 : 1);
      this.phase = 'matchEnd';
      this.t = 0;
      this.fighters[this.matchWinner].celebrate();
      return;
    }
    this.round++;
    this.startRound();
  }
}
