export type DrumStyle = 'pop' | 'four' | 'halftime' | 'breakbeat' | 'epic' | 'taiko';
export type BassStyle = 'octave' | 'pump' | 'walking' | 'drive';

export interface SongSpec {
  id: string;
  bpm: number;
  /** MIDI note of the key centre (lead plays around here). */
  root: number;
  scale: number[];
  /** Scale degree (0-based) of the chord for each bar. */
  progression: number[];
  seed: number;
  lead: OscillatorType | 'pulse';
  leadDensity: number;
  drums: DrumStyle;
  bass: BassStyle;
  arp: boolean;
  pad: boolean;
  swing?: number;
  /** Thicken the lead with octave + fifth (power-chord "guitar hero" sound). */
  power?: boolean;
  /** Brass-style chord stabs on syncopated off-beats. */
  stabs?: boolean;
}

export const MAJOR = [0, 2, 4, 5, 7, 9, 11];
export const MINOR = [0, 2, 3, 5, 7, 8, 10];

export const HARMONIC_MINOR = [0, 2, 3, 5, 7, 8, 11];
export const DORIAN = [0, 2, 3, 5, 7, 9, 10];

/** Every menu screen and every stage has its own soundtrack. */
export const SONGS: Record<string, SongSpec> = {
  // EPIC fighting-game title theme: minor key, power-chord lead, brass stabs, driving bass and drums.
  title: {
    id: 'title', bpm: 158, root: 74, scale: MINOR, progression: [0, 5, 6, 0, 0, 5, 3, 4],
    seed: 101, lead: 'sawtooth', leadDensity: 0.62, drums: 'epic', bass: 'drive', arp: true, pad: true, power: true, stabs: true,
  },
  // VS screen: thunderous battle drums and stabs while the fighters face off.
  vs: {
    id: 'vs', bpm: 132, root: 69, scale: HARMONIC_MINOR, progression: [0, 0, 5, 4],
    seed: 202, lead: 'sawtooth', leadDensity: 0.42, drums: 'taiko', bass: 'drive', arp: false, pad: true, power: true, stabs: true,
  },
  select: {
    id: 'select', bpm: 128, root: 65, scale: MAJOR, progression: [0, 3, 4, 0, 5, 3, 1, 4],
    seed: 21, lead: 'pulse', leadDensity: 0.5, drums: 'four', bass: 'pump', arp: true, pad: false,
  },
  // --- One soundtrack per stage --------------------------------------------------
  market: {
    id: 'market', bpm: 150, root: 74, scale: MAJOR, progression: [0, 3, 4, 3, 0, 5, 3, 4],
    seed: 33, lead: 'square', leadDensity: 0.66, drums: 'breakbeat', bass: 'octave', arp: true, pad: false, stabs: true,
  },
  pub: {
    id: 'pub', bpm: 112, root: 65, scale: MAJOR, progression: [0, 3, 0, 4, 5, 3, 1, 4],
    seed: 77, lead: 'triangle', leadDensity: 0.52, drums: 'pop', bass: 'walking', arp: false, pad: true, swing: 0.18,
  },
  mill: {
    id: 'mill', bpm: 124, root: 70, scale: MAJOR, progression: [0, 5, 3, 4, 0, 5, 1, 4],
    seed: 44, lead: 'pulse', leadDensity: 0.55, drums: 'pop', bass: 'walking', arp: false, pad: true, swing: 0.14,
  },
  riverside: {
    id: 'riverside', bpm: 140, root: 67, scale: DORIAN, progression: [0, 3, 0, 6, 0, 3, 4, 6],
    seed: 55, lead: 'sawtooth', leadDensity: 0.5, drums: 'four', bass: 'drive', arp: true, pad: true,
  },
  whitehorse: {
    id: 'whitehorse', bpm: 146, root: 62, scale: MINOR, progression: [0, 6, 5, 6, 0, 6, 3, 4],
    seed: 303, lead: 'sawtooth', leadDensity: 0.58, drums: 'epic', bass: 'drive', arp: true, pad: true, power: true,
  },
  moon: {
    id: 'moon', bpm: 128, root: 69, scale: MINOR, progression: [0, 5, 2, 6, 0, 5, 3, 4],
    seed: 66, lead: 'sawtooth', leadDensity: 0.5, drums: 'four', bass: 'pump', arp: true, pad: true,
  },
};
