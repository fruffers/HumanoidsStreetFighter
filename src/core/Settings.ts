const STORAGE_KEY = 'humanoids-smash-down.settings';

interface SettingsState {
  /** Draw the player-coloured outline around each fighter. */
  outlines: boolean;
  /** Ameca fights in Roast Mode (adds sarcastic speech-bubble roasts as special moves). */
  amecaRoast: boolean;
}

const DEFAULTS: SettingsState = { outlines: true, amecaRoast: false };

/** Player preferences, remembered in this browser (falls back to defaults if storage is unavailable). */
export class Settings {
  private state: SettingsState = { ...DEFAULTS };
  private listeners = new Set<() => void>();

  constructor() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) this.state = { ...DEFAULTS, ...JSON.parse(raw) };
    } catch {
      // Private window / blocked storage: just use the defaults.
    }
  }

  get outlines(): boolean {
    return this.state.outlines;
  }

  get amecaRoast(): boolean {
    return this.state.amecaRoast;
  }

  setOutlines(on: boolean): void {
    this.update({ outlines: on });
  }

  setAmecaRoast(on: boolean): void {
    this.update({ amecaRoast: on });
  }

  private update(change: Partial<SettingsState>): void {
    this.state = { ...this.state, ...change };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Not saved – still applies for this session.
    }
    for (const l of this.listeners) l();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
