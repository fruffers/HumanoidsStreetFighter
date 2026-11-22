import type { AudioService } from '../audio/AudioService';
import type { FightSimulation } from '../game/FightSimulation';

/** Connects simulation events to sound effects and the announcer voice. */
export function bindFightAudio(sim: FightSimulation, audio: AudioService): () => void {
  const offs = [
    sim.events.on('sfx', ({ name }) => audio.sfx.play(name)),
    sim.events.on('announce', ({ voice }) => {
      if (voice) audio.announcer.say(voice, { excited: true });
    }),
    sim.events.on('superStart', ({ name }) => audio.announcer.say(name, { excited: true })),
  ];
  return () => offs.forEach((o) => o());
}
