export interface Announcer {
  say(text: string, opts?: { excited?: boolean }): void;
}

/** Cheerful, slightly squeaky announcer using the browser's speech synthesis. */
export class SpeechAnnouncer implements Announcer {
  private voice: SpeechSynthesisVoice | null = null;
  enabled = true;

  constructor(private isMuted: () => boolean) {
    if (!('speechSynthesis' in window)) return;
    const choose = () => {
      const voices = window.speechSynthesis.getVoices();
      this.voice =
        voices.find((v) => /en-GB/i.test(v.lang) && /female|libby|sonia|hazel|susan/i.test(v.name)) ??
        voices.find((v) => /en-GB/i.test(v.lang)) ??
        voices.find((v) => /^en/i.test(v.lang)) ??
        null;
    };
    choose();
    window.speechSynthesis.addEventListener?.('voiceschanged', choose);
  }

  say(text: string, opts: { excited?: boolean } = {}): void {
    if (!this.enabled || this.isMuted() || !('speechSynthesis' in window)) return;
    const u = new SpeechSynthesisUtterance(text);
    if (this.voice) u.voice = this.voice;
    u.pitch = opts.excited ? 1.7 : 1.4;
    u.rate = opts.excited ? 1.15 : 1.05;
    u.volume = 0.9;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  }
}
