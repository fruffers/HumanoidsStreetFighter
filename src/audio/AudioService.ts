import { SpeechAnnouncer, type Announcer } from './Announcer';
import { AudioEngine } from './AudioEngine';
import { SynthMusicPlayer, type MusicService } from './MusicPlayer';
import { SynthSoundEffects, type SoundEffectPlayer } from './SoundEffects';

/** Facade bundling the audio subsystems the UI and game depend on. */
export class AudioService {
  readonly engine = new AudioEngine();
  readonly sfx: SoundEffectPlayer = new SynthSoundEffects(this.engine);
  private musicPlayer = new SynthMusicPlayer(this.engine);
  readonly music: MusicService = this.musicPlayer;
  readonly announcer: Announcer = new SpeechAnnouncer(() => this.engine.isMuted());

  /** Must be called from a user gesture (click / key / button). */
  unlock(): void {
    const wasReady = this.engine.ready;
    this.engine.unlock();
    if (!wasReady) window.setTimeout(() => this.musicPlayer.resume(), 60);
  }
}
