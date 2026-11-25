import type { BeepVoice } from '../data/robots';
import type { AudioEngine } from './AudioEngine';
import { playTone } from './Synth';

export interface RobotVoicePlayer {
  /** A happy, excited burst of beeps. `take` picks a different phrase each time. */
  happy(voice: BeepVoice, take?: number): void;
  /** A sad, droopy burst of beeps (the loser). `take` picks a different phrase each time. */
  sad(voice: BeepVoice, take?: number): void;
  /** A short, sarcastic "uh-HUH?" (Ameca's roasts). */
  sass(voice: BeepVoice): void;
}

interface Beep {
  /** Start offset (s), length (s), start/end pitch as multiples of the base pitch. */
  at: number;
  len: number;
  from: number;
  to: number;
  wobble?: boolean;
}

type Pattern = () => Beep[];

/** Happy intervals (major-ish) so happy phrases always sound cheerful. */
const HAPPY = [1, 1.25, 1.5, 2, 2.5, 3];
const pickHappy = () => HAPPY[Math.floor(Math.random() * HAPPY.length)];

const HAPPY_PATTERNS: Record<BeepVoice['style'], Pattern> = {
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

/** Sad phrases: falling pitches, slow wobbles and power-downs. */
const SAD_PATTERNS: Pattern[] = [
  // Long droopy "bwoooooo..."
  () => [{ at: 0, len: 0.75, from: 1, to: 0.5, wobble: true }],
  // Sigh: "beep... boooo."
  () => [
    { at: 0, len: 0.18, from: 0.95, to: 0.9 },
    { at: 0.32, len: 0.5, from: 0.75, to: 0.55 },
  ],
  // Broken stutter then a low groan: "b-b-beep... bwuuu"
  () => [
    { at: 0, len: 0.05, from: 1, to: 1 },
    { at: 0.09, len: 0.05, from: 0.92, to: 0.92 },
    { at: 0.18, len: 0.05, from: 0.84, to: 0.84 },
    { at: 0.38, len: 0.55, from: 0.7, to: 0.4, wobble: true },
  ],
  // Power-down sweep: "wheeeoooowww..."
  () => [{ at: 0, len: 0.9, from: 1.3, to: 0.25 }],
  // Whimper: two little wobbly falls.
  () => [
    { at: 0, len: 0.25, from: 0.85, to: 0.7, wobble: true },
    { at: 0.35, len: 0.35, from: 0.8, to: 0.6, wobble: true },
  ],
];

const HAPPY_STYLES = Object.keys(HAPPY_PATTERNS) as BeepVoice['style'][];

/**
 * Synthesises R2-style robot beeps. Each robot keeps its own pitch and tone
 * (its "voice"), while the phrase changes from one take to the next.
 */
export class SynthRobotVoice implements RobotVoicePlayer {
  constructor(private engine: AudioEngine) {}

  happy(voice: BeepVoice, take = Math.floor(Math.random() * 5)): void {
    // Start from the robot's signature style, then rotate through the others.
    const style = HAPPY_STYLES[(HAPPY_STYLES.indexOf(voice.style) + take) % HAPPY_STYLES.length];
    this.speak(voice, HAPPY_PATTERNS[style](), 1, voice.speed);
  }

  sad(voice: BeepVoice, take = Math.floor(Math.random() * SAD_PATTERNS.length)): void {
    // Sad beeps are a little lower and slower than the robot's happy voice.
    const pattern = SAD_PATTERNS[(take + HAPPY_STYLES.indexOf(voice.style)) % SAD_PATTERNS.length]();
    this.speak(voice, pattern, 0.85, voice.speed * 0.8);
  }

  sass(voice: BeepVoice): void {
    // A dismissive drop, then an incredulous wobbly rise: "uh... HUH?"
    const lift = 1.5 + Math.random() * 0.4;
    this.speak(voice, [
      { at: 0, len: 0.11, from: 1.35, to: 1 },
      { at: 0.15, len: 0.24, from: 0.95, to: lift, wobble: true },
    ], 1, voice.speed);
  }

  private speak(voice: BeepVoice, beeps: Beep[], pitchScale: number, speed: number) {
    const ctx = this.engine.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t0 = ctx.currentTime + 0.02;
    const k = 1 / speed;
    const base = voice.pitch * pitchScale;
    for (const b of beeps) {
      const dur = Math.max(0.03, b.len * k);
      playTone(this.engine, {
        type: voice.wave,
        freq: base * b.from,
        freqEnd: base * b.to,
        start: t0 + b.at * k,
        dur,
        gain: voice.wave === 'sine' || voice.wave === 'triangle' ? 0.16 : 0.07,
        attack: 0.004,
        release: Math.min(0.08, dur * 0.4),
        dest: this.engine.sfxBus,
        vibrato: b.wobble ? { rate: pitchScale < 1 ? 7 : 16, depth: base * 0.06, delay: 0.01 } : undefined,
        filter: voice.wave === 'sawtooth' || voice.wave === 'square' ? { type: 'lowpass', freq: 4200 } : undefined,
      });
    }
  }
}
