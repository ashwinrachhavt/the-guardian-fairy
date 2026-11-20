import { describe, expect, it } from 'vitest';
import { NO_LEVITATION, VERTICAL, stepVertical, type Body, type Levitation, type VerticalKind } from '@/engine/player/movement';

const DT = 1 / 60;
const POWER: Levitation = { enabled: true, ceilingMeters: 4 };

type Frame = { pressed?: boolean; held?: boolean; support?: number; levitation?: Levitation };

function standing(y = 0): Body {
  return { y, vertical: { kind: 'grounded', landing: 0 } };
}

/** run `seconds` of frames with the same input; the first frame can carry a press. Returns every state seen. */
function run(body: Body, seconds: number, frame: Frame = {}): { kinds: VerticalKind[]; peak: number } {
  const kinds: VerticalKind[] = [];
  let peak = body.y;
  const frames = Math.round(seconds / DT);
  for (let i = 0; i < frames; i++) {
    stepVertical(body, {
      dt: DT,
      jumpPressed: i === 0 && (frame.pressed ?? false),
      jumpHeld: frame.held ?? false,
      support: frame.support ?? 0,
      levitation: frame.levitation ?? NO_LEVITATION,
    });
    if (kinds.at(-1) !== body.vertical.kind) kinds.push(body.vertical.kind);
    peak = Math.max(peak, body.y);
  }
  return { kinds, peak };
}

describe('vertical movement', () => {
  it('jumps, falls and lands: a hop of about 0.8 m that lasts about 0.7 s', () => {
    const body = standing();
    const { kinds, peak } = run(body, 1, { pressed: true });
    expect(kinds).toEqual(['jumping', 'falling', 'grounded']);
    expect(peak).toBeCloseTo((VERTICAL.jumpSpeed * VERTICAL.jumpSpeed) / (2 * VERTICAL.gravity), 1);
    expect(body.y).toBe(0);
  });

  it('lands on the rock under her when the jump comes down over it', () => {
    const body = standing();
    run(body, 0.37, { pressed: true });
    run(body, 1, { support: 0.6 });
    expect(body.vertical.kind).toBe('grounded');
    expect(body.y).toBe(0.6);
  });

  it('falls when she steps off an edge, and eases down a small step', () => {
    const step = standing(0.3);
    run(step, 0.5);
    expect(step.vertical.kind).toBe('grounded');
    expect(step.y).toBeCloseTo(0, 2);
    const edge = standing(1.2);
    const { kinds } = run(edge, 1);
    expect(kinds).toEqual(['falling', 'grounded']);
    expect(edge.y).toBe(0);
  });

  it('without the power, holding Space is a plain jump', () => {
    const held = standing();
    const plain = standing();
    const a = run(held, 1, { pressed: true, held: true });
    const b = run(plain, 1, { pressed: true });
    expect(a.kinds).toEqual(b.kinds);
    expect(a.peak).toBe(b.peak);
    expect(a.kinds).not.toContain('levitating');
  });

  it('a tap is still a plain jump when she has the power', () => {
    const body = standing();
    run(body, 0.1, { pressed: true, held: true, levitation: POWER });
    const { kinds } = run(body, 1, { levitation: POWER });
    expect(kinds).not.toContain('levitating');
    expect(body.vertical.kind).toBe('grounded');
  });

  it('holding Space through the top of a jump lifts her to the ceiling and holds her there', () => {
    const body = standing();
    const { kinds } = run(body, 6, { pressed: true, held: true, levitation: POWER });
    expect(kinds).toEqual(['jumping', 'falling', 'levitating']);
    expect(body.y).toBeGreaterThan(3.8);
    expect(body.y).toBeLessThanOrEqual(4);
    // hover: still there a while later
    run(body, 3, { held: true, levitation: POWER });
    expect(body.vertical.kind).toBe('levitating');
    expect(body.y).toBeGreaterThan(3.9);
  });

  it('never rises above the ceiling, however long she holds and whatever the frame rate', () => {
    for (const dt of [1 / 144, 1 / 30, 1 / 10]) {
      const body = standing();
      stepVertical(body, { dt, jumpPressed: true, jumpHeld: true, support: 0, levitation: POWER });
      for (let i = 0; i < 20 / dt; i++) {
        stepVertical(body, { dt, jumpPressed: false, jumpHeld: true, support: 0, levitation: POWER });
        expect(body.y).toBeLessThanOrEqual(POWER.ceilingMeters + 1e-9);
      }
    }
  });

  it('measures the ceiling from what is under her: over a rock it is higher, off its edge she sinks back', () => {
    const body = standing(1);
    run(body, 0.05, { pressed: true, held: true, support: 1, levitation: POWER });
    run(body, 8, { held: true, support: 1, levitation: POWER });
    expect(body.y).toBeGreaterThan(4.8);
    expect(body.y).toBeLessThanOrEqual(5);
    run(body, 6, { held: true, support: 0, levitation: POWER });
    expect(body.y).toBeLessThanOrEqual(4.01);
  });

  it('letting go glides her down slowly, and she lands softly', () => {
    const body = standing();
    run(body, 6, { pressed: true, held: true, levitation: POWER });
    const top = body.y;
    const { kinds } = run(body, 1.5, { levitation: POWER });
    expect(kinds[0]).toBe('gliding');
    // about 1 m/s, never a drop
    expect(top - body.y).toBeGreaterThan(0.8);
    expect(top - body.y).toBeLessThan(1.6);
    expect(body.vertical.kind === 'gliding' && body.vertical.vy).toBeCloseTo(-VERTICAL.glideSpeed, 1);
    run(body, 6, { levitation: POWER });
    expect(body.vertical.kind).toBe('grounded');
    expect(body.y).toBe(0);
  });

  it('pressing Space again in a glide lifts her once more', () => {
    const body = standing();
    run(body, 6, { pressed: true, held: true, levitation: POWER });
    run(body, 1, { levitation: POWER });
    const low = body.y;
    const { kinds } = run(body, 2, { pressed: true, held: true, levitation: POWER });
    expect(kinds[0]).toBe('levitating');
    expect(body.y).toBeGreaterThan(low);
  });

  it('holding Space while falling off an edge catches her', () => {
    const body = standing(3);
    run(body, 0.1, { support: 0 });
    const { kinds } = run(body, 2, { held: true, levitation: POWER });
    expect(kinds[0]).toBe('levitating');
    expect(body.y).toBeGreaterThan(2.5);
  });

  it('losing the power in the air is a fall, not a hang', () => {
    const body = standing();
    run(body, 6, { pressed: true, held: true, levitation: POWER });
    const { kinds } = run(body, 2, { held: true, levitation: NO_LEVITATION });
    expect(kinds).toEqual(['falling', 'grounded']);
  });
});
