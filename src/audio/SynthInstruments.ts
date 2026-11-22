import type { AudioEngine } from './AudioEngine';
import type { NoteEvent } from './Composer';
import type { LeadSynth, SongSpec } from './songs';
import { midiToFreq, playTone } from './Synth';

/** Where an instrument plays: the song bus and a side-chained ("pumping") bus. */
export interface InstrumentBuses {
  out: AudioNode;
  pump: GainNode;
}

/**
 * Purely electronic instrument rack – no drums: supersaws, plucks, acid lines,
 * synth brass, FM-style bells, a filtered saw/sub bass, arps and pumping pads.
 */
export class SynthInstruments {
  constructor(private e: AudioEngine) {}

  play(ev: NoteEvent, t: number, stepDur: number, spec: SongSpec, bus: InstrumentBuses): void {
    const dur = ev.len * stepDur;
    switch (ev.track) {
      case 'lead':
        this.lead(spec.lead, ev.midi, t, dur, ev.vel, bus.out);
        if (spec.power) {
          for (const off of [-12, -5]) {
            playTone(this.e, { type: 'sawtooth', freq: midiToFreq(ev.midi + off), start: t, dur: dur * 0.92, gain: 0.026 * ev.vel, dest: bus.out, attack: 0.01, release: 0.06, detune: 10, filter: { type: 'lowpass', freq: 2400, q: 1 } });
          }
        }
        break;
      case 'bass':
        // Filtered saw for growl + pure sine sub for weight.
        playTone(this.e, { type: 'sawtooth', freq: midiToFreq(ev.midi), start: t, dur: dur * 0.85, gain: 0.08 * ev.vel, dest: bus.out, attack: 0.004, release: 0.04, filter: { type: 'lowpass', freq: 1100, freqEnd: 260, q: 5 } });
        playTone(this.e, { type: 'sine', freq: midiToFreq(ev.midi), start: t, dur: dur * 0.85, gain: 0.2 * ev.vel, dest: bus.out, release: 0.04 });
        break;
      case 'arp':
        // Plucky saw arp through the echo – the classic synth sparkle.
        playTone(this.e, { type: 'sawtooth', freq: midiToFreq(ev.midi), start: t, dur: stepDur * 0.7, gain: 0.034 * ev.vel, dest: bus.pump, attack: 0.003, release: 0.05, filter: { type: 'lowpass', freq: 4200, freqEnd: 700, q: 3 }, send: { node: this.e.echoSend, gain: 0.45 } });
        break;
      case 'pad':
        for (const det of [-12, 0, 12]) {
          playTone(this.e, { type: 'sawtooth', freq: midiToFreq(ev.midi), start: t, dur, gain: 0.016, dest: bus.pump, attack: 0.25, release: 0.4, detune: det, filter: { type: 'lowpass', freq: 1700, q: 0.8 } });
        }
        break;
      case 'stab':
        for (const det of [-9, 9]) {
          playTone(this.e, { type: 'sawtooth', freq: midiToFreq(ev.midi), start: t, dur: Math.min(0.18, dur), gain: 0.032 * ev.vel, dest: bus.out, attack: 0.003, release: 0.09, detune: det, filter: { type: 'lowpass', freq: 3800, freqEnd: 900, q: 2 } });
        }
        break;
      case 'pulse': {
        // Silent sidechain trigger: duck the pads/arps on every beat for that EDM pump.
        const g = bus.pump.gain;
        g.setValueAtTime(0.3, t);
        g.linearRampToValueAtTime(1, t + stepDur * 3);
        break;
      }
    }
  }

  private lead(kind: LeadSynth, midi: number, t: number, dur: number, vel: number, dest: AudioNode) {
    const f = midiToFreq(midi);
    const echo = { node: this.e.echoSend, gain: 0.55 };
    const vib = dur > 0.25 ? { rate: 5.5, depth: 5, delay: 0.15 } : undefined;
    switch (kind) {
      case 'supersaw':
        for (const det of [-16, 0, 16]) {
          playTone(this.e, { type: 'sawtooth', freq: f, start: t, dur: dur * 0.94, gain: 0.03 * vel, dest, attack: 0.008, release: 0.08, detune: det, vibrato: vib, filter: { type: 'lowpass', freq: 3600, q: 0.9 }, send: echo });
        }
        break;
      case 'pluck':
        playTone(this.e, { type: 'sawtooth', freq: f, start: t, dur: Math.min(dur, 0.35), gain: 0.07 * vel, dest, attack: 0.002, release: 0.12, filter: { type: 'lowpass', freq: 5000, freqEnd: 500, q: 4 }, send: echo });
        playTone(this.e, { type: 'square', freq: f * 2, start: t, dur: 0.08, gain: 0.015 * vel, dest });
        break;
      case 'acid':
        playTone(this.e, { type: 'sawtooth', freq: f, start: t, dur: dur * 0.9, gain: 0.065 * vel, dest, attack: 0.004, release: 0.05, filter: { type: 'lowpass', freq: 2600, freqEnd: 280, q: 14 }, send: echo });
        break;
      case 'brass':
        for (const det of [-8, 8]) {
          playTone(this.e, { type: 'sawtooth', freq: f, start: t, dur: dur * 0.94, gain: 0.04 * vel, dest, attack: 0.04, release: 0.1, detune: det, vibrato: vib, filter: { type: 'lowpass', freq: 1300, freqEnd: 2800, q: 1.5 }, send: echo });
        }
        break;
      case 'bell':
        playTone(this.e, { type: 'sine', freq: f, start: t, dur: Math.max(0.4, dur), gain: 0.11 * vel, dest, attack: 0.002, release: 0.35, send: echo });
        playTone(this.e, { type: 'sine', freq: f * 2.76, start: t, dur: 0.25, gain: 0.035 * vel, dest, attack: 0.002, release: 0.2 });
        playTone(this.e, { type: 'triangle', freq: f * 2, start: t, dur: 0.15, gain: 0.03 * vel, dest });
        break;
    }
  }
}
