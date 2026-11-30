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
   * How tall the picture is in the world, in metres – its scale, measured at the floor
   * line from things of known size in it (people, cars, benches...). This keeps the
   * robots, shown at their real heights, in true scale with their surroundings.
   * The picture's width follows from its shape, so a wider version of the same picture
   * (extra scenery on the sides, same framing top to bottom) simply makes a longer arena.
   */
  heightM: number;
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
    // Robots stand among the walking shoppers (original picture extended left and right).
    groundY: 0.858,
    // A person walking at the floor line is ~275 px tall: ~6.7 mm per pixel (941 px of the original = 6.3 m).
    heightM: 6.29,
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
    // Robots stand level with the front of the brick planter.
    groundY: 0.824,
    // From the garden tables, chairs and brick planter (6.58 mm per pixel of the original).
    heightM: 5.99,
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
    // Robots stand on the road in front of the mill.
    groundY: 0.952,
    // From the parked car (~1.45 m tall, ~4.7 m long) and the eye line at its roof.
    heightM: 5.21,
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
    // Robots stand on the riverside path, at the water's edge.
    groundY: 0.86,
    // From the width of the near footpath (~3 m) and the path-side lights.
    heightM: 6.73,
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
    // Robots stand on the hill path beside the light bollard.
    groundY: 0.86,
    // From the light bollard and foxgloves beside the path at the floor line.
    heightM: 7.35,
    fighterTint: [1.04, 0.97, 0.98],
    backdropBrightness: 0.9,
    gravityScale: 1,
    musicId: 'whitehorse',
  },
  {
    id: 'oxford',
    name: 'Oxford Robotics Institute',
    location: 'The George Building, Oxford',
    blurb: 'Red brick, autumn leaves and a sunset over the dreaming spires. Robot arms in every window – mind the bicycles.',
    image: 'OxfordRoboticsInstitute',
    // Robots stand on the paved square in front of the building.
    groundY: 0.86,
    // From the red front door (~2.2 m), the bicycles and the benches along the building
    // (~21 mm per pixel there), carried forward to the floor line.
    heightM: 7,
    fighterTint: [1.04, 0.96, 0.97],
    backdropBrightness: 0.9,
    gravityScale: 1,
    musicId: 'oxford',
  },
  {
    id: 'bostondynamics',
    name: 'Boston Dynamics HQ',
    location: 'Waltham, Massachusetts',
    blurb: 'Cherry blossom, a robot-dog agility course and a Spot on patrol. Wipe your feet – this is where Atlas lives.',
    image: 'BostonDynamicsHQ',
    // Robots stand on the wet plaza in front of the flower beds.
    groundY: 0.87,
    // From the garden light posts by the flower bed (~1 m, ~9.3 mm per pixel at the floor)
    // and the bench behind them.
    heightM: 6.8,
    fighterTint: [0.97, 0.95, 1.06],
    backdropBrightness: 0.88,
    gravityScale: 1,
    musicId: 'bostondynamics',
  },
  {
    id: 'unitree',
    name: 'Unitree HQ',
    location: 'Hangzhou, China',
    blurb: 'A glowing plaza under the blossom outside Unitree’s headquarters. Half the roster is fighting on home turf.',
    image: 'UnitreeHQ',
    // Robots stand on the open plaza.
    groundY: 0.87,
    // The plaza is painted very deep; from the low garden lanterns in the front flower bed
    // (~0.55 m). At the building's own scale the robots would be tiny and the picture blurry.
    heightM: 7,
    fighterTint: [0.97, 0.95, 1.06],
    backdropBrightness: 0.88,
    gravityScale: 1,
    musicId: 'unitree',
  },
  {
    id: 'moon',
    name: 'The Moon',
    location: 'Lunar Outpost L-01',
    blurb: 'One small step for robots, one giant punch for robotkind. Low gravity - jump for ages!',
    image: 'Moon',
    // Robots stand on the open plain in front of the outpost.
    groundY: 0.872,
    // No everyday objects to measure – a wide lunar plain (L-01 crate ~2 m).
    heightM: 8.9,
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
