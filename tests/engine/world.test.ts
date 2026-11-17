import { describe, expect, it } from 'vitest';
import { Heightfield } from '@/engine/world/Heightfield';
import { Colliders } from '@/engine/world/Colliders';
import { inPlayArea, scatterValley, SITES, SPOTS, trailDistance, valleyHeight, creekDistance } from '@/engine/world/valley/layout';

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

describe('valley layout', () => {
  const placements = scatterValley();
  const solid = placements.filter((p) => ['poplar', 'birch', 'hemlock', 'rhodo', 'log', 'stump'].includes(p.kind));

  it('is deterministic', () => {
    expect(scatterValley()).toEqual(placements);
  });

  it('puts every named spot inside the play area and on dry ground', () => {
    for (const [name, s] of Object.entries(SPOTS)) {
      expect(inPlayArea(s.x, s.z), name).toBe(true);
      expect(creekDistance(s.x, s.z), name).toBeGreaterThan(2);
    }
  });

  it('keeps the trail and the clearings free of trees, bushes and logs', () => {
    expect(solid.filter((p) => trailDistance(p.x, p.z) < 2.5 && inPlayArea(p.x, p.z))).toHaveLength(0);
    for (const site of Object.values(SITES).filter((s) => s.clearing)) {
      expect(solid.filter((p) => Math.hypot(p.x - site.x, p.z - site.z) < site.radius)).toHaveLength(0);
    }
  });

  it('has walkable slopes along the trail', () => {
    for (let z = 180; z > -135; z -= 2) {
      const step = Math.abs(valleyHeight(0, z) - valleyHeight(0, z - 2));
      expect(step).toBeLessThan(2);
    }
  });
});
