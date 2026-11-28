import type { PlayerSlot } from '../core/types';
import type { ImpactKind } from '../data/comicWords';
import type { SfxName } from '../audio/SoundEffects';

export type AnnounceStyle = 'round' | 'fight' | 'ko' | 'time' | 'perfect' | 'draw' | 'combo' | 'wave' | 'boss';

/** Everything the simulation reports to presentation layers (render, UI, audio). */
export interface GameEvents {
  hit: { attacker: PlayerSlot; defender: PlayerSlot; x: number; y: number; damage: number; impact: ImpactKind; blocked: boolean; heavy: boolean };
  combo: { attacker: PlayerSlot; count: number; x: number; y: number };
  kombo: { attacker: PlayerSlot; name: string; x: number; y: number };
  /** An attack passed straight through a sprinting robot (the dodge at the start of a sprint). */
  dodge: { slot: PlayerSlot; x: number; y: number };
  /** A perfectly timed counterattack. */
  counter: { slot: PlayerSlot; x: number; y: number };
  /** Too many roasts: this robot is EMOTIONALLY DAMAGED (stunned). */
  heartbreak: { slot: PlayerSlot; x: number; y: number };
  /** A speech bubble was punched out of the air. */
  pop: { slot: PlayerSlot; x: number; y: number };
  /** Ameca (Roast Mode) said something mean. */
  roast: { slot: PlayerSlot; text: string; size: 'quip' | 'burn' | 'ultimate' };
  /** A guard shield was worn down and smashed. */
  guardBreak: { slot: PlayerSlot; x: number; y: number };
  sfx: { name: SfxName };
  jump: { slot: PlayerSlot; x: number; y: number; double: boolean };
  land: { slot: PlayerSlot; x: number; y: number; hard: boolean };
  dust: { x: number; y: number; dir: number };
  superStart: { slot: PlayerSlot; name: string };
  superFire: { slot: PlayerSlot };
  shockwave: { x: number; y: number };
  clash: { x: number; y: number };
  /** A fighter was knocked out. */
  ko: { loser: PlayerSlot };
  /** A fighter joined mid-match (wave spawns, the boss). */
  fighterAdded: { slot: PlayerSlot };
  /** A defeated fighter left the stage for good. */
  fighterRemoved: { slot: PlayerSlot };
  /** Music cue from the rules (e.g. the boss arrives). */
  music: { song: string };
  announce: { text: string; style: AnnounceStyle };
  roundStart: { round: number };
  /** Winning team of the round (null = draw). */
  roundOver: { winner: number | null };
  /** Winning team of the match. */
  matchOver: { winner: number };
  shake: { amount: number };
}
