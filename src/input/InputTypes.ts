/** `home`: the controller's Home / Guide / PS button (or the Home key) – back to the title screen. */
export const BUTTONS = ['left', 'right', 'up', 'down', 'punch', 'kick', 'super', 'sprint', 'block', 'jump', 'confirm', 'back', 'start', 'home'] as const;
export type Button = (typeof BUTTONS)[number];
export type ButtonSet = Record<Button, boolean>;

export const emptyButtons = (): ButtonSet => ({
  left: false, right: false, up: false, down: false, punch: false, kick: false,
  super: false, sprint: false, block: false, jump: false, confirm: false, back: false, start: false, home: false,
});

/** A physical input device (keyboard half, gamepad...). Only reports what is held right now. */
export interface InputDevice {
  readonly id: string;
  readonly label: string;
  readonly kind: 'keyboard' | 'gamepad';
  isConnected(): boolean;
  read(): ButtonSet;
}

/** Held + just-pressed view of a set of buttons for the current frame. */
export interface InputFrame {
  held: ButtonSet;
  pressed: ButtonSet;
}
