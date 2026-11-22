import { AudioEngine } from './AudioEngine';
import { SynthMusicPlayer, type MusicService } from './MusicPlayer';
import { SynthRobotVoice, type RobotVoicePlayer } from './RobotVoice';
import { SynthSoundEffects, type SoundEffectPlayer } from './SoundEffects';

/** Facade bundling the audio subsystems (sound effects, robot voices + music) the UI and game depend on. */
export class AudioService {
  readonly engine = new AudioEngine();
  readonly sfx: SoundEffectPlayer = new SynthSoundEffects(this.engine);
  /** Each robot's own happy beep-boop voice. */
  readonly voice: RobotVoicePlayer = new SynthRobotVoice(this.engine);
  private musicPlayer = new SynthMusicPlayer(this.engine);
  readonly music: MusicService = this.musicPlayer;

  /** Must be called from a user gesture (click / key / button). */
  unlock(): void {
    const wasReady = this.engine.ready;
    this.engine.unlock();
    if (!wasReady) window.setTimeout(() => this.musicPlayer.resume(), 60);
  }
}
