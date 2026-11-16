import { describe, expect, it } from 'vitest';
import { Heightfield } from '@/engine/world/Heightfield';
import { Colliders } from '@/engine/world/Colliders';
import { buildTestField } from '@/engine/world/testField';

describe('Heightfield', () => {
  it('interpolates between grid points and clamps outside', () => {
    const hf = Heightfield.fromFunction(3, 2, (x) => x);
    expect(hf.heightAt(0.5, 0)).toBeCloseTo(0.5);
    expect(hf.heightAt(-0.25, 0.3)).toBeCloseTo(-0.25);
    expect(hf.heightAt(50, 0)).toBeCloseTo(1);
  });
});

describe('Colliders', () => {
  const col = new Colliders([{ x: 0, z: 0, r: 1 }]);

  it('pushes the player out of an obstacle', () => {
    const p = col.resolve(0.5, 0, 0.3);
    expect(Math.hypot(p.x, p.z)).toBeCloseTo(1.3);
  });

  it('leaves a clear position alone', () => {
    expect(col.resolve(3, 0, 0.3)).toEqual({ x: 3, z: 0 });
  });

  it('finds the obstacle along a ray and misses when pointing away', () => {
    expect(col.raycastXZ(-5, 0, 1, 0, 10)).toBeCloseTo(4);
    expect(col.raycastXZ(-5, 0, -1, 0, 10)).toBe(Infinity);
  });
});

describe('test field', () => {
  it('is deterministic and keeps the spawn clear', () => {
    const a = buildTestField();
    const b = buildTestField();
    expect(a.boulders).toEqual(b.boulders);
    const near = [...a.boulders, ...a.trunks].filter((c) => Math.hypot(c.x, c.z) < 6);
    expect(near).toHaveLength(0);
  });
});
