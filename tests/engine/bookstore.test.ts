import { describe, expect, it } from 'vitest';
import { CART_STAND, CLOSING_SPOTS, DONATION_BOX, resolveInRoom, RETURNS, ROOM, SHOP_SPAWN, SOLIDS, wallDistance } from '@/engine/interiors/layout';

const inside = (x: number, z: number) => SOLIDS.some((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);

describe('bookstore floor plan', () => {
  it('keeps Sage inside the walls', () => {
    expect(resolveInRoom(99, -99, 0.3)).toEqual({ x: ROOM.halfX - 0.3, z: -ROOM.halfZ + 0.3 });
  });

  it('pushes her out of furniture she walks into', () => {
    for (const r of SOLIDS) {
      const p = resolveInRoom((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, 0.3);
      expect(inside(p.x, p.z)).toBe(false);
    }
  });

  it('leaves every place she must stand free of furniture', () => {
    for (const spot of [SHOP_SPAWN, CART_STAND, ...Object.values(CLOSING_SPOTS).map((c) => c.stand), ...RETURNS.map((r) => r.stand), { x: DONATION_BOX.x, z: DONATION_BOX.z + 1.1 }]) {
      const p = resolveInRoom(spot.x, spot.z, 0.32);
      expect(Math.hypot(p.x - spot.x, p.z - spot.z), JSON.stringify(spot)).toBeLessThan(0.02);
    }
  });

  it('measures the camera ray to the wall', () => {
    expect(wallDistance(0, 0, 1, 0)).toBeCloseTo(ROOM.halfX - 0.25);
    expect(wallDistance(0, 5, 0, 1)).toBeCloseTo(0.75);
  });
});
