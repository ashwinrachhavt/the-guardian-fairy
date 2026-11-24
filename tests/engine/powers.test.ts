import { describe, expect, it } from 'vitest';
import { BOLT, castReady, EMBER, firstMeeting, launchVelocity, LISTEN, listenFlicker, listenReach, lookToReach, pickAimTarget, projectileAt, projectileFor, projectileReach, traceGlow, usablePowers } from '@/engine/powers/rules';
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
    const v = launchVelocity(EMBER, look);
    const out = { x: 0, y: 0, z: 0 };
    let t = 0.01;
    while (projectileAt(EMBER, { x: 0, y: 1.35, z: 0 }, v, t, out).y > 0 && t < 5) t += 0.01;
    return Math.hypot(out.x, out.z);
  };

  it('carries about 12 m on a soft arc when the camera looks as it rests (a little down at her)', () => {
    const resting = { x: 0, y: -Math.sin(0.2), z: -Math.cos(0.2) };
    expect(range(resting)).toBeGreaterThan(9);
    expect(range(resting)).toBeLessThan(15);
    // it rises before it falls
    const v = launchVelocity(EMBER, resting);
    expect(v.y).toBeGreaterThan(0);
  });

  it('goes the way the camera looks', () => {
    const v = launchVelocity(EMBER, { x: 1, y: 0, z: 0 });
    expect(v.x).toBeGreaterThan(0);
    expect(Math.abs(v.z)).toBeLessThan(1e-9);
    expect(Math.hypot(v.x, v.y, v.z)).toBeCloseTo(EMBER.speed, 6);
  });

  it('never fires straight up or into her feet', () => {
    expect(launchVelocity(EMBER, { x: 0, y: 1, z: 0 }).y).toBeLessThanOrEqual(Math.sin(EMBER.maxElevation) * EMBER.speed + 1e-9);
    expect(launchVelocity(EMBER, { x: 0, y: -1, z: 0 }).y).toBeGreaterThanOrEqual(Math.sin(EMBER.minElevation) * EMBER.speed - 1e-9);
  });

  it('recharges for about 0.6 s between casts', () => {
    expect(castReady(EMBER, 10, -Infinity)).toBe(true);
    expect(castReady(EMBER, 10.3, 10)).toBe(false);
    expect(castReady(EMBER, 10 + EMBER.cooldownSeconds, 10)).toBe(true);
  });
});

describe('what a click casts', () => {
  it('is an ember from her hand before the forest changes her, and a bolt from her staff after', () => {
    expect(projectileFor(false)).toBe(EMBER);
    expect(projectileFor(true)).toBe(BOLT);
    expect(EMBER.from).toBe('hand');
    expect(BOLT.from).toBe('staff');
  });

  it('aims an ember on the arc that comes down on a target', () => {
    const from = { x: 0, y: 1.35, z: 0 };
    const target = { x: 6, y: 0.2, z: -5 };
    const v = launchVelocity(EMBER, lookToReach(EMBER, from, target));
    const at = { x: 0, y: 0, z: 0 };
    const t = Math.hypot(6, 5) / Math.hypot(v.x, v.z);
    projectileAt(EMBER, from, v, t, at);
    expect(at.x).toBeCloseTo(target.x, 3);
    expect(at.y).toBeCloseTo(target.y, 3);
    expect(at.z).toBeCloseTo(target.z, 3);
  });
});

