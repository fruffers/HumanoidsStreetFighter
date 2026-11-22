/** Tunable simulation constants. World units are metres and seconds. */
export const GAME = {
  gravity: 24,
  stageHalfWidth: 6.2,
  /** Fighters may never be further apart than this (keeps both on screen). */
  maxSeparation: 7.4,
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
