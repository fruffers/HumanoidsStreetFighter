import { seededRandom } from '../core/math';
import type { SongSpec } from './songs';

export type Track = 'lead' | 'bass' | 'arp' | 'pad' | 'stab' | 'pulse' | 'piano' | 'kick' | 'violin';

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
  // Multi-section songs (intro / verse / build / chorus...) are composed section by
  // section and joined, so long pieces never feel like a short loop.
  if (spec.sections?.length) {
    return spec.sections.flatMap((section) => composeSection({ ...spec, ...section, sections: undefined }));
  }
  return composeSection(spec);
}

function composeSection(spec: SongSpec): NoteEvent[][] {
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

  let violinNote = scaleNote(4, spec.root);
  // --- Harmony ------------------------------------------------------------
  for (let bar = 0; bar < bars; bar++) {
    const base = bar * STEPS_PER_BAR;
    const [r, third, fifth] = chordDegrees(bar);
    const bassRoot = scaleNote(r, spec.root - 36);
    const bassFifth = scaleNote(fifth, spec.root - 36);
    const bassThird = scaleNote(third, spec.root - 36);
    // --- Piano accompaniment ------------------------------------------------------
    if (spec.piano) {
      const low = (d: number, oct = 0) => scaleNote(d, spec.root - 24) + oct * 12;
      const P = (s: number, midi: number, len: number, vel: number) => steps[base + s].push({ track: 'piano', midi, len, vel });
      if (spec.piano === 'house') {
        // House-piano stabs on a syncopated groove (the classic 90s dance piano).
        const groove = bar % 2 === 0 ? [0, 3, 6, 10, 12] : [0, 3, 6, 8, 11, 14];
        for (const s of groove) for (const d of [r, third, fifth, r + 7]) P(s, low(d, 1), 1, s === 0 ? 1 : 0.85);
      } else if (spec.piano === 'chords') {
        // Syncopated epic block chords with a low octave.
        for (const [s, len, vel] of [[0, 6, 1], [6, 4, 0.8], [10, 6, 0.9]] as const) {
          for (const d of [r, third, fifth]) P(s, low(d, 1), len, vel);
        }
        P(0, low(r), 8, 1);
        P(8, low(r), 8, 0.8);
      } else {
        // Flowing broken chords across two octaves (8th notes).
        const shape = [low(r), low(fifth), low(r, 1), low(third, 1), low(fifth, 1), low(third, 1), low(r, 1), low(fifth)];
        const runBar = spec.piano === 'runs' && bar % 2 === 1;
        const count = runBar ? 4 : 8;
        for (let i = 0; i < count; i++) P(i * 2, shape[i], 2, i === 0 ? 1 : 0.7);
        if (runBar) {
          // Sparkling 16th-note scale run up into the next bar.
          for (let i = 0; i < 8; i++) P(8 + i, scaleNote(r + i, spec.root - 12), 1, 0.6 + i * 0.04);
        }
      }
    }

    switch (spec.bass) {
      case 'octave':
        for (let s = 0; s < 16; s += 2) steps[base + s].push({ track: 'bass', midi: s % 4 === 0 ? bassRoot : bassRoot + 12, len: 2, vel: 1 });
        break;
      case 'pump':
        for (let s = 0; s < 16; s += 2) steps[base + s].push({ track: 'bass', midi: s === 14 ? bassFifth : bassRoot, len: 2, vel: s % 4 === 0 ? 1 : 0.75 });
        break;
      case 'offbeat':
        // Classic dance off-beat bass: silent on the beat, bouncing on every "and".
        for (const s of [2, 6, 10, 14]) steps[base + s].push({ track: 'bass', midi: s === 14 ? bassFifth : bassRoot + 12, len: 2, vel: 1 });
        steps[base].push({ track: 'bass', midi: bassRoot, len: 1, vel: 0.7 });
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
      // Arp shapes: rising, bouncing up-and-down, or octave-jumping trance style.
      const shape = spec.arp === 'bounce' ? [0, 1, 2, 3, 2, 1] : spec.arp === 'octaves' ? [0, 4, 1, 4, 2, 4, 3, 4] : [0, 1, 2, 3];
      for (let s = 0; s < 16; s++) {
        const n = shape[s % shape.length];
        const midi = n === 4 ? tones[0] + 12 : tones[n] + (s >= 8 && spec.arp === 'up' ? 12 : 0);
        steps[base + s].push({ track: 'arp', midi, len: 1, vel: s % 4 === 0 ? 1 : 0.6 });
      }
    }
    if (spec.stabs) {
      const stabSteps = bar % 2 === 0 ? [0, 3, 6, 10] : [0, 3, 6, 12, 14];
      for (const st of stabSteps) for (const d of [r, third, fifth]) steps[base + st].push({ track: 'stab', midi: scaleNote(d, spec.root - 12), len: 1, vel: st === 0 ? 1 : 0.75 });
    }
    if (spec.pad) {
      for (const d of [r, third, fifth]) steps[base].push({ track: 'pad', midi: scaleNote(d, spec.root - 12), len: 16, vel: 1 });
    }

    // --- Synth pulse (no drums) ---------------------------------------------------
    // A silent trigger on every beat that ducks the pads & arps: the sidechain
    // "pump" of electronic music, giving rhythm without any percussion.
    if (spec.pulse) for (const st of [0, 4, 8, 12]) steps[base + st].push({ track: 'pulse', midi: 0, len: 1, vel: 1 });
    if (spec.softKick) for (const st of [0, 4, 8, 12]) steps[base + st].push({ track: 'kick', midi: 0, len: 1, vel: st === 0 ? 1 : 0.85 });

    // --- Violin counter-melody ----------------------------------------------------------
    // Long singing notes that move smoothly between chord tones, with a little
    // rising flourish at the end of every 4-bar phrase.
    if (spec.violin) {
      const tones = [r, third, fifth, r + 7, third + 7].map((d) => scaleNote(d, spec.root));
      const nearest = (m: number) => tones.reduce((best, t) => (Math.abs(t - m) < Math.abs(best - m) ? t : best), tones[0]);
      if (bar % 4 === 3) {
        [0, 4, 8, 12].forEach((s, i) => {
          violinNote = scaleNote(r + 2 + i, spec.root);
          steps[base + s].push({ track: 'violin', midi: violinNote, len: 4, vel: 0.8 + i * 0.05 });
        });
      } else {
        violinNote = nearest(violinNote + (bar % 2 === 0 ? 2 : -1));
        steps[base].push({ track: 'violin', midi: violinNote, len: 8, vel: 1 });
        violinNote = nearest(violinNote + (rnd() < 0.5 ? 3 : -2));
        steps[base + 8].push({ track: 'violin', midi: violinNote, len: 8, vel: 0.9 });
      }
    }

  }
  return steps;
}
