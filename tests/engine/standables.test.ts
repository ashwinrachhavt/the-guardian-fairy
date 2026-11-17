import { describe, expect, it } from 'vitest';
import { Standables, topMapFromTriangles } from '@/engine/world/Standables';

/** a 2 × 1 m slab, 0.5 m high, lying along X with its base at y = 0 */
const SLAB = (() => {
  const x = 1, y = 0.5, z = 0.5;
  const top = [-x, y, -z, x, y, -z, x, y, z, -x, y, -z, x, y, z, -x, y, z];
  return topMapFromTriangles(top, null);
})();

describe('Standables', () => {
  it('reads the top of a mesh from its triangles', () => {
    const rocks = new Standables([{ x: 10, z: 20, baseY: 3, rotY: 0, scaleXZ: 1, scaleY: 1, map: SLAB }]);
    expect(rocks.topAt(10, 20)).toBeCloseTo(3.5);
    expect(rocks.topAt(10.9, 20.4)).toBeCloseTo(3.5);
    expect(rocks.topAt(10, 20.6)).toBe(-Infinity);
    expect(rocks.topAt(11.1, 20)).toBe(-Infinity);
  });

  it('follows the placement: a quarter turn swaps the long and short sides, and scale grows it', () => {
    const turned = new Standables([{ x: 0, z: 0, baseY: 0, rotY: Math.PI / 2, scaleXZ: 1, scaleY: 1, map: SLAB }]);
    expect(turned.topAt(0, 0.9)).toBeCloseTo(0.5);
    expect(turned.topAt(0.9, 0)).toBe(-Infinity);
    const big = new Standables([{ x: 0, z: 0, baseY: 0, rotY: 0, scaleXZ: 2, scaleY: 3, map: SLAB }]);
    expect(big.topAt(1.9, 0.9)).toBeCloseTo(1.5);
  });

  it('holds her while any part of her feet is still on the edge', () => {
    const rocks = new Standables([{ x: 0, z: 0, baseY: 0, rotY: 0, scaleXZ: 1, scaleY: 1, map: SLAB }]);
    expect(rocks.topUnder(1.1, 0, 0.2)).toBeCloseTo(0.5);
    expect(rocks.topUnder(1.3, 0, 0.2)).toBe(-Infinity);
  });
});
