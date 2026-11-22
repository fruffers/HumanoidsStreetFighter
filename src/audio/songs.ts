export type BassStyle = 'octave' | 'pump' | 'walking' | 'drive' | 'none';
/** Electronic lead synth voices (see SynthInstruments). */
export type LeadSynth = 'supersaw' | 'pluck' | 'acid' | 'brass' | 'bell' | 'piano' | 'violin';
export type ArpShape = 'up' | 'bounce' | 'octaves';

/** A song description. All music is drum-free electronic synth music. */
export interface SongSpec {
  id: string;
  /** Display name (used for robot theme songs on the win screen). */
  title?: string;
  genre?: 'EPIC' | 'DANCE';
  bpm: number;
  /** MIDI note of the key centre (lead plays around here). */
  root: number;
  scale: number[];
  /** Scale degree (0-based) of the chord for each bar. */
  progression: number[];
  seed: number;
  lead: LeadSynth;
  leadDensity: number;
  bass: BassStyle;
  arp: ArpShape | false;
  pad: boolean;
  /** Sidechain "pump" on every beat (rhythm without drums). */
  pulse?: boolean;
  swing?: number;
  /** Thicken the lead with octave + fifth (power-chord sound). */
  power?: boolean;
  /** Brass-style synth chord stabs on syncopated off-beats. */
  stabs?: boolean;
  /** Piano synth accompaniment: flowing broken chords, chords + scale runs, or epic block chords. */
  piano?: 'arpeggio' | 'runs' | 'chords';
  /** Optional song structure: each section overrides the base spec for its bars. */
  sections?: Partial<SongSpec>[];
}

export const MAJOR = [0, 2, 4, 5, 7, 9, 11];
export const MINOR = [0, 2, 3, 5, 7, 8, 10];
export const HARMONIC_MINOR = [0, 2, 3, 5, 7, 8, 11];
export const DORIAN = [0, 2, 3, 5, 7, 9, 10];
export const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];
export const PENTATONIC = [0, 2, 4, 7, 9];

