import type { RobotDefinition } from '../data/robots';
import { GAME } from './config';

/** Physical/combat numbers derived from a robot's real height and its 1-5 ratings. */
export interface FighterStats {
  heightM: number;
  walkSpeed: number;
  sprintSpeed: number;
  /** Horizontal speed when jumping while moving (m/s). */
  jumpSpeed: number;
  jumpVelocity: number;
  maxHealth: number;
  damageMult: number;
  hurtWidth: number;
}

export function deriveStats(robot: RobotDefinition): FighterStats {
  const h = robot.heightCm / 100;
  const { power, speed, jump, defense } = robot.stats;
  const walkSpeed = 1.15 + 0.22 * speed;
  // Big, floaty arcade jumps (NAO-style for everyone), still graded by the jump stat.
  const jumpHeight = 1.3 + 0.2 * jump;
  return {
    heightM: h,
    walkSpeed,
    sprintSpeed: walkSpeed * 2.05,
    jumpSpeed: 2.7 + 0.35 * jump,
    jumpVelocity: Math.sqrt(2 * GAME.gravity * jumpHeight),
    maxHealth: 850 + 75 * defense,
    damageMult: 0.75 + 0.12 * power,
    hurtWidth: Math.max(0.34, 0.28 * h),
  };
}
