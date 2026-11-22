import type { AudioService } from '../audio/AudioService';
import type { FightSimulation } from '../game/FightSimulation';

/** Connects simulation events to sound effects. */
export function bindFightAudio(sim: FightSimulation, audio: AudioService): () => void {
  const off = sim.events.on('sfx', ({ name }) => audio.sfx.play(name));
  return () => off();
}
