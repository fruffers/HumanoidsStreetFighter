export interface StageDefinition {
  id: string;
  name: string;
  location: string;
  blurb: string;
  /** Multiplier on gravity – the Moon is floaty! */
  gravityScale: number;
  musicId: string;
  badge?: string;
}

export const STAGES: StageDefinition[] = [
  {
    id: 'market',
    name: 'Wantage Marketplace',
    location: 'Wantage, Oxfordshire',
    blurb: 'Market day under the watchful eye of King Alfred. Mind the flower stall!',
    gravityScale: 1,
    musicId: 'market',
  },
  {
    id: 'mill',
    name: 'The Old Mill',
    location: 'Mill Street, Wantage',
    blurb: 'Red brick, slate roofs and a golden sunset over the Letcombe Brook. Road says SLOW. Fighters disagree.',
    gravityScale: 1,
    musicId: 'mill',
  },
  {
    id: 'riverside',
    name: 'Wantage Riverside',
    location: 'Letcombe Brook footpath',
    blurb: 'Iron railings, a little footbridge and some extremely unimpressed ducks.',
    gravityScale: 1,
    musicId: 'riverside',
  },
  {
    id: 'moon',
    name: 'The Moon',
    location: 'Wantage Lunar Outpost',
    blurb: 'One small step for robots, one giant punch for robotkind. Low gravity - jump for ages!',
    gravityScale: 0.42,
    musicId: 'moon',
    badge: 'LOW GRAVITY!',
  },
];

export function getStage(id: string): StageDefinition {
  const s = STAGES.find((st) => st.id === id);
  if (!s) throw new Error(`Unknown stage ${id}`);
  return s;
}