describe('staff bolt', () => {
  const tip = { x: 1, y: 1.6, z: 2 };

  it('flies straight: no drop along its whole reach', () => {
    const v = launchVelocity(BOLT, { x: 0, y: 0, z: -1 });
    expect(Math.hypot(v.x, v.y, v.z)).toBeCloseTo(BOLT.speed, 6);
    const a = projectileAt(BOLT, tip, v, 0.1, { x: 0, y: 0, z: 0 });
    const b = projectileAt(BOLT, tip, v, BOLT.lifeSeconds, { x: 0, y: 0, z: 0 });
    // the same slope from the tip to both points
    expect((a.y - tip.y) / (a.z - tip.z)).toBeCloseTo((b.y - tip.y) / (b.z - tip.z), 9);
    expect(a.x).toBe(tip.x);
    expect(b.x).toBe(tip.x);
  });

  it('is fast and reaches about 45 m before it goes out', () => {
    expect(BOLT.speed).toBeGreaterThanOrEqual(60);
    expect(BOLT.speed).toBeLessThanOrEqual(80);
    expect(projectileReach(BOLT)).toBeCloseTo(45, 6);
    expect(projectileReach(BOLT)).toBeGreaterThan(projectileReach(EMBER));
  });

  it('meets level ground about 20 m ahead when the camera looks as it rests', () => {
    const v = launchVelocity(BOLT, { x: 0, y: -Math.sin(0.18), z: -Math.cos(0.18) });
    expect(v.y).toBeLessThan(0);
    const metres = (1.6 / -v.y) * Math.hypot(v.x, v.z);
    expect(metres).toBeGreaterThan(14);
    expect(metres).toBeLessThan(28);
  });

  it('goes exactly where it is aimed', () => {
    const target = { x: -9, y: 4.2, z: -21 };
    const v = launchVelocity(BOLT, lookToReach(BOLT, tip, target));
    const metres = Math.hypot(target.x - tip.x, target.y - tip.y, target.z - tip.z);
    const at = projectileAt(BOLT, tip, v, metres / BOLT.speed, { x: 0, y: 0, z: 0 });
    expect(at.x).toBeCloseTo(target.x, 6);
    expect(at.y).toBeCloseTo(target.y, 6);
    expect(at.z).toBeCloseTo(target.z, 6);
  });

  it('cannot pass through a jar that lies between two frames', () => {
    const v = launchVelocity(BOLT, lookToReach(BOLT, tip, { x: 1, y: 1.6, z: -30 }));
    // a slow frame carries it well over two metres; the jar is half a metre across and sits between the two ends
    const dt = 1 / 30;
    expect(BOLT.speed * dt).toBeGreaterThan(2);
    const jar = { x: 1, y: 1.6, z: 2 - BOLT.speed * dt * 4.4 };
    const inJar = (p: { x: number; y: number; z: number }) => Math.hypot(p.x - jar.x, p.y - jar.y, p.z - jar.z) < 0.25;
    const at = { x: 0, y: 0, z: 0 };
    const frames = [0, 1, 2, 3, 4, 5].map((i) => firstMeeting(BOLT, tip, v, i * dt, (i + 1) * dt, inJar, at));
    // neither end of that frame is inside it, and the sweep still finds it
    expect(inJar(projectileAt(BOLT, tip, v, 4 * dt, { x: 0, y: 0, z: 0 }))).toBe(false);
    expect(inJar(projectileAt(BOLT, tip, v, 5 * dt, { x: 0, y: 0, z: 0 }))).toBe(false);
    expect(frames.slice(0, 4)).toEqual([-1, -1, -1, -1]);
    expect(frames[4]).toBeGreaterThan(4 * dt);
    expect(frames[4]).toBeLessThan(5 * dt);
    expect(Math.abs(firstMeeting(BOLT, tip, v, 4 * dt, 5 * dt, inJar, at) * BOLT.speed - (2 - jar.z))).toBeLessThan(0.25 + BOLT.step);
    expect(inJar(at)).toBe(true);
  });

  it('leaves the sweep where the frame ends when nothing is in the way', () => {
    const v = launchVelocity(BOLT, { x: 0, y: 0, z: -1 });
    const at = { x: 0, y: 0, z: 0 };
    expect(firstMeeting(BOLT, tip, v, 0, 0.1, () => false, at)).toBe(-1);
    expect(at).toEqual(projectileAt(BOLT, tip, v, 0.1, { x: 0, y: 0, z: 0 }));
  });

  it('recharges in about a quarter of a second, far sooner than an ember', () => {
    expect(castReady(BOLT, 10, -Infinity)).toBe(true);
    expect(castReady(BOLT, 10.1, 10)).toBe(false);
    expect(castReady(BOLT, 10 + BOLT.cooldownSeconds, 10)).toBe(true);
    expect(BOLT.cooldownSeconds).toBeCloseTo(0.25, 2);
    expect(castReady(EMBER, 10 + BOLT.cooldownSeconds, 10)).toBe(false);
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
  const pick = (targets: { x: number; y: number; z: number }[], spec = EMBER) => pickAimTarget(eye, ahead, sage, targets, spec.assistRadians, spec.assistRange);
  const at = (degrees: number, metres: number, y = 2) => ({ x: Math.sin((degrees * Math.PI) / 180) * metres, y, z: Math.cos((degrees * Math.PI) / 180) * metres });

  it('flies straight when nothing is near the ray', () => {
    expect(pick([])).toBe(-1);
    expect(pick([at(30, 10), at(-25, 8)])).toBe(-1);
  });

  it('snaps to a target within about 15° of the camera ray', () => {
    expect(pick([at(12, 10)])).toBe(0);
    expect(pick([at(-14, 10)])).toBe(0);
    expect(pick([at(17, 10)])).toBe(-1);
  });

  it('counts the angle above and below the ray as well as across it', () => {
    expect(pick([{ x: 0, y: 2 - Math.tan((10 * Math.PI) / 180) * 10, z: 10 }])).toBe(0);
    expect(pick([{ x: 0, y: 2 - Math.tan((20 * Math.PI) / 180) * 10, z: 10 }])).toBe(-1);
  });

  it('prefers the target nearest the ray, then the nearer one', () => {
    expect(pick([at(10, 8), at(3, 14), at(-8, 6)])).toBe(1);
    expect(pick([at(5, 14), at(5, 7)])).toBe(1);
  });

  it('never reaches behind the camera or beyond a long lob', () => {
    expect(pick([at(180, 6)])).toBe(-1);
    expect(pick([at(0, EMBER.assistRange + 6)])).toBe(-1);
    expect(pick([at(0, EMBER.assistRange)])).toBe(0);
  });

  it('reaches further for a bolt, within a narrower angle', () => {
    expect(BOLT.assistRange).toBeGreaterThan(EMBER.assistRange);
    expect(BOLT.assistRange).toBeLessThanOrEqual(projectileReach(BOLT));
    const far = at(4, EMBER.assistRange + 12);
    expect(pick([far])).toBe(-1);
    expect(pick([far], BOLT)).toBe(0);
    expect(pick([at(0, BOLT.assistRange + 6)], BOLT)).toBe(-1);
    expect(pick([at(11, 20)], BOLT)).toBe(0);
    expect(pick([at(14, 20)], BOLT)).toBe(-1);
    // nearest the ray still wins at range
    expect(pick([at(9, 12), at(2, 36)], BOLT)).toBe(1);
  });
});