/** Menu screens and stages – every one has its own soundtrack. */
const GAME_SONGS: SongSpec[] = [
  // EPIC piano-synth title theme (~1 minute before it loops), in six sections:
  // solo piano intro -> piano verse -> supersaw build-up with piano runs ->
  // power chorus over piano chords -> electric-violin bridge over piano runs ->
  // final chorus with the hook on electric violin.
  {
    id: 'title', bpm: 146, root: 74, scale: MINOR, progression: [0], seed: 500, lead: 'piano', leadDensity: 0.55, bass: 'none', arp: false, pad: false,
    sections: [
      { progression: [0, 5, 6, 4], seed: 501, lead: 'piano', leadDensity: 0.42, piano: 'arpeggio', bass: 'none', pad: true },
      { progression: [0, 5, 6, 0, 0, 5, 3, 4], seed: 502, lead: 'piano', leadDensity: 0.6, piano: 'arpeggio', bass: 'pump', pad: true, pulse: true },
      { progression: [3, 4, 5, 6], seed: 503, lead: 'supersaw', leadDensity: 0.72, piano: 'runs', bass: 'drive', arp: 'up', pad: true, pulse: true, stabs: true },
      { progression: [0, 6, 5, 6, 0, 6, 3, 4], seed: 504, lead: 'supersaw', leadDensity: 0.62, piano: 'chords', bass: 'drive', arp: 'octaves', pad: true, pulse: true, power: true, stabs: true },
      { progression: [3, 4, 2, 5], seed: 505, lead: 'violin', leadDensity: 0.7, piano: 'runs', bass: 'octave', arp: false, pad: true, pulse: false, power: false, stabs: false },
      { progression: [0, 6, 5, 6, 0, 6, 3, 4], seed: 504, lead: 'violin', leadDensity: 0.62, piano: 'chords', bass: 'drive', arp: 'bounce', pad: true, pulse: true, power: true, stabs: true },
    ],
  },
  // VS screen: dramatic synth brass and stabs while the fighters face off.
  { id: 'vs', bpm: 132, root: 69, scale: HARMONIC_MINOR, progression: [0, 0, 5, 4], seed: 202, lead: 'violin', leadDensity: 0.42, bass: 'drive', arp: 'bounce', pad: true, pulse: true, power: true, stabs: true },
  { id: 'select', bpm: 124, root: 65, scale: MAJOR, progression: [0, 3, 4, 0, 5, 3, 1, 4], seed: 21, lead: 'pluck', leadDensity: 0.5, bass: 'pump', arp: 'up', pad: true, pulse: true },
  // One soundtrack per stage.
  { id: 'market', bpm: 150, root: 74, scale: MAJOR, progression: [0, 3, 4, 3, 0, 5, 3, 4], seed: 33, lead: 'supersaw', leadDensity: 0.66, bass: 'octave', arp: 'up', pad: false, stabs: true },
  { id: 'pub', bpm: 112, root: 65, scale: MAJOR, progression: [0, 3, 0, 4, 5, 3, 1, 4], seed: 77, lead: 'bell', leadDensity: 0.52, bass: 'walking', arp: false, pad: true, swing: 0.12 },
  { id: 'mill', bpm: 124, root: 70, scale: MAJOR, progression: [0, 5, 3, 4, 0, 5, 1, 4], seed: 44, lead: 'pluck', leadDensity: 0.55, bass: 'walking', arp: 'bounce', pad: true, swing: 0.14 },
  { id: 'riverside', bpm: 140, root: 67, scale: DORIAN, progression: [0, 3, 0, 6, 0, 3, 4, 6], seed: 55, lead: 'acid', leadDensity: 0.5, bass: 'drive', arp: 'octaves', pad: true, pulse: true },
  { id: 'whitehorse', bpm: 146, root: 62, scale: MINOR, progression: [0, 6, 5, 6, 0, 6, 3, 4], seed: 303, lead: 'violin', leadDensity: 0.58, bass: 'drive', arp: 'up', pad: true, pulse: true, power: true },
  { id: 'moon', bpm: 128, root: 69, scale: MINOR, progression: [0, 5, 2, 6, 0, 5, 3, 4], seed: 66, lead: 'bell', leadDensity: 0.5, bass: 'pump', arp: 'octaves', pad: true, pulse: true },
];

