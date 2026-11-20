import { describe, expect, it } from 'vitest';
import { buildValleyHeightfield, creekDistance, creekX, scatterValley, SITES, VALLEY, WATER_HALF_WIDTH, waterHalfWidth } from '@/engine/world/valley/layout';
import { waterLevelAt } from '@/engine/world/valley/creek';
import { CAIRN, MUSHROOMS, STONES } from '@/game/wanderFinds';
import { GROVE_OBJECT_SPOTS } from '@/game/groveObjects';
import { WANDER_ENTRY } from '@/game/wander';

const hf = buildValleyHeightfield();
/** where the water actually meets the ground on one side, from the heightfield (m from the creek's middle) */
const waterline = (z: number, side: 1 | -1) => {
  const level = waterLevelAt(hf, z);
  for (let d = 0; d < 12; d += 0.05) if (hf.heightAt(creekX(z) + side * d, z) > level) return d;
  return Infinity;
};

describe('the creek', () => {
  it('runs wide in its pools and narrow in its riffles, never at one width', () => {
    const widths = Array.from({ length: 300 }, (_, i) => waterHalfWidth(VALLEY.zMin + i));
    expect(Math.max(...widths) - Math.min(...widths)).toBeGreaterThan(1.5);
  });

  it('keeps its usual width where the stepping stones cross at the bend', () => {
    for (let dz = -4; dz <= 4; dz++) expect(Math.abs(waterHalfWidth(SITES.riverBend.z + dz) - WATER_HALF_WIDTH)).toBeLessThan(0.3);
  });

  it('meets its banks about where the layout says', () => {
    for (let z = VALLEY.zMin + 10; z < VALLEY.zMax; z += 7) {
      for (const side of [1, -1] as const) expect(Math.abs(waterline(z, side) - waterHalfWidth(z)), `z ${z}`).toBeLessThan(0.9);
    }
  });

  it('leaves every find on the ground and the cairn on dry bank', () => {
    for (const p of [...MUSHROOMS, ...STONES.filter((s) => !s.perch), CAIRN]) {
      const side = p.x > creekX(p.z) ? 1 : -1;
      expect(creekDistance(p.x, p.z), `${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBeGreaterThan(waterline(p.z, side) + 0.5);
    }
  });

  it("leaves free roam's start below the falls on dry, open bank", () => {
    const { x, z } = WANDER_ENTRY.stand;
    expect(creekDistance(x, z)).toBeGreaterThan(waterline(z, x > creekX(z) ? 1 : -1) + 0.8);
    const solid = scatterValley(1).filter((p) => p.kind === 'rock' && !p.loose);
    expect(solid.some((p) => Math.hypot(p.x - x, p.z - z) < 1 + 0.6 * p.scale)).toBe(false);
  });

  it('lies level across the plunge pool', () => {
    expect(waterLevelAt(hf, VALLEY.fallsZ + 1)).toBeCloseTo(waterLevelAt(hf, VALLEY.fallsZ + 8), 5);
  });

  it('grows nothing solid on the grove objects', () => {
    const solid = scatterValley(1).filter((p) => (p.kind === 'rock' && !p.loose) || p.kind === 'boulder' || p.kind === 'rhodo' || p.kind === 'log' || p.kind === 'stump');
    for (const spot of Object.values(GROVE_OBJECT_SPOTS)) expect(solid.some((p) => Math.hypot(p.x - spot.x, p.z - spot.z) < 1.5 * Math.max(1, p.scale))).toBe(false);
  });
});
