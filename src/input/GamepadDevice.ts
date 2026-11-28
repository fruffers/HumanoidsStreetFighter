import { emptyButtons, type ButtonSet, type InputDevice } from './InputTypes';

/** How far a stick must be pushed to count as a direction (0..1, after calibration). */
const STICK_DEADZONE = 0.4;
/** Up/down need a firmer push, so sliding sideways doesn't jump or crouch by accident. */
const STICK_DEADZONE_VERTICAL = 0.55;
/** An axis resting further out than this is a trigger or slider, not a stick. */
const RESTS_AT_END = 0.9;
/** Hat-switch d-pads rest beyond ±1 (≈3.29) when released... */
const HAT_RELEASED = 1.05;
/** ...far further out than any stick, however badly calibrated, ever reads. */
const HAT_SIGNATURE = 2.5;
/** Frames (~1/3 s) an axis must sit in the middle of its range before that counts as its rest. */
const SETTLE_FRAMES = 20;

/**
 * Directions of a "hat switch" d-pad. Generic (non-"standard") pads in Chrome/Edge –
 * many Bluetooth, third-party and DirectInput controllers – report the whole d-pad as
 * one axis: -1 = up, then clockwise in steps of 2/7; anything beyond ±1 (≈3.29) = released.
 */
const HAT_DIRECTIONS: { up?: true; down?: true; left?: true; right?: true }[] = [
  { up: true }, { up: true, right: true }, { right: true }, { down: true, right: true },
  { down: true }, { down: true, left: true }, { left: true }, { up: true, left: true },
];

const clamp1 = (v: number) => Math.max(-1, Math.min(1, v));

/**
 * Self-calibration for one axis. Controllers – knock-offs especially – can report sticks
 * that rest off-centre, travel past ±1, or only reach part of the range. So each axis
 * learns where it really rests (the value it sits at most of the time) and how far it
 * really travels each way, and a push is measured from that. It heals itself too: a
 * stick held when the pad woke up soon gives way to the true resting value.
 */
class AxisCalibration {
  private counts = new Map<number, number>();
  /** Most frequent value overall, and among values away from the ends (|v| < RESTS_AT_END). */
  private best = { bin: 0, count: 0 };
  private bestMiddle = { bin: 0, count: 0 };
  private min = Infinity;
  private max = -Infinity;
  /** Has read a hat d-pad's released value (≈3.29) – sticks never get anywhere near. */
  isHat = false;

  observe(v: number): void {
    if (Math.abs(v) > HAT_SIGNATURE) this.isHat = true;
    const bin = Math.round(v * 20); // 0.05-wide bins
    const count = (this.counts.get(bin) ?? 0) + 1;
    this.counts.set(bin, count);
    if (count > this.best.count) this.best = { bin, count };
    if (Math.abs(v) < RESTS_AT_END && count > this.bestMiddle.count) this.bestMiddle = { bin, count };
    if (v < this.min) this.min = v;
    if (v > this.max) this.max = v;
  }

  /**
   * Where the axis rests: the value it sits at most often. A stick never rests at the very
   * end of its range, so once it has spent a moment anywhere in the middle that wins – a
   * stick held when the pad woke up is recognised as soon as it is let go.
   */
  get rest(): number {
    return (this.bestMiddle.count >= SETTLE_FRAMES ? this.bestMiddle : this.best).bin / 20;
  }

  /** A hat d-pad, or resting at an end of its range (a trigger or slider): not a stick. */
  get notAStick(): boolean {
    return this.isHat || Math.abs(this.rest) > RESTS_AT_END;
  }

  /** How far the axis is pushed from rest, -1..1, scaled to the travel seen each way. */
  deflection(v: number): number {
    if (this.notAStick) return 0;
    const rest = this.rest;
    // A floor on the travel, so a tiny wobble before the stick has ever been pushed isn't magnified.
    const travel = v >= rest ? Math.max(0.8, this.max - rest) : Math.max(0.8, rest - this.min);
    return clamp1((v - rest) / travel);
  }
}

/** What a pad is sending right now (for the controller tester on the Controls screen). */
export interface GamepadDebug {
  id: string;
  name: string;
  mapping: string;
  axes: number[];
  /** Where each axis rests (learned). */
  rests: number[];
  buttons: number[];
  /** Axes the game ignores because they rest at an end (triggers, sliders). */
  ignoredAxes: number[];
  hatAxis: number | null;
}

/**
 * A browser Gamepad API controller.
 * Buttons (the "standard" layout): X/Square = punch, A/Cross = kick, B/Circle or RT = super,
 * Y/Triangle = jump, LB/LT = block, RB = sprint, Start = pause, Home / Guide / PS = title screen.
 * Moving works with the sticks or the d-pad on any layout: standard d-pad buttons, a
 * generic pad's hat-switch axis, or a d-pad reported as a pair of axes. Every axis is
 * self-calibrating (see AxisCalibration).
 */
