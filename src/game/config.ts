/** Tunable simulation constants. World units are metres and seconds. */
export const GAME = {
  gravity: 24,
  stageHalfWidth: 6.2,
  /** Furthest the camera zooms out (metres of world visible vertically). */
  maxCameraView: 8.2,
  /** Longest possible arena (half-width, metres) for very wide stage pictures. */
  maxArenaHalfWidth: 14,
  roundTime: 60,
  roundsToWin: 2,
  maxRounds: 5,
  maxMeter: 100,
  inputBuffer: 0.22,
  doubleTapWindow: 0.26,
  hitstopLight: 0.06,
  hitstopHeavy: 0.13,
  superFreeze: 0.75,
  comboDecay: 0.1,
  minComboScale: 0.5,
  /** Base damage of each super type (multiplied by the robot's power). */
  superDamage: { beam: 340, rushHit: 115, rushFinisher: 180, quake: 320 },
} as const;
