export type DrumStyle = 'pop' | 'four' | 'halftime' | 'breakbeat';
export type BassStyle = 'octave' | 'pump' | 'walking';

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
}

export const MAJOR = [0, 2, 4, 5, 7, 9, 11];
export const MINOR = [0, 2, 3, 5, 7, 8, 10];

export const SONGS: Record<string, SongSpec> = {
  title: {
    id: 'title', bpm: 140, root: 72, scale: MAJOR, progression: [0, 4, 5, 3, 0, 4, 3, 4],
    seed: 7, lead: 'pulse', leadDensity: 0.62, drums: 'pop', bass: 'octave', arp: true, pad: false,
  },
  select: {
    id: 'select', bpm: 128, root: 65, scale: MAJOR, progression: [0, 3, 4, 0, 5, 3, 1, 4],
    seed: 21, lead: 'pulse', leadDensity: 0.5, drums: 'four', bass: 'pump', arp: true, pad: false,
  },
  market: {
    id: 'market', bpm: 150, root: 74, scale: MAJOR, progression: [0, 3, 4, 3, 0, 5, 3, 4],
    seed: 33, lead: 'square', leadDensity: 0.66, drums: 'breakbeat', bass: 'octave', arp: true, pad: false,
  },
  mill: {
    id: 'mill', bpm: 124, root: 70, scale: MAJOR, progression: [0, 5, 3, 4, 0, 5, 1, 4],
    seed: 44, lead: 'pulse', leadDensity: 0.55, drums: 'pop', bass: 'walking', arp: false, pad: true, swing: 0.14,
  },
  riverside: {
    id: 'riverside', bpm: 116, root: 67, scale: MAJOR, progression: [0, 2, 3, 4, 0, 2, 3, 0],
    seed: 55, lead: 'triangle', leadDensity: 0.48, drums: 'halftime', bass: 'walking', arp: true, pad: true,
  },
  pub: {
    id: 'pub', bpm: 112, root: 65, scale: MAJOR, progression: [0, 3, 0, 4, 5, 3, 1, 4],
    seed: 77, lead: 'triangle', leadDensity: 0.52, drums: 'pop', bass: 'walking', arp: false, pad: true, swing: 0.18,
  },
  moon: {
    id: 'moon', bpm: 128, root: 69, scale: MINOR, progression: [0, 5, 2, 6, 0, 5, 3, 4],
    seed: 66, lead: 'sawtooth', leadDensity: 0.5, drums: 'four', bass: 'pump', arp: true, pad: true,
  },
};
