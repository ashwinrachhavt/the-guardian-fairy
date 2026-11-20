/**
 * How much of the sky each patch of the valley floor has over it, from where the trees and thickets stand. Pure data:
 * the scatter reads it to put flowers where the sun gets in, and the ground reads it for the shade far from the camera.
 */
import { VALLEY, type Placement, type PlacementKind } from './layout';

/** crown radius at scale 1 (m) */
const CROWN: Partial<Record<PlacementKind, number>> = { poplar: 5.2, birch: 4.4, hemlock: 3.6, rhodo: 1.9 };
export const CANOPY_CELLS = 256;

export type Canopy = {
  /** 0 = open sky, 1 = under a closed crown; row-major over the valley square, x then z */
  cover: Float32Array;
  coverAt(x: number, z: number): number;
};

export function buildCanopy(placements: readonly Placement[]): Canopy {
  const n = CANOPY_CELLS;
  const size = VALLEY.sizeZ;
  const cell = size / n;
  const open = new Float32Array(n * n).fill(1);
  for (const p of placements) {
    const crown = CROWN[p.kind];
    if (!crown) continue;
    const r = crown * p.scale;
    const i0 = Math.max(0, Math.floor((p.x - r + size / 2) / cell));
    const i1 = Math.min(n - 1, Math.ceil((p.x + r + size / 2) / cell));
    const j0 = Math.max(0, Math.floor((p.z - r + size / 2) / cell));
    const j1 = Math.min(n - 1, Math.ceil((p.z + r + size / 2) / cell));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const d = Math.hypot((i + 0.5) * cell - size / 2 - p.x, (j + 0.5) * cell - size / 2 - p.z) / r;
        if (d >= 1) continue;
        // dense at the trunk, thin at the crown's edge
        const t = Math.min(1, (1 - d) / 0.6);
        open[j * n + i]! *= 1 - 0.85 * t * t * (3 - 2 * t);
      }
    }
  }
  const cover = open.map((o) => 1 - o);
  const at = (i: number, j: number) => cover[Math.min(n - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, i))]!;
  return {
    cover,
    coverAt(x, z) {
      const gx = (x + size / 2) / cell - 0.5;
      const gz = (z + size / 2) / cell - 0.5;
      const i = Math.floor(gx);
      const j = Math.floor(gz);
      const fx = gx - i;
      const fz = gz - j;
      return (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fz) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fz;
    },
  };
}
