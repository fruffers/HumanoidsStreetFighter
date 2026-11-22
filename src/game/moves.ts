import type { FrameName } from '../core/types';
import type { ImpactKind } from '../data/comicWords';

export type MoveId = 'jab' | 'hook' | 'upper' | 'frontKick' | 'sideKick' | 'spinKick' | 'airPunch' | 'airKick';

export interface MoveData {
  id: MoveId;
  frame: FrameName;
  kind: 'punch' | 'kick';
  startup: number;
  active: number;
  recovery: number;
  damage: number;
  /** Reach in front of the body = reachBase + reach * robotHeight. */
  reach: number;
  reachBase: number;
  /** Vertical band of the hitbox as fractions of robot height. */
  bandLow: number;
  bandHigh: number;
  hitstun: number;
  blockstun: number;
  knockback: number;
  knockdown?: boolean;
  /** Forward speed during startup + active (m/s). */
  lunge: number;
  next?: MoveId;
  impact: ImpactKind;
  air?: boolean;
}

const M = (m: MoveData) => m;

export const MOVES: Record<MoveId, MoveData> = {
  jab: M({ id: 'jab', frame: 'punch1', kind: 'punch', startup: 0.06, active: 0.08, recovery: 0.13, damage: 40, reach: 0.42, reachBase: 0.2, bandLow: 0.3, bandHigh: 0.95, hitstun: 0.3, blockstun: 0.16, knockback: 1.3, lunge: 1.0, next: 'hook', impact: 'punch' }),
  hook: M({ id: 'hook', frame: 'punch2', kind: 'punch', startup: 0.08, active: 0.08, recovery: 0.17, damage: 52, reach: 0.4, reachBase: 0.2, bandLow: 0.3, bandHigh: 0.95, hitstun: 0.33, blockstun: 0.18, knockback: 1.7, lunge: 1.5, next: 'upper', impact: 'punch' }),
  upper: M({ id: 'upper', frame: 'punch3', kind: 'punch', startup: 0.09, active: 0.11, recovery: 0.28, damage: 78, reach: 0.36, reachBase: 0.2, bandLow: 0.25, bandHigh: 1.3, hitstun: 0.5, blockstun: 0.22, knockback: 2.4, knockdown: true, lunge: 1.0, impact: 'heavy' }),
  frontKick: M({ id: 'frontKick', frame: 'kick1', kind: 'kick', startup: 0.09, active: 0.09, recovery: 0.17, damage: 55, reach: 0.48, reachBase: 0.25, bandLow: 0.05, bandHigh: 0.8, hitstun: 0.33, blockstun: 0.18, knockback: 1.9, lunge: 0.8, next: 'sideKick', impact: 'kick' }),
  sideKick: M({ id: 'sideKick', frame: 'kick2', kind: 'kick', startup: 0.1, active: 0.1, recovery: 0.2, damage: 66, reach: 0.52, reachBase: 0.25, bandLow: 0.15, bandHigh: 0.85, hitstun: 0.36, blockstun: 0.2, knockback: 2.3, lunge: 1.2, next: 'spinKick', impact: 'kick' }),
  spinKick: M({ id: 'spinKick', frame: 'kick3', kind: 'kick', startup: 0.13, active: 0.12, recovery: 0.3, damage: 92, reach: 0.52, reachBase: 0.28, bandLow: 0.05, bandHigh: 0.9, hitstun: 0.5, blockstun: 0.24, knockback: 3, knockdown: true, lunge: 1.7, impact: 'heavy' }),
  airPunch: M({ id: 'airPunch', frame: 'punch1', kind: 'punch', startup: 0.05, active: 0.22, recovery: 0.1, damage: 46, reach: 0.42, reachBase: 0.2, bandLow: 0.1, bandHigh: 0.95, hitstun: 0.34, blockstun: 0.16, knockback: 1.6, lunge: 0, impact: 'punch', air: true }),
  airKick: M({ id: 'airKick', frame: 'kick2', kind: 'kick', startup: 0.06, active: 0.26, recovery: 0.12, damage: 56, reach: 0.5, reachBase: 0.25, bandLow: -0.1, bandHigh: 0.7, hitstun: 0.36, blockstun: 0.18, knockback: 2, lunge: 0, impact: 'kick', air: true }),
};

export const moveDuration = (m: MoveData) => m.startup + m.active + m.recovery;
