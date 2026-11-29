import { pick } from '../core/math';

export type ImpactKind = 'punch' | 'kick' | 'heavy' | 'super' | 'block' | 'ko' | 'emotional';

const WORDS: Record<ImpactKind, string[]> = {
  punch: ['THWACK!', 'BONK!', 'POW!', 'WHAM!', 'BOP!', 'BIFF!', 'ZOK!', 'DOINK!'],
  kick: ['WHUMP!', 'SMACK!', 'THUD!', 'KAPOW!', 'WHACK!', 'BOOF!', 'SPLAT!'],
  heavy: ['KA-BLAM!', 'CRUNCH!', 'BOOM!', 'KRAK!', 'WALLOP!', 'KER-SPLAT!'],
  super: ['KA-BLAMMO!!', 'MEGA ZAP!!', 'SUPER SMASH!!', 'ULTRA BONK!!', 'OH NO-BOT!!'],
  block: ['CLANK!', 'TINK!', 'BOING!', 'NOPE!', 'BLOCKED!'],
  ko: ['K.O.!'],
  // Ameca's roasts don't bruise the body...
  emotional: ['EMOTIONAL DAMAGE!', 'EMOTIONAL DAMAGE!', 'EMOTIONAL DAMAGE!!', 'SICK BURN!', 'OUCH… MY FEELINGS!'],
};

const COLORS: Record<ImpactKind, string[]> = {
  punch: ['#ffe14d', '#ff7eb6', '#7cf5ff'],
  kick: ['#ff9f43', '#b6ff6b', '#ffe14d'],
  heavy: ['#ff5d73', '#ffb020'],
  super: ['#ff4fa3', '#22d3ee', '#ffe14d'],
  block: ['#cfd8ff', '#ffffff'],
  ko: ['#ff3355'],
  emotional: ['#7dd3fc', '#c4a6ff', '#ff9fd0'],
};

export function comicWord(kind: ImpactKind): { text: string; color: string } {
  return { text: pick(WORDS[kind]), color: pick(COLORS[kind]) };
}
