import { emptyButtons, type ButtonSet, type InputDevice } from './InputTypes';

/** How far a stick must be pushed to count as a direction (0..1). */
const STICK_DEADZONE = 0.4;
/** Up/down need a firmer push, so sliding sideways doesn't jump or crouch by accident. */
const STICK_DEADZONE_VERTICAL = 0.55;
/** An axis seen this close to centre can be a stick – even a worn one that rests a little off-centre. */
const NEAR_CENTRE = 0.45;
/** An axis first seen further out than this may not be a stick (e.g. a trigger resting at -1)... */
const NOT_A_STICK = 0.6;
/** ...until it has sat near centre this long (ms) – a trigger never does. */
const RECLASSIFY_MS = 500;

/**
 * Directions of a "hat switch" d-pad. Generic (non-"standard") pads in Chrome/Edge –
 * many Bluetooth, third-party and DirectInput controllers – report the whole d-pad as
 * one axis: -1 = up, then clockwise in steps of 2/7; anything beyond ±1 (≈3.29) = released.
 */
const HAT_DIRECTIONS: { up?: true; down?: true; left?: true; right?: true }[] = [
  { up: true }, { up: true, right: true }, { right: true }, { down: true, right: true },
  { down: true }, { down: true, left: true }, { left: true }, { up: true, left: true },
];

/** What a pad is sending right now (for the controller tester on the Controls screen). */
export interface GamepadDebug {
  id: string;
  name: string;
  mapping: string;
  axes: number[];
  buttons: number[];
  /** Axes the game ignores because they rest away from centre (not sticks). */
  ignoredAxes: number[];
  hatAxis: number | null;
}

/**
 * A browser Gamepad API controller.
 * Buttons (the "standard" layout): X/Square = punch, A/Cross = kick, B/Circle or RT = super,
 * Y/Triangle = jump, LB/LT = block, RB = sprint, Start = pause.
 * Moving works with the left stick or the d-pad on any layout: standard d-pad buttons,
 * a generic pad's hat-switch axis, or a d-pad reported as a pair of axes.
 */
export class GamepadDevice implements InputDevice {
  readonly kind = 'gamepad' as const;
  readonly id: string;
  /** Per axis (generic pads): still learning, a stick axis, or not a stick (ignored). */
  private axisKind: ('unknown' | 'stick' | 'other')[] = [];
  /** Per axis: since when it has sat near centre (ms timestamp), or null. */
  private centredSince: (number | null)[] = [];
  /** Axes seen beyond ±1: a hat-switch d-pad (it rests there when released). */
  private hatSeen = new Set<number>();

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

  /**
   * Learns which axes of a generic pad are sticks. An axis seen near centre is a stick
   * (worn sticks that rest a little off-centre included). One first seen far out – a
   * trigger or slider resting at ±1 – is ignored, unless it then sits near centre for a
   * while (it was a stick being held when the pad woke up). Hat-switch d-pads are
   * handled separately and never count as sticks.
   */
  private classifyAxes(axes: readonly number[]) {
    axes.forEach((v, i) => {
      if (this.hatSeen.has(i)) return;
      const near = Math.abs(v) < NEAR_CENTRE;
      const now = performance.now();
      this.centredSince[i] = near ? (this.centredSince[i] ?? now) : null;
      const kind = this.axisKind[i] ?? 'unknown';
      if (kind === 'unknown') this.axisKind[i] = near ? 'stick' : Math.abs(v) > NOT_A_STICK ? 'other' : 'unknown';
      else if (kind === 'other' && now - (this.centredSince[i] ?? now) >= RECLASSIFY_MS) this.axisKind[i] = 'stick';
    });
  }

  /** An axis value if it is a stick, else 0. Standard-layout pads: axes 0-3 are always the two sticks. */
  private stick(axes: readonly number[], i: number, standard: boolean): number {
    if (standard) return i < 4 ? (axes[i] ?? 0) : 0;
    return this.axisKind[i] === 'stick' ? (axes[i] ?? 0) : 0;
  }

  /** The axis carrying a hat-switch d-pad (it rests beyond ±1), if the pad has one. */
  private hatAxis(pad: Gamepad): number | null {
    if (pad.mapping === 'standard') return null;
    for (let i = pad.axes.length - 1; i >= 0; i--) if (Math.abs(pad.axes[i]) > 1.05 || this.hatSeen.has(i)) return i;
    return null;
  }

  read(): ButtonSet {
    const out = emptyButtons();
    const pad = this.pad();
    if (!pad) return out;
    const axes = pad.axes;
    const b = (i: number) => !!pad.buttons[i]?.pressed;
    const standard = pad.mapping === 'standard';
    if (!standard) {
      for (let i = 0; i < axes.length; i++) if (Math.abs(axes[i]) > 1.05) this.hatSeen.add(i);
      this.classifyAxes(axes);
    }

    // Left stick – and on standard pads the right stick too: whichever is pushed further.
    const strongest = (a: number, c: number) => (Math.abs(c) > Math.abs(a) ? c : a);
    const ax = standard ? strongest(this.stick(axes, 0, true), this.stick(axes, 2, true)) : this.stick(axes, 0, false);
    const ay = standard ? strongest(this.stick(axes, 1, true), this.stick(axes, 3, true)) : this.stick(axes, 1, false);
    let left = ax < -STICK_DEADZONE;
    let right = ax > STICK_DEADZONE;
    let up = ay < -STICK_DEADZONE_VERTICAL;
    let down = ay > STICK_DEADZONE_VERTICAL;

    // D-pad as buttons 12-15 (the standard layout, and many others).
    left ||= b(14);
    right ||= b(15);
    up ||= b(12);
    down ||= b(13);

    if (!standard) {
      // D-pad as a hat-switch axis.
      const hat = this.hatAxis(pad);
      if (hat !== null && Math.abs(axes[hat]) <= 1.05) {
        const dir = HAT_DIRECTIONS[Math.round(((axes[hat] + 1) * 7) / 2) % 8];
        left ||= !!dir.left;
        right ||= !!dir.right;
        up ||= !!dir.up;
        down ||= !!dir.down;
      }
      // D-pad as a pair of axes that only ever read -1, 0 or 1 (axes 6/7 on many pads).
      if (hat === null && axes.length >= 8) {
        const dx = this.stick(axes, 6, false);
        const dy = this.stick(axes, 7, false);
        const digital = (v: number) => v === 0 || Math.abs(v) === 1;
        if (digital(dx) && digital(dy)) {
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
    return out;
  }

  debug(): GamepadDebug | null {
    const pad = this.pad();
    if (!pad) return null;
    return {
      id: this.id,
      name: pad.id,
      mapping: pad.mapping || 'generic',
      axes: pad.axes.map((v) => Math.round(v * 100) / 100),
      buttons: pad.buttons.flatMap((btn, i) => (btn.pressed ? [i] : [])),
      ignoredAxes: this.axisKind.flatMap((k, i) => (k === 'other' ? [i] : [])),
      hatAxis: this.hatAxis(pad),
    };
  }
}
