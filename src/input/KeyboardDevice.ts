import { emptyButtons, type Button, type ButtonSet, type InputDevice } from './InputTypes';

export type KeyLayout = Partial<Record<Button, string[]>>;

export const KEYBOARD_LEFT: KeyLayout = {
  left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'],
  punch: ['KeyF'], kick: ['KeyG'], super: ['KeyH'], sprint: ['ShiftLeft'], block: ['KeyQ'], jump: ['Space'],
  confirm: ['KeyF', 'Enter', 'Space'], back: ['Escape', 'Backspace'], start: ['Escape'], home: ['Home'],
};

export const KEYBOARD_RIGHT: KeyLayout = {
  left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'],
  punch: ['Numpad1', 'Comma'], kick: ['Numpad2', 'Period'], super: ['Numpad3', 'Slash'], sprint: ['Numpad5', 'KeyK'], block: ['Numpad0', 'KeyL'],
  confirm: ['Numpad1', 'Comma'], back: ['Numpad0', 'Delete'], start: ['NumpadEnter'],
};

/** Tracks physical key state once for the whole window; devices read from it. */
export class KeyState {
  private static instance: KeyState | null = null;
  readonly down = new Set<string>();
  /** Keys pressed since the last sample – so taps shorter than a frame still register. */
  readonly tapped = new Set<string>();

  static get(): KeyState {
    if (!KeyState.instance) KeyState.instance = new KeyState();
    return KeyState.instance;
  }

  private constructor() {
    window.addEventListener('keydown', (e) => {
      if (e.code.startsWith('Arrow') || e.code === 'Space' || e.code === 'Slash' || e.code === 'Backspace') e.preventDefault();
      this.down.add(e.code);
      this.tapped.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => this.down.clear());
  }

  /** Called once per frame after every device has been read. */
  endFrame(): void {
    this.tapped.clear();
  }
}

/** One half of the keyboard acting as an independent controller. */
export class KeyboardDevice implements InputDevice {
  readonly kind = 'keyboard' as const;
  private keys = KeyState.get();

  constructor(readonly id: string, readonly label: string, private layout: KeyLayout) {}

  isConnected(): boolean {
    return true;
  }

  read(): ButtonSet {
    const out = emptyButtons();
    for (const [button, codes] of Object.entries(this.layout) as [Button, string[]][]) {
      out[button] = codes.some((c) => this.keys.down.has(c) || this.keys.tapped.has(c));
    }
    return out;
  }
}
