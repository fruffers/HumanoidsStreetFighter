import type { AudioService } from '../audio/AudioService';
import type { FightSimulation } from '../game/FightSimulation';

/** Connects simulation events to sound effects and music cues. */
export function bindFightAudio(sim: FightSimulation, audio: AudioService): () => void {
  const offs = [
    sim.events.on('sfx', ({ name }) => audio.sfx.play(name)),
    sim.events.on('music', ({ song }) => audio.music.play(song)),
  ];
  return () => offs.forEach((off) => off());
}
