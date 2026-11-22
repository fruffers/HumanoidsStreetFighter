import type { AudioEngine } from './AudioEngine';
import { composeSong, type NoteEvent } from './Composer';
import { SONGS, type SongSpec } from './songs';
import { midiToFreq, playNoise, playTone } from './Synth';

export interface MusicService {
  play(songId: string): void;
  stop(fade?: number): void;
}

const LOOKAHEAD = 0.15;
const TICK_MS = 25;

/** Schedules composed songs on the Web Audio clock with a look-ahead timer. */
export class SynthMusicPlayer implements MusicService {
  private songId: string | null = null;
  private score: NoteEvent[][] = [];
  private spec: SongSpec | null = null;
  private step = 0;
  private nextTime = 0;
  private timer: number | null = null;
  private out: GainNode | null = null;
  private scoreCache = new Map<string, NoteEvent[][]>();

  constructor(private engine: AudioEngine) {}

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
    this.songId = null;
  }

  private schedule() {
    const ctx = this.engine.ctx;
    if (!ctx || !this.spec || !this.out) return;
    const stepDur = 60 / this.spec.bpm / 4;
    while (this.nextTime < ctx.currentTime + LOOKAHEAD) {
      const swing = this.spec.swing && this.step % 2 === 1 ? stepDur * this.spec.swing : 0;
      for (const ev of this.score[this.step]) this.voice(ev, this.nextTime + swing, stepDur);
      this.nextTime += stepDur;
      this.step = (this.step + 1) % this.score.length;
    }
    // If the tab was hidden we may have fallen far behind – resync.
    if (this.nextTime < ctx.currentTime - 0.5) this.nextTime = ctx.currentTime + 0.05;
  }

  private voice(ev: NoteEvent, t: number, stepDur: number) {
    const e = this.engine;
    const out = this.out!;
    const spec = this.spec!;
    const dur = ev.len * stepDur;
    switch (ev.track) {
      case 'lead':
        playTone(e, {
          type: spec.lead, freq: midiToFreq(ev.midi), start: t, dur: dur * 0.92, gain: (spec.lead === 'triangle' ? 0.16 : 0.075) * ev.vel,
          dest: out, attack: 0.01, release: 0.05, vibrato: dur > 0.25 ? { rate: 5.5, depth: 5, delay: 0.12 } : undefined,
          filter: spec.lead === 'sawtooth' ? { type: 'lowpass', freq: 2400, q: 2 } : undefined,
          send: { node: e.echoSend, gain: 0.6 },
        });
        if (spec.power) {
          // Power-chord thickening: octave below + fifth, slightly detuned saws.
          for (const [off, g] of [[-12, 0.05], [-5, 0.035]] as const) {
            playTone(e, { type: 'sawtooth', freq: midiToFreq(ev.midi + off), start: t, dur: dur * 0.92, gain: g * ev.vel, dest: out, attack: 0.01, release: 0.05, detune: 8, filter: { type: 'lowpass', freq: 2600, q: 1.2 } });
          }
        }
        break;
      case 'stab':
        playTone(e, { type: 'sawtooth', freq: midiToFreq(ev.midi), start: t, dur: Math.min(0.16, dur), gain: 0.05 * ev.vel, dest: out, attack: 0.004, release: 0.08, detune: 6, filter: { type: 'lowpass', freq: 3400, freqEnd: 900, q: 1.5 } });
        playTone(e, { type: 'square', freq: midiToFreq(ev.midi + 12), start: t, dur: Math.min(0.12, dur), gain: 0.018 * ev.vel, dest: out, filter: { type: 'lowpass', freq: 2500 } });
        break;
      case 'tom':
        playTone(e, { type: 'sine', freq: midiToFreq(ev.midi), freqEnd: midiToFreq(ev.midi) * 0.55, start: t, dur: 0.32, gain: 0.55 * ev.vel, dest: out, release: 0.25 });
        playNoise(e, { start: t, dur: 0.12, gain: 0.12 * ev.vel, dest: out, filter: 'lowpass', freq: 900 });
        break;
      case 'crash':
        playNoise(e, { start: t, dur: 1.1, gain: 0.11 * ev.vel, dest: out, filter: 'highpass', freq: 4500 });
        break;
      case 'bass':
        playTone(e, { type: 'triangle', freq: midiToFreq(ev.midi), start: t, dur: dur * 0.85, gain: 0.26 * ev.vel, dest: out, release: 0.04 });
        playTone(e, { type: 'square', freq: midiToFreq(ev.midi), start: t, dur: dur * 0.5, gain: 0.025 * ev.vel, dest: out, filter: { type: 'lowpass', freq: 700 } });
        break;
      case 'arp':
        playTone(e, { type: 'square', freq: midiToFreq(ev.midi), start: t, dur: stepDur * 0.6, gain: 0.022 * ev.vel, dest: out, filter: { type: 'lowpass', freq: 3200 }, send: { node: e.echoSend, gain: 0.4 } });
        break;
      case 'pad':
        playTone(e, { type: 'sawtooth', freq: midiToFreq(ev.midi), start: t, dur, gain: 0.018, dest: out, attack: 0.25, release: 0.4, detune: 7, filter: { type: 'lowpass', freq: 1100, q: 0.7 } });
        break;
      case 'kick':
        playTone(e, { type: 'sine', freq: 150, freqEnd: 42, start: t, dur: 0.14, gain: 0.5 * ev.vel, dest: out, release: 0.1 });
        break;
      case 'snare':
        playNoise(e, { start: t, dur: 0.13, gain: 0.2 * ev.vel, dest: out, filter: 'bandpass', freq: 1900, q: 0.9 });
        playTone(e, { type: 'triangle', freq: 220, freqEnd: 160, start: t, dur: 0.06, gain: 0.12 * ev.vel, dest: out });
        break;
      case 'hat':
        playNoise(e, { start: t, dur: 0.035, gain: 0.07 * ev.vel, dest: out, filter: 'highpass', freq: 8000 });
        break;
      case 'openhat':
        playNoise(e, { start: t, dur: 0.12, gain: 0.06 * ev.vel, dest: out, filter: 'highpass', freq: 7000 });
        break;
    }
  }
}