/** Each robot's victory anthem – epic or dance – played on the win screen. */
const ROBOT_THEMES: Record<string, Omit<SongSpec, 'id'>> = {
  h1: { title: 'Marathon Meteor (Running Man Mix)', genre: 'DANCE', bpm: 128, root: 69, scale: MINOR, progression: [0, 5, 2, 6], seed: 1101, lead: 'supersaw', leadDensity: 0.6, bass: 'drive', arp: 'octaves', pad: true, pulse: true, stabs: true },
  h2: { title: 'Graceful Giant', genre: 'EPIC', bpm: 140, root: 67, scale: HARMONIC_MINOR, progression: [0, 5, 3, 4], seed: 1202, lead: 'violin', leadDensity: 0.55, bass: 'drive', arp: 'bounce', pad: true, pulse: true, power: true, stabs: true },
  h2x: { title: 'eXtra Spicy (Acid Mix)', genre: 'DANCE', bpm: 150, root: 64, scale: PHRYGIAN, progression: [0, 1, 0, 6], seed: 1303, lead: 'acid', leadDensity: 0.7, bass: 'drive', arp: 'octaves', pad: false, pulse: true },
  g1: { title: 'Kung Fu Kid', genre: 'EPIC', bpm: 150, root: 72, scale: PENTATONIC, progression: [0, 3, 4, 0], seed: 1404, lead: 'pluck', leadDensity: 0.68, bass: 'drive', arp: 'bounce', pad: true, pulse: true, power: true, stabs: true },
  g1boxing: { title: 'Ding Ding! (Knockout Anthem)', genre: 'EPIC', bpm: 136, root: 62, scale: MINOR, progression: [0, 0, 5, 6], seed: 1505, lead: 'brass', leadDensity: 0.5, bass: 'drive', arp: 'up', pad: true, pulse: true, power: true, stabs: true },
  nao: { title: 'Class Dismissed (Disco Edit)', genre: 'DANCE', bpm: 124, root: 76, scale: MAJOR, progression: [0, 5, 3, 4], seed: 1606, lead: 'bell', leadDensity: 0.62, bass: 'octave', arp: 'up', pad: true, pulse: true },
  pepper: { title: 'Emotional Damage (Feel-Good Mix)', genre: 'DANCE', bpm: 120, root: 72, scale: MAJOR, progression: [0, 3, 5, 4], seed: 1707, lead: 'pluck', leadDensity: 0.58, bass: 'octave', arp: 'bounce', pad: true, pulse: true, swing: 0.1 },
  ameca: { title: 'The Side-Eye Symphony', genre: 'EPIC', bpm: 138, root: 69, scale: HARMONIC_MINOR, progression: [0, 5, 3, 4], seed: 1808, lead: 'violin', leadDensity: 0.55, bass: 'drive', arp: 'octaves', pad: true, pulse: true, power: true },
  atlas: { title: 'Parkour! (Hyper Bounce)', genre: 'DANCE', bpm: 165, root: 66, scale: MINOR, progression: [0, 6, 5, 4], seed: 1909, lead: 'acid', leadDensity: 0.62, bass: 'drive', arp: 'bounce', pad: true, pulse: true },
  digit: { title: 'Warehouse Rave', genre: 'DANCE', bpm: 132, root: 64, scale: MINOR, progression: [0, 0, 5, 6], seed: 2010, lead: 'acid', leadDensity: 0.55, bass: 'pump', arp: 'octaves', pad: true, pulse: true, stabs: true },
  k1: { title: 'Golden Goal Stadium Anthem', genre: 'EPIC', bpm: 130, root: 67, scale: MAJOR, progression: [0, 4, 5, 3], seed: 2111, lead: 'brass', leadDensity: 0.5, bass: 'octave', arp: 'up', pad: true, pulse: true, power: true, stabs: true },
  bumi: { title: 'Bargain Bin Banger', genre: 'DANCE', bpm: 126, root: 70, scale: MAJOR, progression: [0, 3, 0, 4], seed: 2212, lead: 'pluck', leadDensity: 0.66, bass: 'pump', arp: 'bounce', pad: true, pulse: true, stabs: true },
  walker: { title: 'Hot-Swap Overdrive', genre: 'EPIC', bpm: 145, root: 62, scale: PHRYGIAN, progression: [0, 1, 6, 0], seed: 2313, lead: 'supersaw', leadDensity: 0.55, bass: 'drive', arp: 'octaves', pad: true, pulse: true, power: true, stabs: true },
};

/** Song id of a robot's victory theme. */
export const robotThemeId = (robotId: string) => `theme-${robotId}`;

export function getRobotTheme(robotId: string): SongSpec | undefined {
  return SONGS[robotThemeId(robotId)];
}

/**
 * Every song gets the piano synth. Songs can pick a style explicitly; otherwise:
 * epic/power tracks get block chords, chilled tracks flowing broken chords,
 * and faster dance tracks broken chords with sparkling scale runs.
 */
function withPiano(spec: SongSpec): SongSpec {
  if (spec.piano || spec.sections) return spec;
  const piano: SongSpec['piano'] = spec.genre === 'EPIC' || spec.power ? 'chords' : spec.bpm < 126 ? 'arpeggio' : 'runs';
  return { ...spec, piano };
}

export const SONGS: Record<string, SongSpec> = Object.fromEntries([
  ...GAME_SONGS.map((s) => [s.id, withPiano(s)] as const),
  ...Object.entries(ROBOT_THEMES).map(([robotId, spec]) => [robotThemeId(robotId), withPiano({ ...spec, id: robotThemeId(robotId) })] as const),
]);
