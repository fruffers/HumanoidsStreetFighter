import type { AudioEngine } from './AudioEngine';
import { composeSong, type NoteEvent } from './Composer';
import { SONGS, type SongSpec } from './songs';
import { SynthInstruments } from './SynthInstruments';

export interface MusicService {
  play(songId: string): void;
  stop(fade?: number): void;
}

const LOOKAHEAD = 0.15;
const TICK_MS = 25;

/** Schedules composed songs on the Web Audio clock with a look-ahead timer.
 * Sound design lives in SynthInstruments; this class only handles timing. */
export class SynthMusicPlayer implements MusicService {
  private songId: string | null = null;
  private score: NoteEvent[][] = [];
  private spec: SongSpec | null = null;
  private step = 0;
  private nextTime = 0;
  private timer: number | null = null;
  private out: GainNode | null = null;
  /** Side-chained bus for pads/arps (ducked by the kick). */
  private pump: GainNode | null = null;
  private instruments: SynthInstruments;
  private scoreCache = new Map<string, NoteEvent[][]>();

  constructor(private engine: AudioEngine) {
    this.instruments = new SynthInstruments(engine);
  }

  play(songId: string): void {
    if (this.songId === songId && this.timer !== null) return;
    const ctx = this.engine.ctx;
    if (!ctx) {
      this.songId = songId;
      return;
    }
    this.stop(0.35);
    const spec = SONGS[songId];
    if (!spec) return;
    this.songId = songId;
    this.spec = spec;
    if (!this.scoreCache.has(songId)) this.scoreCache.set(songId, composeSong(spec));
    this.score = this.scoreCache.get(songId)!;
    this.step = 0;
    this.out = ctx.createGain();
    this.out.gain.value = 1;
    this.out.connect(this.engine.musicBus);
    this.pump = ctx.createGain();
    this.pump.connect(this.out);
    this.nextTime = ctx.currentTime + 0.12;
    this.timer = window.setInterval(() => this.schedule(), TICK_MS);
  }

  /** Re-start whichever song was requested before audio was unlocked. */
  resume(): void {
    if (this.songId && this.timer === null) {
      const id = this.songId;
      this.songId = null;
      this.play(id);
    }
  }

  stop(fade = 0.4): void {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    const ctx = this.engine.ctx;
    const out = this.out;
    if (ctx && out) {
      out.gain.setTargetAtTime(0, ctx.currentTime, Math.max(0.01, fade / 4));
      window.setTimeout(() => out.disconnect(), fade * 1000 + 600);
    }
    this.out = null;
    this.pump = null;
    this.songId = null;
  }

  private schedule() {
    const ctx = this.engine.ctx;
    if (!ctx || !this.spec || !this.out || !this.pump) return;
    const stepDur = 60 / this.spec.bpm / 4;
    const bus = { out: this.out, pump: this.pump };
    while (this.nextTime < ctx.currentTime + LOOKAHEAD) {
      const swing = this.spec.swing && this.step % 2 === 1 ? stepDur * this.spec.swing : 0;
      for (const ev of this.score[this.step]) this.instruments.play(ev, this.nextTime + swing, stepDur, this.spec, bus);
      this.nextTime += stepDur;
      this.step = (this.step + 1) % this.score.length;
    }
    // If the tab was hidden we may have fallen far behind – resync.
    if (this.nextTime < ctx.currentTime - 0.5) this.nextTime = ctx.currentTime + 0.05;
  }
}
