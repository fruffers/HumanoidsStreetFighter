import type { AudioService } from '../audio/AudioService';
import type { FightSimulation } from '../game/FightSimulation';

/** Connects simulation events to sound effects and music cues. */
export function bindFightAudio(sim: FightSimulation, audio: AudioService): () => void {
  const offs = [
    sim.events.on('sfx', ({ name }) => audio.sfx.play(name)),
    sim.events.on('music', ({ song }) => audio.music.play(song)),
    // Ameca's roasts come with a sarcastic "uh-HUH?".
    sim.events.on('roast', ({ slot }) => audio.voice.sass(sim.fighters[slot].robot.voice)),
    // ...and the robot it broke answers with a sad little beep.
    sim.events.on('heartbreak', ({ slot }) => audio.voice.sad(sim.fighters[slot].robot.voice)),
  ];
  return () => offs.forEach((off) => off());
}
