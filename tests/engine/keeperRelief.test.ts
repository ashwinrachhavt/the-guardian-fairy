import { describe, expect, it } from 'vitest';
import { insideDistance, reliefDepth, reliefMesh } from '@/engine/actors/keeperRelief';

const CELLS = 48;
/** a disc of radius `r` cells in the middle of the grid */
const disc = (r: number) => Float32Array.from({ length: CELLS * CELLS }, (_, i) => (Math.hypot((i % CELLS) - CELLS / 2, Math.floor(i / CELLS) - CELLS / 2) < r ? 1 : 0));
const middle = (CELLS / 2) * CELLS + CELLS / 2;

describe('the keeper raised from his portrait', () => {
  it('measures how far inside the outline a cell lies', () => {
    const inside = insideDistance(disc(12), CELLS, CELLS);
    expect(inside[0]).toBe(0);
    expect(inside[middle]).toBeGreaterThan(10.5);
    expect(inside[middle]).toBeLessThan(13.5);
  });

  it('is nothing outside him, thickest in his middle, and thinner where he is narrow', () => {
    const wide = reliefDepth(disc(16), CELLS);
    const narrow = reliefDepth(disc(2), CELLS);
    expect(wide[0]).toBe(0);
    expect(wide[middle]).toBeGreaterThan(0.12);
    expect(Math.max(...wide)).toBeCloseTo(wide[middle]!, 2);
    expect(narrow[middle]).toBeLessThan(wide[middle]! * 0.8);
  });

  it('raises a front and a back that meet at his rim, and draws only where he is', () => {
    const depth = reliefDepth(disc(12), CELLS);
    const mesh = reliefMesh([depth], CELLS, 3);
    const count = CELLS * CELLS;
    const z = (sheet: number, cell: number) => mesh.positions[0]![(sheet * count + cell) * 3 + 2]!;
    expect(z(0, middle)).toBeGreaterThan(0.3);
    expect(z(1, middle)).toBeLessThan(-0.2);
    expect(z(0, 0)).toBeCloseTo(0);
    expect(z(1, 0)).toBeCloseTo(0);
    // feet at the ground, head at his height
    const ys = Array.from({ length: count }, (_, i) => mesh.positions[0]![i * 3 + 1]!);
    expect(Math.min(...ys)).toBeGreaterThan(0);
    expect(Math.max(...ys)).toBeLessThan(3);
    expect(mesh.index.length).toBeGreaterThan(0);
    expect(mesh.index.length).toBeLessThan((CELLS - 1) * (CELLS - 1) * 12 * 0.5);
  });

  it('keeps his full thickness down to the ground he sits on', () => {
    // a block standing on the bottom of the picture: thick at its foot, thin at its top edge
    const block = Float32Array.from({ length: CELLS * CELLS }, (_, i) => (Math.abs((i % CELLS) - CELLS / 2) < 12 && Math.floor(i / CELLS) > 20 && Math.floor(i / CELLS) < 44 ? 1 : 0));
    const depth = reliefDepth(block, CELLS);
    const at = (row: number) => depth[row * CELLS + CELLS / 2]!;
    expect(at(43)).toBeGreaterThan(at(21) + 0.03);
    expect(at(43)).toBeCloseTo(at(32), 1);
  });

  it('gives every pose its own shape on the same triangles', () => {
    const mesh = reliefMesh([reliefDepth(disc(12), CELLS), reliefDepth(disc(6), CELLS)], CELLS, 3);
    expect(mesh.positions).toHaveLength(2);
    expect(mesh.positions[0]![middle * 3 + 2]).toBeGreaterThan(mesh.positions[1]![middle * 3 + 2]!);
  });
});
