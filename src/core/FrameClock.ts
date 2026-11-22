export type FrameCallback = (dt: number, now: number) => void;

/**
 * Single requestAnimationFrame loop shared by the whole app, so input is
 * sampled exactly once per frame before any screen or simulation reads it.
 */
export class FrameClock {
  private before = new Set<FrameCallback>();
  private callbacks = new Set<FrameCallback>();
  private last = 0;
  private running = false;

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    const tick = (now: number) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      for (const cb of this.before) cb(dt, now);
      for (const cb of [...this.callbacks]) cb(dt, now);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /** Runs before regular subscribers (used for input sampling). */
  addPreStep(cb: FrameCallback): () => void {
    this.before.add(cb);
    return () => this.before.delete(cb);
  }

  subscribe(cb: FrameCallback): () => void {
    this.callbacks.add(cb);
    return () => this.callbacks.delete(cb);
  }
}
