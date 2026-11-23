const STORAGE_KEY = 'humanoids-smash-down.settings';

interface SettingsState {
  /** Draw the player-coloured outline around each fighter. */
  outlines: boolean;
}

const DEFAULTS: SettingsState = { outlines: true };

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

  setOutlines(on: boolean): void {
    this.state = { ...this.state, outlines: on };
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
