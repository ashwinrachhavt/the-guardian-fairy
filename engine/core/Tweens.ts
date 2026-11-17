/** Timed transitions on game time (they pause when the world is frozen). */
export type Ease = (t: number) => number;
export const easeInOut: Ease = (t) => t * t * (3 - 2 * t);
export const linear: Ease = (t) => t;

type Tween = { elapsed: number; seconds: number; ease: Ease; step(k: number): void; done(): void };

export class Tweens {
  private active: Tween[] = [];

  /** runs step(0..1) every frame for `seconds`; resolves after the last step */
  run(seconds: number, step: (k: number) => void, ease: Ease = easeInOut): Promise<void> {
    return new Promise((done) => {
      if (seconds <= 0) {
        step(1);
        done();
        return;
      }
      this.active.push({ elapsed: 0, seconds, ease, step, done });
    });
  }

  wait(seconds: number): Promise<void> {
    return this.run(seconds, () => {});
  }

  update(dt: number) {
    if (!this.active.length) return;
    const running = this.active;
    this.active = [];
    for (const t of running) {
      t.elapsed += dt;
      const k = Math.min(1, t.elapsed / t.seconds);
      t.step(t.ease(k));
      if (k >= 1) t.done();
      else this.active.push(t);
    }
  }
}
