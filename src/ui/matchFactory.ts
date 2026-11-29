import { PLAYER_COLORS, type MatchSetup, type SeatSetup } from '../core/types';
import { BOSS_ROBOT_ID, DUCK_ROBOT_ID, MECH_BOSS_ID, MECH_QUAD_ID, getRobot } from '../data/robots';
import { AIController, HumanController } from '../game/controllers';
import type { Participant, SimulationOptions } from '../game/FightSimulation';
import { AmecaBossRules } from '../game/rules/AmecaBossRules';
import { HordeRules } from '../game/rules/HordeRules';
import { MechBossRules } from '../game/rules/MechBossRules';
import { RoundsRules } from '../game/rules/RoundsRules';
import type { InputHub } from '../input/InputHub';
import type { StageDefinition } from '../data/stages';
import { GAME } from '../game/config';

/** The robot with the optional Roast Mode. */
export const AMECA_ID = 'ameca';

/** Microduck waves before the giant boss in DUCK WAVES mode. */
export const DUCK_WAVES = 3;

/** Everyone in the match. 1v1 modes are described as two seats as well. */
export function seatsOf(setup: MatchSetup): SeatSetup[] {
  if (setup.seats?.length) return setup.seats;
  const single = setup.mode === 'cpu';
  return setup.robots.map((robotId, i) => ({
    robotId,
    team: i,
    human: i === 0 || !single,
    deviceIds: [],
    color: i,
    label: single ? (i === 0 ? 'YOU' : 'CPU') : `P${i + 1}`,
  }));
}

/** Every robot whose art the match may need (incl. ducks and the boss that join later). */
export function robotsNeeded(setup: MatchSetup): string[] {
  const ids = seatsOf(setup).map((s) => s.robotId);
  if (setup.mode === 'waves') ids.push(DUCK_ROBOT_ID, BOSS_ROBOT_ID);
  if (setup.mode === 'boss') ids.push(BOSS_ROBOT_ID);
  if (setup.mode === 'ameca') ids.push(AMECA_ID);
  if (setup.mode === 'mech') ids.push(MECH_BOSS_ID, MECH_QUAD_ID);
  return [...new Set(ids)];
}

/** Builds the simulation options (fighters, controllers and rules) for a match setup. */
/** The stage picture's size in the world (metres) – it decides how long the arena is. */
export interface StageBounds {
  width: number;
  height: number;
  ceiling: number;
}

export function buildMatch(setup: MatchSetup, input: InputHub, stage: StageDefinition, bounds?: StageBounds): SimulationOptions {
  const single = setup.mode === 'cpu';
  const classic = !setup.seats?.length;
  const participants: Participant[] = seatsOf(setup).map((seat, i) => ({
    robot: getRobot(seat.robotId),
    controller: !seat.human
      ? new AIController(setup.difficulty)
      : classic
        ? new HumanController(() => input.player(i, single))
        : seat.anyDevice
          ? new HumanController(() => input.any())
          : new HumanController(() => input.devicesFrame(seat.deviceIds)),
    options: {
      team: seat.team,
      colors: PLAYER_COLORS[seat.color % PLAYER_COLORS.length],
      label: seat.label,
      roastMode: !!setup.amecaRoast && seat.robotId === AMECA_ID,
    },
  }));
  return {
    participants,
    gravityScale: stage.gravityScale,
    ceiling: bounds?.ceiling,
    // The arena is as long as the (true-scale) stage picture...
    arenaHalfWidth: bounds ? Math.min(GAME.maxArenaHalfWidth, bounds.width / 2 - 0.55) : undefined,
    // ...but fighters can't spread wider than one screen (the camera zooms out at most
    // GAME.maxCameraView, and never past the picture's height; 16:9), so long stages scroll.
    maxSpread: bounds ? Math.min(bounds.width, (Math.min(GAME.maxCameraView, bounds.height) * 16) / 9) - 1.3 : undefined,
    rules: setup.mode === 'ameca'
      ? (host) => new AmecaBossRules(host, setup.difficulty)
      : setup.mode === 'mech'
        ? (host) => new MechBossRules(host, setup.difficulty)
      : setup.mode === 'waves' || setup.mode === 'boss'
        ? (host) => new HordeRules(host, { waves: setup.mode === 'waves' ? DUCK_WAVES : 0, difficulty: setup.difficulty })
        : (host) => new RoundsRules(host),
  };
}
