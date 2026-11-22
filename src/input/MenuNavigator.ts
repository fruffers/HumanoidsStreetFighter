import type { InputFrame } from './InputTypes';

export type NavAction = 'up' | 'down' | 'left' | 'right' | 'confirm' | 'back' | 'start';

const DIRS = ['up', 'down', 'left', 'right'] as const;
const REPEAT_DELAY = 0.34;
const REPEAT_RATE = 0.1;

/** Turns held/pressed input into menu actions with key-repeat on directions. */
export class MenuNavigator {
  private holdTime: Record<(typeof DIRS)[number], number> = { up: 0, down: 0, left: 0, right: 0 };

  step(frame: InputFrame, dt: number): NavAction[] {
    const out: NavAction[] = [];
    for (const d of DIRS) {
      if (frame.pressed[d]) {
        out.push(d);
        this.holdTime[d] = 0;
      } else if (frame.held[d]) {
        const before = this.holdTime[d];
        this.holdTime[d] += dt;
        if (this.holdTime[d] > REPEAT_DELAY) {
          const n0 = Math.floor((before - REPEAT_DELAY) / REPEAT_RATE);
          const n1 = Math.floor((this.holdTime[d] - REPEAT_DELAY) / REPEAT_RATE);
          if (n1 > n0) out.push(d);
        }
      } else {
        this.holdTime[d] = 0;
      }
    }
    const confirm = frame.pressed.confirm || frame.pressed.punch;
    if (confirm) out.push('confirm');
    if (frame.pressed.back) out.push('back');
    if (frame.pressed.start && !confirm && !frame.pressed.back) out.push('start');
    return out;
  }
}