export class GamepadDevice implements InputDevice {
  readonly kind = 'gamepad' as const;
  readonly id: string;
  private calibration: AxisCalibration[] = [];

  constructor(readonly index: number, readonly label: string) {
    this.id = `gamepad-${index}`;
  }

  private pad(): Gamepad | null {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    return pads[this.index] ?? null;
  }

  isConnected(): boolean {
    return !!this.pad()?.connected;
  }

  private cal(i: number): AxisCalibration {
    return (this.calibration[i] ??= new AxisCalibration());
  }

  /** Calibrated push of an axis (0 if the pad doesn't have it). */
  private stick(axes: readonly number[], i: number): number {
    return i < axes.length ? this.cal(i).deflection(axes[i]) : 0;
  }

  /** The axis carrying a hat-switch d-pad (it rests beyond ±1), if the pad has one. */
  private hatAxis(pad: Gamepad): number | null {
    if (pad.mapping === 'standard') return null;
    for (let i = pad.axes.length - 1; i >= 0; i--) if (this.cal(i).isHat) return i;
    return null;
  }

  read(): ButtonSet {
    const out = emptyButtons();
    const pad = this.pad();
    if (!pad) return out;
    const axes = pad.axes;
    axes.forEach((v, i) => this.cal(i).observe(v));
    const b = (i: number) => !!pad.buttons[i]?.pressed;
    const standard = pad.mapping === 'standard';

    // Left stick – and on standard pads the right stick too: whichever is pushed further.
    const strongest = (a: number, c: number) => (Math.abs(c) > Math.abs(a) ? c : a);
    const ax = standard ? strongest(this.stick(axes, 0), this.stick(axes, 2)) : this.stick(axes, 0);
    const ay = standard ? strongest(this.stick(axes, 1), this.stick(axes, 3)) : this.stick(axes, 1);
    let left = ax < -STICK_DEADZONE;
    let right = ax > STICK_DEADZONE;
    let up = ay < -STICK_DEADZONE_VERTICAL;
    let down = ay > STICK_DEADZONE_VERTICAL;

    // Generic pads with a hat-switch d-pad (knock-off Switch controllers and the like) use
    // buttons 12 and 13 for Home and Capture – not the d-pad.
    const hat = standard ? null : this.hatAxis(pad);
    const dpadButtons = standard || hat === null;

    // D-pad as buttons 12-15 (the standard layout, and many others).
    if (dpadButtons) {
      left ||= b(14);
      right ||= b(15);
      up ||= b(12);
      down ||= b(13);
    }

    if (!standard) {
      // D-pad as a hat-switch axis.
      if (hat !== null && Math.abs(axes[hat]) <= HAT_RELEASED) {
        const dir = HAT_DIRECTIONS[Math.round(((axes[hat] + 1) * 7) / 2) % 8];
        left ||= !!dir.left;
        right ||= !!dir.right;
        up ||= !!dir.up;
        down ||= !!dir.down;
      }
      // D-pad as a pair of axes resting at 0 that only ever read -1, 0 or 1 (axes 6/7 on many pads).
      if (hat === null && axes.length >= 8) {
        const [dx, dy] = [axes[6], axes[7]];
        const digital = (v: number) => v === 0 || Math.abs(v) === 1;
        if (digital(dx) && digital(dy) && this.cal(6).rest === 0 && this.cal(7).rest === 0) {
          left ||= dx === -1;
          right ||= dx === 1;
          up ||= dy === -1;
          down ||= dy === 1;
        }
      }
    }

    out.left = left;
    out.right = right;
    out.up = up || b(3);
    out.down = down;
    out.punch = b(2);
    out.kick = b(0);
    out.super = b(1) || b(7);
    out.block = b(4) || b(6);
    out.sprint = b(5);
    out.confirm = b(0);
    out.back = b(1) || b(8);
    out.start = b(9);
    out.home = dpadButtons ? b(16) : b(12);
    return out;
  }

  debug(): GamepadDebug | null {
    const pad = this.pad();
    if (!pad) return null;
    const hat = this.hatAxis(pad);
    return {
      id: this.id,
      name: pad.id,
      mapping: pad.mapping || 'generic',
      axes: pad.axes.map((v) => Math.round(v * 100) / 100),
      rests: pad.axes.map((_, i) => Math.round(this.cal(i).rest * 100) / 100),
      buttons: pad.buttons.flatMap((btn, i) => (btn.pressed ? [i] : [])),
      ignoredAxes: pad.axes.flatMap((_, i) => (i !== hat && this.cal(i).notAStick ? [i] : [])),
      hatAxis: hat,
    };
  }
}
