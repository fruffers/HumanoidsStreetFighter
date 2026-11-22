import { emptyButtons, type ButtonSet, type InputDevice } from './InputTypes';

const AXIS_DEADZONE = 0.45;

/**
 * A browser Gamepad API controller using the "standard" mapping:
 *  X/Square = punch, A/Cross = kick, B/Circle or RT = super, Y/Triangle = jump,
 *  LB/LT = block, RB = sprint, Start = pause.
 */
export class GamepadDevice implements InputDevice {
  readonly kind = 'gamepad' as const;
  readonly id: string;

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

  read(): ButtonSet {
    const out = emptyButtons();
    const pad = this.pad();
    if (!pad) return out;
    const b = (i: number) => !!pad.buttons[i]?.pressed;
    const ax = pad.axes[0] ?? 0;
    const ay = pad.axes[1] ?? 0;
    out.left = b(14) || ax < -AXIS_DEADZONE;
    out.right = b(15) || ax > AXIS_DEADZONE;
    out.up = b(12) || ay < -AXIS_DEADZONE * 1.3 || b(3);
    out.down = b(13) || ay > AXIS_DEADZONE * 1.3;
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
}
