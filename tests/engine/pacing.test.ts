import { describe, expect, it } from 'vitest';
import { FramePacer, GOVERNOR, ResolutionGovernor, drawRatio } from '@/engine/core/pacing';

/** frames drawn in one second of display ticks at `hz` */
function drawn(hz: number, fps = 60): number {
  const pacer = new FramePacer(fps);
  let n = 0;
  for (let i = 0; i < hz; i++) if (pacer.due(1000 + (i * 1000) / hz)) n++;
  return n;
}

describe('FramePacer', () => {
  it('draws every tick of a 60 Hz display', () => expect(drawn(60)).toBe(60));
  it('draws every other tick of a 120 Hz display', () => expect(drawn(120)).toBe(60));
  it('draws every tick of a 75 Hz display', () => expect(drawn(75)).toBe(75));
  it('draws every other tick of a 144 Hz display', () => expect(drawn(144)).toBe(72));
  it('draws a paused world a few times a second', () => expect(drawn(120, 10)).toBe(10));
  it('draws at once after a long gap', () => {
    const pacer = new FramePacer();
    expect(pacer.due(0)).toBe(true);
    expect(pacer.due(5000)).toBe(true);
    expect(pacer.due(5008)).toBe(false);
    expect(pacer.due(5016.7)).toBe(true);
  });
});

describe('ResolutionGovernor', () => {
  const feed = (g: ResolutionGovernor, ms: number, windows: number) => {
    for (let i = 0; i < GOVERNOR.window * windows; i++) g.sample(ms);
  };

  it('keeps full size while frames are on time', () => {
    const g = new ResolutionGovernor();
    feed(g, 16.7, 40);
    expect(g.scale).toBe(1);
  });

  it('shrinks while frames run late, and never below its floor', () => {
    const g = new ResolutionGovernor();
    feed(g, 25, 1);
    expect(g.scale).toBeCloseTo(GOVERNOR.step);
    feed(g, 25, 30);
    expect(g.scale).toBe(GOVERNOR.minScale);
  });

  it('ignores a stall', () => {
    const g = new ResolutionGovernor();
    for (let i = 0; i < 200; i++) g.sample(400);
    expect(g.scale).toBe(1);
  });

  it('tries a larger picture after a steady stretch, and waits longer once that proves too slow', () => {
    const g = new ResolutionGovernor();
    feed(g, 25, 1);
    feed(g, 16.7, GOVERNOR.steadyWindows);
    expect(g.scale).toBe(1);
    feed(g, 25, 1);
    expect(g.scale).toBeCloseTo(GOVERNOR.step);
    feed(g, 16.7, GOVERNOR.steadyWindows);
    expect(g.scale).toBeCloseTo(GOVERNOR.step);
    feed(g, 16.7, GOVERNOR.steadyWindows);
    expect(g.scale).toBe(1);
  });
});

describe('drawRatio', () => {
  const knobs = { maxPixelRatio: 2, renderScale: 1, pixelBudget: 3 };
  it('keeps the display ratio when the picture fits the budget', () => expect(drawRatio(1280, 720, 1, knobs, 1)).toBe(1));
  it('shrinks a Retina picture to the budget', () => {
    const ratio = drawRatio(1512, 982, 2, knobs, 1);
    expect(1512 * 982 * ratio * ratio).toBeCloseTo(3e6, -2);
  });
  it('applies the governor on top', () => expect(drawRatio(1280, 720, 1, knobs, 0.5)).toBe(0.5));
});
