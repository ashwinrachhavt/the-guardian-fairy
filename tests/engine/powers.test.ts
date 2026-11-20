import { describe, expect, it } from 'vitest';
import { LISTEN, listenFlicker, listenReach, ORB, orbAt, orbLaunch, orbReady, pickAimTarget, traceGlow, usablePowers } from '@/engine/powers/rules';
import { ambienceLevels } from '@/engine/audio/mix';
import { POWER_CUES } from '@/engine/audio/powerCues';
import type { Power } from '@/game/story/state';

const none = { listen: false, orb: false, levitate: false };

describe('power gating', () => {
  it('lets her use only what the story has given', () => {
    expect(usablePowers(none, new Set())).toEqual(none);
    expect(usablePowers({ ...none, listen: true }, new Set())).toEqual({ listen: true, orb: false, levitate: false });
  });

  it('adds what a test has granted, without taking anything away', () => {
    expect(usablePowers({ ...none, listen: true }, new Set<Power>(['orb']))).toEqual({ listen: true, orb: true, levitate: false });
    expect(usablePowers(none, new Set<Power>(['listen', 'orb', 'levitate']))).toEqual({ listen: true, orb: true, levitate: true });
  });
});

describe('Listen', () => {
  it('reaches about 6 m before the transformation and about 18 m after', () => {
    expect(listenReach(false)).toBe(LISTEN.faintReach);
    expect(listenReach(true)).toBe(LISTEN.fullReach);
    expect(LISTEN.faintReach).toBeCloseTo(6, 0);
    expect(LISTEN.fullReach).toBeCloseTo(18, 0);
  });

  it('shows a trace only while she listens and only within reach', () => {
    expect(traceGlow(3, 6, 0)).toBe(0);
    expect(traceGlow(3, 6, 1)).toBe(1);
    expect(traceGlow(10, 6, 1)).toBe(0);
    expect(traceGlow(10, 18, 1)).toBe(1);
    // softly at the edge of her reach
    const edge = traceGlow(6 - LISTEN.edge / 2, 6, 1);
    expect(edge).toBeGreaterThan(0.3);
    expect(edge).toBeLessThan(0.7);
  });

  it('wavers before the transformation and holds steady after', () => {
    const faint = Array.from({ length: 40 }, (_, i) => listenFlicker(i * 0.11, false));
    expect(Math.max(...faint) - Math.min(...faint)).toBeGreaterThan(0.2);
    expect(Math.min(...faint)).toBeGreaterThan(0.5);
    for (let t = 0; t < 4; t += 0.37) expect(listenFlicker(t, true)).toBe(1);
  });

  it('quiets the ambience while she listens', () => {
    const here = { creekDistance: 3, fallsDistance: 200, flow: 1, hollow: 0, night: false };
    const open = ambienceLevels(here);
    const hushed = ambienceLevels({ ...here, listen: 1 });
    expect(hushed.creek).toBeLessThan(open.creek * 0.5);
    expect(hushed.birds).toBeLessThan(open.birds * 0.5);
    expect(hushed.lowpassHz).toBeLessThan(open.lowpassHz);
    expect(ambienceLevels({ ...here, listen: 0 })).toEqual(open);
  });
});

describe('ember orb', () => {
  /** where the arc comes back down to the height it left from, on level ground */
  const range = (look: { x: number; y: number; z: number }) => {
    const v = orbLaunch(look);
    const out = { x: 0, y: 0, z: 0 };
    let t = 0.01;
    while (orbAt({ x: 0, y: 1.35, z: 0 }, v, t, out).y > 0 && t < 5) t += 0.01;
    return Math.hypot(out.x, out.z);
  };

  it('carries about 12 m on a soft arc when the camera looks as it rests (a little down at her)', () => {
    const resting = { x: 0, y: -Math.sin(0.2), z: -Math.cos(0.2) };
    expect(range(resting)).toBeGreaterThan(9);
    expect(range(resting)).toBeLessThan(15);
    // it rises before it falls
    const v = orbLaunch(resting);
    expect(v.y).toBeGreaterThan(0);
  });

  it('goes the way the camera looks', () => {
    const v = orbLaunch({ x: 1, y: 0, z: 0 });
    expect(v.x).toBeGreaterThan(0);
    expect(Math.abs(v.z)).toBeLessThan(1e-9);
    expect(Math.hypot(v.x, v.y, v.z)).toBeCloseTo(ORB.speed, 6);
  });

  it('never fires straight up or into her feet', () => {
    expect(orbLaunch({ x: 0, y: 1, z: 0 }).y).toBeLessThanOrEqual(Math.sin(ORB.maxElevation) * ORB.speed + 1e-9);
    expect(orbLaunch({ x: 0, y: -1, z: 0 }).y).toBeGreaterThanOrEqual(Math.sin(ORB.minElevation) * ORB.speed - 1e-9);
  });

  it('recharges for about 0.6 s between casts', () => {
    expect(orbReady(10, -Infinity)).toBe(true);
    expect(orbReady(10.3, 10)).toBe(false);
    expect(orbReady(10 + ORB.cooldownSeconds, 10)).toBe(true);
  });
});

describe('power sounds', () => {
  it('keeps every cue soft', () => {
    for (const parts of Object.values(POWER_CUES)) {
      expect(parts.length).toBeGreaterThan(0);
      for (const p of parts) expect(p.level).toBeLessThanOrEqual(0.06);
    }
  });
});

describe('orb aim assist', () => {
  const eye = { x: 0, y: 2, z: 0 };
  const ahead = { x: 0, y: 0, z: 1 };
  const sage = { x: 0, y: 0, z: 3 };
  const at = (degrees: number, metres: number, y = 2) => ({ x: Math.sin((degrees * Math.PI) / 180) * metres, y, z: Math.cos((degrees * Math.PI) / 180) * metres });

  it('flies straight when nothing is near the ray', () => {
    expect(pickAimTarget(eye, ahead, sage, [])).toBe(-1);
    expect(pickAimTarget(eye, ahead, sage, [at(30, 10), at(-25, 8)])).toBe(-1);
  });

  it('snaps to a target within about 15° of the camera ray', () => {
    expect(pickAimTarget(eye, ahead, sage, [at(12, 10)])).toBe(0);
    expect(pickAimTarget(eye, ahead, sage, [at(-14, 10)])).toBe(0);
    expect(pickAimTarget(eye, ahead, sage, [at(17, 10)])).toBe(-1);
  });

  it('counts the angle above and below the ray as well as across it', () => {
    expect(pickAimTarget(eye, ahead, sage, [{ x: 0, y: 2 - Math.tan((10 * Math.PI) / 180) * 10, z: 10 }])).toBe(0);
    expect(pickAimTarget(eye, ahead, sage, [{ x: 0, y: 2 - Math.tan((20 * Math.PI) / 180) * 10, z: 10 }])).toBe(-1);
  });

  it('prefers the target nearest the ray, then the nearer one', () => {
    expect(pickAimTarget(eye, ahead, sage, [at(10, 8), at(3, 14), at(-8, 6)])).toBe(1);
    expect(pickAimTarget(eye, ahead, sage, [at(5, 14), at(5, 7)])).toBe(1);
  });

  it('never reaches behind the camera or beyond a long lob', () => {
    expect(pickAimTarget(eye, ahead, sage, [at(180, 6)])).toBe(-1);
    expect(pickAimTarget(eye, ahead, sage, [at(0, ORB.assistRange + 6)])).toBe(-1);
    expect(pickAimTarget(eye, ahead, sage, [at(0, ORB.assistRange)])).toBe(0);
  });
});
