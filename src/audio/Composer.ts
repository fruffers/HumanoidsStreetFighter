import { seededRandom } from '../core/math';
import type { SongSpec } from './songs';

export type Track = 'lead' | 'bass' | 'arp' | 'pad' | 'stab' | 'kick' | 'snare' | 'hat' | 'openhat' | 'tom' | 'crash';

export interface NoteEvent {
  track: Track;
  midi: number;
  /** Length in 16th-note steps. */
  len: number;
  vel: number;
}

export const STEPS_PER_BAR = 16;

/**
 * Turns a compact SongSpec into a looping 16th-note score.
 * Melodies are built from a seeded motif (A A' B A-cadence) snapped onto the
 * chord of each bar, so every song is catchy, diatonic and repeatable.
 */
export function composeSong(spec: SongSpec): NoteEvent[][] {
  const rnd = seededRandom(spec.seed);
  const bars = spec.progression.length;
  const steps: NoteEvent[][] = Array.from({ length: bars * STEPS_PER_BAR }, () => []);
  const scaleNote = (degree: number, base: number) => {
    const oct = Math.floor(degree / spec.scale.length);
    const idx = ((degree % spec.scale.length) + spec.scale.length) % spec.scale.length;
    return base + oct * 12 + spec.scale[idx];
  };
  const chordDegrees = (bar: number) => {
    const r = spec.progression[bar];
    return [r, r + 2, r + 4];
  };

  // --- Melody -------------------------------------------------------------
  const makeRhythm = (): { start: number; len: number }[] => {
    const weights = [1, 0.15, 0.45, 0.2, 0.75, 0.15, 0.5, 0.25];
    const notes: { start: number; len: number }[] = [];
    for (let s = 0; s < 32; s++) {
      const w = weights[s % 8] * spec.leadDensity * 1.35;
      if (rnd() < w) notes.push({ start: s, len: 1 });
    }
    if (!notes.length || notes[0].start !== 0) notes.unshift({ start: 0, len: 1 });
    for (let i = 0; i < notes.length; i++) {
      const next = i + 1 < notes.length ? notes[i + 1].start : 32;
      notes[i].len = Math.max(1, Math.min(4, next - notes[i].start - (rnd() < 0.2 ? 1 : 0)));
    }
    return notes;
  };
  const makeContour = (n: number) => Array.from({ length: n }, () => {
    const r = rnd();
    return r < 0.3 ? 1 : r < 0.55 ? -1 : r < 0.7 ? 2 : r < 0.82 ? -2 : r < 0.9 ? 0 : 3;
  });

  const rhythmA = makeRhythm();
  const rhythmB = makeRhythm();
  const contourA = makeContour(rhythmA.length);
  const contourB = makeContour(rhythmB.length);
  const plan: [typeof rhythmA, number[]][] = [];
  for (let phrase = 0; phrase < bars / 2; phrase++) {
    plan.push(phrase % 4 === 2 ? [rhythmB, contourB] : [rhythmA, contourA]);
  }

  let degree = 7; // start an octave above the tonic in scale steps
  plan.forEach(([rhythm, contour], phrase) => {
    const isLast = phrase === plan.length - 1;
    rhythm.forEach((n, i) => {
      const bar = phrase * 2 + Math.floor(n.start / 16);
      const strong = n.start % 4 === 0;
      degree += contour[i];
      if (strong) {
        // Snap to the nearest chord tone (any octave).
        const tones = chordDegrees(bar).flatMap((d) => [d, d + 7, d + 14]);
        degree = tones.reduce((best, t) => (Math.abs(t - degree) < Math.abs(best - degree) ? t : best), tones[0]);
      }
      if (degree < 3) degree += 3;
      if (degree > 13) degree -= 4;
      let len = n.len;
      if (isLast && i === rhythm.length - 1) {
        degree = 7;
        len = Math.min(4, 32 - n.start);
      }
      const step = phrase * 32 + n.start;
      steps[step].push({ track: 'lead', midi: scaleNote(degree, spec.root - 12), len, vel: strong ? 1 : 0.8 });
    });
  });

  // --- Harmony ------------------------------------------------------------
  for (let bar = 0; bar < bars; bar++) {
    const base = bar * STEPS_PER_BAR;
    const [r, third, fifth] = chordDegrees(bar);
    const bassRoot = scaleNote(r, spec.root - 36);
    const bassFifth = scaleNote(fifth, spec.root - 36);
    const bassThird = scaleNote(third, spec.root - 36);
    switch (spec.bass) {
      case 'octave':
        for (let s = 0; s < 16; s += 2) steps[base + s].push({ track: 'bass', midi: s % 4 === 0 ? bassRoot : bassRoot + 12, len: 2, vel: 1 });
        break;
      case 'pump':
        for (let s = 0; s < 16; s += 2) steps[base + s].push({ track: 'bass', midi: s === 14 ? bassFifth : bassRoot, len: 2, vel: s % 4 === 0 ? 1 : 0.75 });
        break;
      case 'drive':
        // Relentless 8th-note root with a fifth/octave lift at the end of the bar.
        for (let s = 0; s < 16; s += 2) steps[base + s].push({ track: 'bass', midi: s >= 12 ? (s === 14 ? bassRoot + 12 : bassFifth) : bassRoot, len: 2, vel: s % 4 === 0 ? 1 : 0.8 });
        break;
      case 'walking': {
        const next = scaleNote(spec.progression[(bar + 1) % bars], spec.root - 36);
        const walk = [bassRoot, bassThird, bassFifth, next + (next > bassFifth ? -1 : 1)];
        walk.forEach((m, i) => steps[base + i * 4].push({ track: 'bass', midi: m, len: 3, vel: 1 }));
        break;
      }
    }
    if (spec.arp) {
      const tones = [r, third, fifth, r + 7].map((d) => scaleNote(d, spec.root - 12));
      for (let s = 0; s < 16; s++) steps[base + s].push({ track: 'arp', midi: tones[s % 4] + (s >= 8 ? 12 : 0), len: 1, vel: s % 4 === 0 ? 1 : 0.6 });
    }
    if (spec.stabs) {
      const stabSteps = bar % 2 === 0 ? [0, 3, 6, 10] : [0, 3, 6, 12, 14];
      for (const st of stabSteps) for (const d of [r, third, fifth]) steps[base + st].push({ track: 'stab', midi: scaleNote(d, spec.root - 12), len: 1, vel: st === 0 ? 1 : 0.75 });
    }
    if (spec.pad) {
      for (const d of [r, third, fifth]) steps[base].push({ track: 'pad', midi: scaleNote(d, spec.root - 12), len: 16, vel: 1 });
    }

    // --- Drums --------------------------------------------------------------
    const fill = bar === bars - 1;
    const hit = (s: number, track: Track, vel = 1) => steps[base + s].push({ track, midi: 0, len: 1, vel });
    switch (spec.drums) {
      case 'pop':
        [0, 8].forEach((s) => hit(s, 'kick'));
        if (bar % 2 === 1) hit(10, 'kick', 0.8);
        [4, 12].forEach((s) => hit(s, 'snare'));
        for (let s = 0; s < 16; s += 2) hit(s, s === 14 ? 'openhat' : 'hat', s % 4 === 0 ? 1 : 0.6);
        break;
      case 'four':
        [0, 4, 8, 12].forEach((s) => hit(s, 'kick'));
        [4, 12].forEach((s) => hit(s, 'snare'));
        [2, 6, 10, 14].forEach((s) => hit(s, 'openhat', 0.7));
        break;
      case 'halftime':
        [0, 10].forEach((s) => hit(s, 'kick'));
        hit(8, 'snare');
        for (let s = 0; s < 16; s++) hit(s, 'hat', s % 2 === 0 ? 0.6 : 0.3);
        break;
      case 'epic':
        [0, 4, 8, 12, 14].forEach((s) => hit(s, 'kick', s === 14 ? 0.7 : 1));
        [4, 12].forEach((s) => hit(s, 'snare'));
        for (let s = 0; s < 16; s++) hit(s, 'hat', s % 4 === 2 ? 0.7 : 0.35);
        if (bar % 4 === 0) hit(0, 'crash');
        if (bar % 4 === 3) [8, 10, 12, 13, 14, 15].forEach((s, i) => steps[base + s].push({ track: 'tom', midi: 52 - i * 2, len: 1, vel: 0.8 }));
        break;
      case 'taiko':
        // Big drums: thunderous toms on a battle rhythm.
        [0, 3, 6, 8, 11, 12, 14].forEach((s, i) => steps[base + s].push({ track: 'tom', midi: i % 3 === 0 ? 40 : 45, len: 1, vel: s === 0 || s === 8 ? 1 : 0.7 }));
        [0, 8].forEach((s) => hit(s, 'kick'));
        hit(12, 'snare', 0.6);
        if (bar % 2 === 0) hit(0, 'crash');
        break;
      case 'breakbeat':
        [0, 6, 10].forEach((s) => hit(s, 'kick'));
        [4, 12].forEach((s) => hit(s, 'snare'));
        hit(15, 'snare', 0.4);
        for (let s = 0; s < 16; s += 2) hit(s, 'hat', 0.7);
        break;
    }
    if (fill) [13, 14, 15].forEach((s) => hit(s, 'snare', 0.5 + (s - 13) * 0.2));
  }
  return steps;
}
