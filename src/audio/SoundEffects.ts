import type { AudioEngine } from './AudioEngine';
import { midiToFreq, playNoise, playTone } from './Synth';

export type SfxName =
  | 'punch' | 'kick' | 'heavy' | 'block' | 'jump' | 'doubleJump' | 'land' | 'whoosh'
  | 'superCharge' | 'superRelease' | 'ko' | 'select' | 'confirm' | 'back' | 'win' | 'lose'
  | 'vsStinger' | 'bell' | 'projectile' | 'shockwave' | 'tick' | 'kombo';

export interface SoundEffectPlayer {
  play(name: SfxName): void;
}

type Recipe = (e: AudioEngine, t: number, out: AudioNode) => void;

const thump = (e: AudioEngine, t: number, out: AudioNode, f0: number, f1: number, dur: number, gain: number) =>
  playTone(e, { type: 'sine', freq: f0, freqEnd: f1, start: t, dur, gain, dest: out, release: dur * 0.8 });

/** Electric violin note for the jingles: bowed attack, singing vibrato, echo. */
const violin = (e: AudioEngine, midi: number, t: number, dur: number, gain: number, out: AudioNode, glideTo?: number) => {
  const f = midiToFreq(midi);
  for (const det of [-6, 6]) {
    playTone(e, { type: 'sawtooth', freq: f, freqEnd: glideTo ? midiToFreq(glideTo) : undefined, start: t, dur, gain, dest: out, attack: 0.06, release: Math.min(0.3, dur * 0.5), detune: det, vibrato: { rate: 6, depth: f * 0.008, delay: 0.1 }, filter: { type: 'lowpass', freq: 3800, q: 3 }, send: { node: e.echoSend, gain: 0.5 } });
  }
};

