import { createContext, useContext, useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { AudioService } from '../audio/AudioService';
import { FrameClock } from '../core/FrameClock';
import { Settings } from '../core/Settings';
import type { PlayerSlot } from '../core/types';
import { InputHub } from '../input/InputHub';
import type { InputFrame } from '../input/InputTypes';
import { MenuNavigator, type NavAction } from '../input/MenuNavigator';

/** App-wide singletons, injected through React context (dependency inversion for screens). */
export interface Services {
  input: InputHub;
  audio: AudioService;
  clock: FrameClock;
  settings: Settings;
}

export function createServices(): Services {
  const services: Services = { input: new InputHub(), audio: new AudioService(), clock: new FrameClock(), settings: new Settings() };
  services.clock.addPreStep(() => services.input.update());
  services.clock.start();
  if (import.meta.env.DEV) (window as unknown as { __services?: Services }).__services = services;
  // Browsers need a real user gesture before audio can start.
  const unlock = () => services.audio.unlock();
  window.addEventListener('keydown', unlock);
  window.addEventListener('pointerdown', unlock);
  return services;
}

const ServicesContext = createContext<Services | null>(null);

export function ServicesProvider({ services, children }: { services: Services; children: ReactNode }) {
  return <ServicesContext.Provider value={services}>{children}</ServicesContext.Provider>;
}

export function useServices(): Services {
  const s = useContext(ServicesContext);
  if (!s) throw new Error('Services missing');
  return s;
}

/** Run a callback every frame on the shared clock. */
export function useFrame(cb: (dt: number, now: number) => void): void {
  const { clock } = useServices();
  const ref = useRef(cb);
  ref.current = cb;
  useEffect(() => clock.subscribe((dt, now) => ref.current(dt, now)), [clock]);
}

export type NavSource = 'any' | PlayerSlot;

/**
 * Menu navigation from one or more sources. In single player every device
 * drives player 1; in versus each player navigates with their own devices.
 */
export function useMenuNav(sources: NavSource[], onAction: (action: NavAction, source: NavSource) => void, singlePlayer = false): void {
  const { input } = useServices();
  const navs = useRef(new Map<NavSource, MenuNavigator>());
  const handler = useRef(onAction);
  handler.current = onAction;
  const key = sources.join(',');
  useEffect(() => {
    navs.current = new Map(sources.map((s) => [s, new MenuNavigator()]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useFrame((dt) => {
    for (const [src, nav] of navs.current) {
      const frame: InputFrame = src === 'any' ? input.any() : input.player(src, singlePlayer);
      for (const action of nav.step(frame, dt)) handler.current(action, src);
    }
  });
}

/** Whether fighters are drawn with their coloured outlines. */
export function useOutlines(): boolean {
  const { settings } = useServices();
  return useSyncExternalStore((cb) => settings.subscribe(cb), () => settings.outlines);
}

/** Whether Ameca fights in Roast Mode. */
export function useAmecaRoast(): boolean {
  const { settings } = useServices();
  return useSyncExternalStore((cb) => settings.subscribe(cb), () => settings.amecaRoast);
}

export function useMuted(): boolean {
  const { audio } = useServices();
  return useSyncExternalStore((cb) => audio.engine.subscribe(cb), () => audio.engine.isMuted());
}

export function useDevices() {
  const { input } = useServices();
  const cache = useRef<{ sig: string; list: ReturnType<InputHub['listDevices']> }>({ sig: '', list: [] });
  return useSyncExternalStore(
    (cb) => input.subscribe(cb),
    () => {
      const list = input.listDevices();
      const sig = list.map((d) => `${d.id}:${d.slot}`).join('|');
      if (sig !== cache.current.sig) cache.current = { sig, list };
      return cache.current.list;
    },
  );
}
