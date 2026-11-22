import type { AudioEngine } from './AudioEngine';

export const midiToFreq = (m: number) => 440 * 2 ** ((m - 69) / 12);

export interface ToneOptions {
  type?: OscillatorType | 'pulse';
  freq: number;
  /** Optional glide target reached at the end of the note. */
  freqEnd?: number;
  start: number;
  dur: number;
  gain: number;
  attack?: number;
  release?: number;
  dest: AudioNode;
  vibrato?: { rate: number; depth: number; delay?: number };
  filter?: { type: BiquadFilterType; freq: number; q?: number; freqEnd?: number };
  detune?: number;
  /** Extra output (e.g. echo send) at this level. */
  send?: { node: AudioNode; gain: number };
}

/** One enveloped oscillator note. Everything is scheduled on the audio clock. */
export function playTone(engine: AudioEngine, o: ToneOptions): void {
  const ctx = engine.ctx;
  if (!ctx) return;
  const osc = ctx.createOscillator();
  if (o.type === 'pulse') osc.setPeriodicWave(engine.pulse());
  else osc.type = o.type ?? 'square';
  osc.frequency.setValueAtTime(o.freq, o.start);
  if (o.freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.freqEnd), o.start + o.dur);
  if (o.detune) osc.detune.value = o.detune;

  const amp = ctx.createGain();
  const attack = o.attack ?? 0.005;
  const release = o.release ?? 0.06;
  const end = o.start + o.dur;
  amp.gain.setValueAtTime(0.0001, o.start);
  amp.gain.linearRampToValueAtTime(o.gain, o.start + attack);
  amp.gain.setValueAtTime(o.gain, Math.max(o.start + attack, end - release));
  amp.gain.exponentialRampToValueAtTime(0.0001, end);

  let node: AudioNode = osc;
  if (o.filter) {
    const f = ctx.createBiquadFilter();
    f.type = o.filter.type;
    f.frequency.setValueAtTime(o.filter.freq, o.start);
    if (o.filter.freqEnd) f.frequency.exponentialRampToValueAtTime(o.filter.freqEnd, end);
    f.Q.value = o.filter.q ?? 1;
    node.connect(f);
    node = f;
  }
  node.connect(amp);
  amp.connect(o.dest);
  if (o.send) {
    const s = ctx.createGain();
    s.gain.value = o.send.gain;
    amp.connect(s);
    s.connect(o.send.node);
  }

  if (o.vibrato) {
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = o.vibrato.rate;
    depth.gain.setValueAtTime(0, o.start);
    depth.gain.linearRampToValueAtTime(o.vibrato.depth, o.start + (o.vibrato.delay ?? 0.08));
    lfo.connect(depth);
    depth.connect(osc.frequency);
    lfo.start(o.start);
    lfo.stop(end + 0.02);
  }
  osc.start(o.start);
  osc.stop(end + 0.02);
}

export interface NoiseOptions {
  start: number;
  dur: number;
  gain: number;
  dest: AudioNode;
  filter: BiquadFilterType;
  freq: number;
  freqEnd?: number;
  q?: number;
  attack?: number;
}

/** Filtered white-noise burst – hats, snares, whooshes and impacts. */
export function playNoise(engine: AudioEngine, o: NoiseOptions): void {
  const ctx = engine.ctx;
  if (!ctx) return;
  const src = ctx.createBufferSource();
  src.buffer = engine.noise();
  const f = ctx.createBiquadFilter();
  f.type = o.filter;
  f.frequency.setValueAtTime(o.freq, o.start);
  if (o.freqEnd) f.frequency.exponentialRampToValueAtTime(o.freqEnd, o.start + o.dur);
  f.Q.value = o.q ?? 1;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, o.start);
  amp.gain.linearRampToValueAtTime(o.gain, o.start + (o.attack ?? 0.002));
  amp.gain.exponentialRampToValueAtTime(0.0001, o.start + o.dur);
  src.connect(f);
  f.connect(amp);
  amp.connect(o.dest);
  src.start(o.start, Math.random() * 0.5);
  src.stop(o.start + o.dur + 0.02);
}
