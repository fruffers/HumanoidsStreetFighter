import type { PlayerSlot } from '../core/types';
import { GamepadDevice, type GamepadDebug } from './GamepadDevice';
import { BUTTONS, emptyButtons, type ButtonSet, type InputDevice, type InputFrame } from './InputTypes';
import { KEYBOARD_LEFT, KEYBOARD_RIGHT, KeyboardDevice, KeyState } from './KeyboardDevice';

export interface DeviceInfo {
  id: string;
  label: string;
  kind: 'keyboard' | 'gamepad';
  slot: PlayerSlot;
}

const merge = (into: ButtonSet, from: ButtonSet) => {
  for (const b of BUTTONS) into[b] = into[b] || from[b];
};

/**
 * Owns every input device, samples them once per frame and decides which
 * devices drive which player. Consumers only see aggregated InputFrames.
 */
export class InputHub {
  private devices: InputDevice[] = [];
  private current = new Map<string, ButtonSet>();
  private previous = new Map<string, ButtonSet>();
  private assignment = new Map<string, PlayerSlot>();
  private listeners = new Set<() => void>();

  constructor() {
    this.addDevice(new KeyboardDevice('kb-left', 'Keyboard (WASD)', KEYBOARD_LEFT), 0);
    this.addDevice(new KeyboardDevice('kb-right', 'Keyboard (Arrows)', KEYBOARD_RIGHT), 1);
    window.addEventListener('gamepadconnected', () => this.scanGamepads());
    window.addEventListener('gamepaddisconnected', () => this.scanGamepads());
  }

  private addDevice(device: InputDevice, slot: PlayerSlot) {
    this.devices.push(device);
    this.assignment.set(device.id, slot);
  }

  private scanGamepads() {
    const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()) : [];
    let changed = false;
    // Remove disconnected pads.
    this.devices = this.devices.filter((d) => {
      if (d.kind !== 'gamepad') return true;
      const keep = d.isConnected();
      if (!keep) {
        changed = true;
        this.assignment.delete(d.id);
      }
      return keep;
    });
    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      const id = `gamepad-${pad.index}`;
      if (this.devices.some((d) => d.id === id)) continue;
      const pads0 = this.devices.filter((d) => d.kind === 'gamepad' && this.assignment.get(d.id) === 0).length;
      const pads1 = this.devices.filter((d) => d.kind === 'gamepad' && this.assignment.get(d.id) === 1).length;
      const label = `Gamepad ${pad.index + 1}: ${pad.id.replace(/\(.*?\)/g, '').trim().slice(0, 28) || 'Controller'}`;
      this.addDevice(new GamepadDevice(pad.index, label), pads0 <= pads1 ? 0 : 1);
      changed = true;
    }
    if (changed) this.notify();
  }

  /** Sample all devices. Call exactly once per animation frame. */
  update(): void {
    this.scanGamepads();
    for (const d of this.devices) {
      this.previous.set(d.id, this.current.get(d.id) ?? emptyButtons());
      this.current.set(d.id, d.read());
    }
    KeyState.get().endFrame();
  }

  private frameFor(ids: string[]): InputFrame {
    const held = emptyButtons();
    const prev = emptyButtons();
    for (const id of ids) {
      const c = this.current.get(id);
      const p = this.previous.get(id);
      if (c) merge(held, c);
      if (p) merge(prev, p);
    }
    const pressed = emptyButtons();
    for (const b of BUTTONS) pressed[b] = held[b] && !prev[b];
    return { held, pressed };
  }

  /** Per-device frames are merged so two devices on one slot never "re-press" each other. */
  private frameForSeparate(ids: string[]): InputFrame {
    const held = emptyButtons();
    const pressed = emptyButtons();
    for (const id of ids) {
      const f = this.frameFor([id]);
      merge(held, f.held);
      merge(pressed, f.pressed);
    }
    return { held, pressed };
  }

  /** Input for a player. In single-player every device controls player 1. */
  player(slot: PlayerSlot, singlePlayer = false): InputFrame {
    if (singlePlayer) return slot === 0 ? this.any() : { held: emptyButtons(), pressed: emptyButtons() };
    return this.frameForSeparate(this.devices.filter((d) => this.assignment.get(d.id) === slot).map((d) => d.id));
  }

  /** Input from a specific set of devices (a lobby seat's controllers). */
  devicesFrame(ids: readonly string[]): InputFrame {
    return this.frameForSeparate([...ids]);
  }

  any(): InputFrame {
    return this.frameForSeparate(this.devices.map((d) => d.id));
  }

  device(id: string): InputFrame {
    return this.frameFor([id]);
  }

  /** Live readings of every gamepad (raw values plus what the game makes of them) for the controller tester. */
  gamepadReadings(): { raw: GamepadDebug; reads: ButtonSet }[] {
    return this.devices.flatMap((d) => {
      const raw = d instanceof GamepadDevice ? d.debug() : null;
      return raw ? [{ raw, reads: this.current.get(d.id) ?? emptyButtons() }] : [];
    });
  }

  listDevices(): DeviceInfo[] {
    return this.devices.map((d) => ({ id: d.id, label: d.label, kind: d.kind, slot: this.assignment.get(d.id) ?? 0 }));
  }

  setSlot(deviceId: string, slot: PlayerSlot): void {
    this.assignment.set(deviceId, slot);
    this.notify();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    for (const l of this.listeners) l();
  }
}
