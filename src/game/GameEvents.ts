import type { PlayerSlot } from '../core/types';
import type { ImpactKind } from '../data/comicWords';
import type { SfxName } from '../audio/SoundEffects';

export type AnnounceStyle = 'round' | 'fight' | 'ko' | 'time' | 'perfect' | 'draw' | 'combo';

/** Everything the simulation reports to presentation layers (render, UI, audio). */
export interface GameEvents {
  hit: { attacker: PlayerSlot; defender: PlayerSlot; x: number; y: number; damage: number; impact: ImpactKind; blocked: boolean; heavy: boolean };
  combo: { attacker: PlayerSlot; count: number; x: number; y: number };
  kombo: { attacker: PlayerSlot; name: string; x: number; y: number };
  sfx: { name: SfxName };
  jump: { slot: PlayerSlot; x: number; y: number; double: boolean };
  land: { slot: PlayerSlot; x: number; y: number; hard: boolean };
  dust: { x: number; y: number; dir: number };
  superStart: { slot: PlayerSlot; name: string };
  superFire: { slot: PlayerSlot };
  shockwave: { x: number; y: number };
  clash: { x: number; y: number };
  ko: { loser: PlayerSlot };
  announce: { text: string; style: AnnounceStyle };
  roundStart: { round: number };
  roundOver: { winner: PlayerSlot | null };
  matchOver: { winner: PlayerSlot };
  shake: { amount: number };
}
