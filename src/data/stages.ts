export interface StageDefinition {
  id: string;
  name: string;
  location: string;
  blurb: string;
  /** Background file name (without extension) from Resources/Backgrounds. */
  image: string;
  /**
   * Where the fighters' floor is in the picture (0 = top edge, 1 = bottom edge).
   * The picture is fixed in the world, so feet stay planted on this line.
   */
  groundY: number;
  /**
   * How wide the picture is in the world, in metres, measured at the floor line from
   * things of known size in it (people, cars, benches...). This keeps the robots – shown
   * at their real heights – in true scale with their surroundings. The fighting area is
   * as wide as the picture allows (up to 12.4 m).
   */
  widthM: number;
  /** Colour multiplied over fighters so they sit in the scene's lighting. */
  fighterTint: [number, number, number];
  /** Background brightness (slightly dimmed so the fighters pop). */
  backdropBrightness: number;
  /** Multiplier on gravity – the Moon is floaty! */
  gravityScale: number;
  musicId: string;
  badge?: string;
}

const base = import.meta.env.BASE_URL;
export const stageImageUrl = (s: StageDefinition) => `${base}backgrounds/${s.image}.webp`;
export const stageThumbUrl = (s: StageDefinition) => `${base}backgrounds/${s.image}-thumb.webp`;

export const STAGES: StageDefinition[] = [
  {
    id: 'market',
    name: 'Wantage Marketplace',
    location: 'Market Place, Wantage',
    blurb: 'Neon market night under the watchful eye of King Alfred. Mind the bookshop window!',
    image: 'CyberPunkWantage',
    groundY: 0.86,
    // A person walking at the floor line is ~275 px of 1672 tall: ~6.5 mm per pixel.
    widthM: 11.2,
    fighterTint: [0.98, 0.95, 1.06],
    backdropBrightness: 0.9,
    gravityScale: 1,
    musicId: 'market',
  },
  {
    id: 'pub',
    name: "King Alfred's Head",
    location: 'Pub garden, Wantage',
    blurb: 'Fairy lights, picnic benches and a pink blossom tree. Please return your glasses before fighting.',
    image: 'KingAlfredsHead',
    groundY: 0.8,
    // From the garden tables, chairs and brick planter (corrected for perspective).
    widthM: 11,
    fighterTint: [1.04, 0.96, 0.98],
    backdropBrightness: 0.9,
    gravityScale: 1,
    musicId: 'pub',
  },
  {
    id: 'mill',
    name: 'The Old Mill',
    location: 'Mill Street, Wantage',
    blurb: 'Red brick, slate roofs and a candy-floss sunset over the Letcombe Brook.',
    image: 'OldMill',
    groundY: 0.88,
    // From the parked car (~1.45 m tall, ~4.7 m long) and the eye line at its roof.
    widthM: 10,
    fighterTint: [1.04, 0.97, 0.96],
    backdropBrightness: 0.9,
    gravityScale: 1,
    musicId: 'mill',
  },
  {
    id: 'riverside',
    name: 'Wantage Riverside',
    location: 'River walk, Wantage',
    blurb: 'Glowing riverside path, wildlife signs and a curious delivery robot watching from the bridge.',
    image: 'CyberPunkRiver',
    groundY: 0.86,
    // From the width of the near footpath (~3 m) and the path-side lights.
    widthM: 12,
    fighterTint: [0.96, 0.96, 1.06],
    backdropBrightness: 0.88,
    gravityScale: 1,
    musicId: 'riverside',
  },
  {
    id: 'whitehorse',
    name: 'Uffington White Horse',
    location: 'White Horse Hill, near Wantage',
    blurb: 'A 3,000-year-old chalk horse, a purple sunset and miles of rolling downs. Try not to fall off the hill.',
    image: 'UffingdonWhiteHorse',
    groundY: 0.86,
    // From the light bollard and foxgloves beside the path at the floor line.
    widthM: 13,
    fighterTint: [1.04, 0.97, 0.98],
    backdropBrightness: 0.9,
    gravityScale: 1,
    musicId: 'whitehorse',
  },
  {
    id: 'moon',
    name: 'The Moon',
    location: 'Lunar Outpost L-01',
    blurb: 'One small step for robots, one giant punch for robotkind. Low gravity - jump for ages!',
    image: 'Moon',
    groundY: 0.84,
    // No everyday objects to measure – a wide lunar plain.
    widthM: 16.5,
    fighterTint: [0.96, 0.97, 1.08],
    backdropBrightness: 0.92,
    // Very low gravity: huge, slow, floaty jumps (see Fighter.jump for the height cap).
    gravityScale: 0.28,
    musicId: 'moon',
    badge: 'LOW GRAVITY!',
  },
];

export function getStage(id: string): StageDefinition {
  const s = STAGES.find((st) => st.id === id);
  if (!s) throw new Error(`Unknown stage ${id}`);
  return s;
}