const RECIPES: Record<SfxName, Recipe> = {
  punch: (e, t, o) => {
    playNoise(e, { start: t, dur: 0.09, gain: 0.5, dest: o, filter: 'bandpass', freq: 1900, freqEnd: 500, q: 1.2 });
    thump(e, t, o, 230, 70, 0.1, 0.65);
    playTone(e, { type: 'square', freq: 900 + Math.random() * 200, freqEnd: 1400, start: t, dur: 0.04, gain: 0.05, dest: o });
  },
  kick: (e, t, o) => {
    thump(e, t, o, 170, 48, 0.15, 0.85);
    playNoise(e, { start: t, dur: 0.13, gain: 0.4, dest: o, filter: 'lowpass', freq: 1100, q: 0.8 });
    playTone(e, { type: 'triangle', freq: 280, freqEnd: 560, start: t + 0.01, dur: 0.12, gain: 0.12, dest: o });
  },
  heavy: (e, t, o) => {
    thump(e, t, o, 130, 38, 0.3, 1);
    playNoise(e, { start: t, dur: 0.28, gain: 0.6, dest: o, filter: 'bandpass', freq: 2600, freqEnd: 300, q: 0.8 });
    playNoise(e, { start: t, dur: 0.45, gain: 0.16, dest: o, filter: 'highpass', freq: 4500 });
    playTone(e, { type: 'triangle', freq: 200, freqEnd: 700, start: t + 0.02, dur: 0.2, gain: 0.12, dest: o });
  },
  block: (e, t, o) => {
    playTone(e, { type: 'square', freq: 1420, start: t, dur: 0.07, gain: 0.09, dest: o });
    playTone(e, { type: 'square', freq: 2130, start: t + 0.01, dur: 0.1, gain: 0.06, dest: o });
    playNoise(e, { start: t, dur: 0.06, gain: 0.22, dest: o, filter: 'highpass', freq: 5000 });
  },
  jump: (e, t, o) => {
    playTone(e, { type: 'pulse', freq: 330, freqEnd: 900, start: t, dur: 0.15, gain: 0.13, dest: o });
  },
  doubleJump: (e, t, o) => {
    playTone(e, { type: 'pulse', freq: 520, freqEnd: 1400, start: t, dur: 0.12, gain: 0.11, dest: o });
    playTone(e, { type: 'triangle', freq: 1568, start: t + 0.08, dur: 0.1, gain: 0.08, dest: o });
    playTone(e, { type: 'triangle', freq: 2093, start: t + 0.13, dur: 0.1, gain: 0.06, dest: o });
  },
  land: (e, t, o) => {
    playNoise(e, { start: t, dur: 0.08, gain: 0.22, dest: o, filter: 'lowpass', freq: 450 });
    thump(e, t, o, 110, 60, 0.07, 0.35);
  },
  whoosh: (e, t, o) => {
    playNoise(e, { start: t, dur: 0.18, gain: 0.18, dest: o, filter: 'bandpass', freq: 700, freqEnd: 2600, q: 2, attack: 0.05 });
  },
  superCharge: (e, t, o) => {
    playTone(e, { type: 'sawtooth', freq: 180, freqEnd: 900, start: t, dur: 0.55, gain: 0.12, dest: o, filter: { type: 'lowpass', freq: 600, freqEnd: 5000, q: 6 } });
    playNoise(e, { start: t, dur: 0.55, gain: 0.18, dest: o, filter: 'bandpass', freq: 400, freqEnd: 6000, q: 3, attack: 0.3 });
    [72, 76, 79, 84, 88].forEach((m, i) =>
      playTone(e, { type: 'triangle', freq: midiToFreq(m), start: t + 0.08 * i, dur: 0.12, gain: 0.09, dest: o }));
  },
  superRelease: (e, t, o) => {
    RECIPES.heavy(e, t, o);
    playTone(e, { type: 'sawtooth', freq: 1200, freqEnd: 90, start: t, dur: 0.6, gain: 0.12, dest: o, filter: { type: 'lowpass', freq: 3000, freqEnd: 300 } });
    [96, 91, 88, 84].forEach((m, i) =>
      playTone(e, { type: 'triangle', freq: midiToFreq(m), start: t + 0.1 + 0.05 * i, dur: 0.12, gain: 0.06, dest: o }));
  },
  ko: (e, t, o) => {
    thump(e, t, o, 110, 30, 0.6, 1);
    playNoise(e, { start: t, dur: 0.9, gain: 0.5, dest: o, filter: 'lowpass', freq: 3000, freqEnd: 200 });
    playTone(e, { type: 'sawtooth', freq: 700, freqEnd: 70, start: t + 0.05, dur: 0.9, gain: 0.1, dest: o, filter: { type: 'lowpass', freq: 2000 } });
  },
  select: (e, t, o) => {
    playTone(e, { type: 'square', freq: 880, start: t, dur: 0.045, gain: 0.06, dest: o });
  },
  confirm: (e, t, o) => {
    playTone(e, { type: 'pulse', freq: 660, start: t, dur: 0.07, gain: 0.1, dest: o });
    playTone(e, { type: 'pulse', freq: 990, start: t + 0.07, dur: 0.12, gain: 0.1, dest: o });
  },
  back: (e, t, o) => {
    playTone(e, { type: 'pulse', freq: 520, freqEnd: 300, start: t, dur: 0.1, gain: 0.09, dest: o });
  },
  win: (e, t, o) => {
    const step = 0.13;
    const notes = [72, 76, 79, 84, 79, 84];
    notes.forEach((m, i) => {
      playTone(e, { type: 'pulse', freq: midiToFreq(m), start: t + i * step, dur: step * 0.9, gain: 0.12, dest: o });
      playTone(e, { type: 'triangle', freq: midiToFreq(m - 12), start: t + i * step, dur: step * 0.9, gain: 0.14, dest: o });
    });
    const end = t + notes.length * step;
    [72, 76, 79, 84].forEach((m) =>
      playTone(e, { type: 'pulse', freq: midiToFreq(m), start: end, dur: 0.9, gain: 0.06, dest: o, vibrato: { rate: 6, depth: 6, delay: 0.2 }, release: 0.5 }));
    playTone(e, { type: 'triangle', freq: midiToFreq(48), start: end, dur: 0.9, gain: 0.2, dest: o, release: 0.5 });
    // Triumphant violin soaring over the fanfare.
    violin(e, 79, t, notes.length * step, 0.035, o);
    violin(e, 84, end, 1.1, 0.045, o);
  },
  lose: (e, t, o) => {
    // Sad trombone: wah... wah... wah... wahhhhh
    const notes: [number, number][] = [[67, 0.32], [66, 0.32], [65, 0.32], [64, 1.1]];
    let at = t;
    for (const [m, d] of notes) {
      playTone(e, {
        type: 'sawtooth', freq: midiToFreq(m), start: at, dur: d, gain: 0.14, dest: o, attack: 0.04, release: 0.12,
        filter: { type: 'lowpass', freq: 500, freqEnd: 1600, q: 4 },
        vibrato: d > 0.5 ? { rate: 5, depth: 9, delay: 0.25 } : undefined,
      });
      at += d;
    }
    // A sad violin weeping along: slow falling notes ending in a droopy glide.
    violin(e, 79, t, 0.62, 0.035, o);
    violin(e, 77, t + 0.64, 0.62, 0.035, o);
    violin(e, 76, t + 1.28, 1.0, 0.04, o, 71);
  },
  vsStinger: (e, t, o) => {
    playNoise(e, { start: t, dur: 0.5, gain: 0.3, dest: o, filter: 'bandpass', freq: 300, freqEnd: 5000, q: 2, attack: 0.35 });
    thump(e, t + 0.4, o, 140, 40, 0.4, 1);
    [60, 64, 67, 71].forEach((m) =>
      playTone(e, { type: 'sawtooth', freq: midiToFreq(m), start: t + 0.4, dur: 0.6, gain: 0.05, dest: o, filter: { type: 'lowpass', freq: 3500, freqEnd: 600 } }));
  },
  bell: (e, t, o) => {
    playTone(e, { type: 'sine', freq: 1318, start: t, dur: 1.4, gain: 0.25, dest: o, attack: 0.002, release: 1.3 });
    playTone(e, { type: 'sine', freq: 2637, start: t, dur: 0.9, gain: 0.08, dest: o, attack: 0.002, release: 0.8 });
    playTone(e, { type: 'sine', freq: 3520, start: t, dur: 0.5, gain: 0.05, dest: o, attack: 0.002, release: 0.45 });
  },
  projectile: (e, t, o) => {
    playTone(e, { type: 'pulse', freq: 1400, freqEnd: 260, start: t, dur: 0.25, gain: 0.12, dest: o });
    playNoise(e, { start: t, dur: 0.3, gain: 0.15, dest: o, filter: 'bandpass', freq: 3000, freqEnd: 800, q: 2 });
  },
  shockwave: (e, t, o) => {
    thump(e, t, o, 90, 30, 0.5, 1);
    playNoise(e, { start: t, dur: 0.6, gain: 0.45, dest: o, filter: 'lowpass', freq: 1200, freqEnd: 150 });
  },
  kombo: (e, t, o) => {
    // Rising sparkly arpeggio + crash: a kombo landed!
    [72, 76, 79, 84, 88, 91].forEach((m, i) =>
      playTone(e, { type: 'pulse', freq: midiToFreq(m), start: t + i * 0.045, dur: 0.1, gain: 0.08, dest: o }));
    playNoise(e, { start: t, dur: 0.5, gain: 0.18, dest: o, filter: 'highpass', freq: 5000 });
  },
  tick: (e, t, o) => {
    playTone(e, { type: 'square', freq: 1760, start: t, dur: 0.03, gain: 0.05, dest: o });
  },
};

export class SynthSoundEffects implements SoundEffectPlayer {
  private lastPlayed = new Map<SfxName, number>();

  constructor(private engine: AudioEngine) {}

  play(name: SfxName): void {
    const ctx = this.engine.ctx;
    if (!ctx || ctx.state !== 'running') return;
    // Avoid stacking identical sounds in the same instant.
    const last = this.lastPlayed.get(name) ?? -1;
    if (ctx.currentTime - last < 0.03) return;
    this.lastPlayed.set(name, ctx.currentTime);
    RECIPES[name](this.engine, ctx.currentTime + 0.005, this.engine.sfxBus);
  }
}
