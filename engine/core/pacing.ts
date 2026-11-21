/**
 * How often a frame is drawn and at what size. A fast display (120 Hz) asks for twice the frames the game needs, and
 * a Retina panel for four times the pixels: both are paid for in heat. Frames are held to `TARGET_FPS`, and the
 * drawing buffer shrinks a step when the GPU still cannot keep up. Pure, so the rules are tested without a renderer.
 */
import type { Knobs } from './quality';

export const TARGET_FPS = 60;
/** while the world is paused behind a menu the picture does not change: a few frames a second keep it alive */
export const PAUSED_FPS = 10;

/** decides, on each tick of the display, whether a frame is due */
export class FramePacer {
  private last = -Infinity;

  constructor(private fps: number = TARGET_FPS) {}

  setRate(fps: number) {
    this.fps = fps;
  }

  /**
   * True when a frame should be drawn on the display tick at `nowMs`. A tick that comes a little early still counts:
   * displays jitter, and a 75 Hz display should draw every tick, not every other.
   */
  due(nowMs: number): boolean {
    const interval = 1000 / this.fps;
    const since = nowMs - this.last;
    if (since < interval - Math.min(interval * 0.25, 4.5)) return false;
    // keep to the rate over time by carrying a late tick's remainder, unless so much time passed that there is no beat to keep
    this.last = since >= interval && since < interval * 2 ? nowMs - (since - interval) : nowMs;
    return true;
  }
}

export const GOVERNOR = {
  /** frames averaged before a decision */
  window: 45,
  /** a window slower than this multiple of the target shrinks the picture */
  slow: 1.18,
  step: 0.88,
  minScale: 0.62,
  /** steady windows before trying a larger picture again; doubles each time a larger one proves too slow */
  steadyWindows: 16,
} as const;

/**
 * Holds the frame rate by shrinking the drawing buffer when frames run late, and tries growing it back after a long
 * steady stretch. The frame rate is capped, so headroom cannot be seen: it only learns that a size is too big by trying it.
 */
export class ResolutionGovernor {
  scale = 1;
  private sum = 0;
  private count = 0;
  private steady = 0;
  private patience: number = GOVERNOR.steadyWindows;
  /** the scale last grown to: if it runs slow, growing waits longer next time */
  private trial = false;

  constructor(private readonly targetMs: number = 1000 / TARGET_FPS) {}

  /** feed one frame's interval (ms); returns the new scale when it changes, else null */
  sample(frameMs: number): number | null {
    // a long gap is a stall (a tab switch, a shader compiling), not the GPU's steady pace
    if (frameMs > this.targetMs * 6) return null;
    this.sum += frameMs;
    if (++this.count < GOVERNOR.window) return null;
    const mean = this.sum / this.count;
    this.sum = 0;
    this.count = 0;
    if (mean > this.targetMs * GOVERNOR.slow) {
      if (this.trial) this.patience *= 2;
      this.trial = false;
      this.steady = 0;
      return this.set(Math.max(GOVERNOR.minScale, this.scale * GOVERNOR.step));
    }
    this.trial = false;
    if (this.scale < 1 && ++this.steady >= this.patience) {
      this.steady = 0;
      this.trial = true;
      return this.set(Math.min(1, this.scale / GOVERNOR.step));
    }
    return null;
  }

  private set(scale: number): number | null {
    if (scale === this.scale) return null;
    this.scale = scale;
    return scale;
  }
}

/** the pixel ratio to draw at: the display's, limited by the tier, then by the tier's pixel budget, then the governor */
export function drawRatio(width: number, height: number, devicePixelRatio: number, knobs: Pick<Knobs, 'maxPixelRatio' | 'renderScale' | 'pixelBudget'>, governorScale: number): number {
  const ratio = Math.min(devicePixelRatio || 1, knobs.maxPixelRatio) * knobs.renderScale;
  const pixels = width * height * ratio * ratio;
  const budget = knobs.pixelBudget * 1e6;
  return (pixels > budget ? ratio * Math.sqrt(budget / pixels) : ratio) * governorScale;
}
