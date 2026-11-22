import type { BeepVoice } from '../data/robots';
import type { AudioEngine } from './AudioEngine';
import { playTone } from './Synth';

export interface RobotVoicePlayer {
  /** A happy, excited burst of robot beeps in this robot's own voice. */
  happy(voice: BeepVoice): void;
}

interface Beep {
  /** Start offset (s), length (s), start/end pitch as multiples of the base pitch. */
  at: number;
  len: number;
  from: number;
  to: number;
  wobble?: boolean;
}

/** Happy intervals (major-ish) so every phrase sounds cheerful. */
const HAPPY = [1, 1.25, 1.5, 2, 2.5, 3];
const pickHappy = () => HAPPY[Math.floor(Math.random() * HAPPY.length)];

/** Builds a phrase for each beep style; every call varies a little so it feels alive. */
const PATTERNS: Record<BeepVoice['style'], () => Beep[]> = {
  // Quick rising chirps: "bwip! bwip-bwip! bweeep!"
  chirp: () => {
    const n = 3 + Math.floor(Math.random() * 2);
    const out: Beep[] = [];
    for (let i = 0; i < n; i++) {
      const f = pickHappy();
      out.push({ at: i * 0.11, len: 0.08, from: f, to: f * 1.5 });
    }
    out.push({ at: n * 0.11 + 0.04, len: 0.22, from: 1.5, to: 3 });
    return out;
  },
  // Wobbly, sing-song warbles: "wee-oo-wee!"
  warble: () => [
    { at: 0, len: 0.2, from: 1, to: 1.6, wobble: true },
    { at: 0.24, len: 0.16, from: 1.8, to: 1.2, wobble: true },
    { at: 0.44, len: 0.32, from: 1.25, to: 2.4, wobble: true },
  ],
  // Rapid excited trill then a whoop: "bibibibibi-WHEEE!"
  trill: () => {
    const out: Beep[] = [];
    for (let i = 0; i < 8; i++) out.push({ at: i * 0.045, len: 0.035, from: i % 2 ? 1.5 : 1.25, to: i % 2 ? 1.5 : 1.25 });
    out.push({ at: 0.4, len: 0.3, from: 1.2, to: 3 });
    return out;
  },
  // Little victory fanfare arpeggio: "beep-beep-beep-BEEEP!"
  arp: () => [
    { at: 0, len: 0.08, from: 1, to: 1 },
    { at: 0.1, len: 0.08, from: 1.25, to: 1.25 },
    { at: 0.2, len: 0.08, from: 1.5, to: 1.5 },
    { at: 0.3, len: 0.26, from: 2, to: 2.1, wobble: true },
  ],
  // Bouncy "beep-boop-beep-boop-BEEP!"
  boop: () => [
    { at: 0, len: 0.1, from: 1.5, to: 1.4 },
    { at: 0.13, len: 0.12, from: 1, to: 0.8 },
    { at: 0.28, len: 0.1, from: 1.5, to: 1.4 },
    { at: 0.41, len: 0.12, from: 1, to: 0.8 },
    { at: 0.56, len: 0.22, from: 1.6, to: 2.6 },
  ],
};

/** Synthesises R2-style happy robot beeps, unique to each robot's BeepVoice. */
export class SynthRobotVoice implements RobotVoicePlayer {
  constructor(private engine: AudioEngine) {}

  happy(voice: BeepVoice): void {
    const ctx = this.engine.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t0 = ctx.currentTime + 0.02;
    const k = 1 / voice.speed;
    for (const b of PATTERNS[voice.style]()) {
      const start = t0 + b.at * k;
      const dur = Math.max(0.03, b.len * k);
      playTone(this.engine, {
        type: voice.wave,
        freq: voice.pitch * b.from,
        freqEnd: voice.pitch * b.to,
        start,
        dur,
        gain: voice.wave === 'sine' || voice.wave === 'triangle' ? 0.16 : 0.07,
        attack: 0.004,
        release: Math.min(0.05, dur * 0.4),
        dest: this.engine.sfxBus,
        vibrato: b.wobble ? { rate: 16, depth: voice.pitch * 0.06, delay: 0.01 } : undefined,
        filter: voice.wave === 'sawtooth' || voice.wave === 'square' ? { type: 'lowpass', freq: 4200 } : undefined,
      });
    }
  }
}
