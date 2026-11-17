/**
 * Things Sage can stand on: boulders, fallen logs, stumps. Each kind of object carries a small height map of its
 * top surface, cut from its real triangles, so she stands on the rock she sees and not on a cylinder around it.
 * Pure data and arithmetic: no three.js, so it is testable.
 */

/** the top surface of one mesh, in the mesh's own space: a grid over its XZ bounds, −Infinity where it has nothing */
export type TopMap = { minX: number; minZ: number; sizeX: number; sizeZ: number; cells: number; heights: Float32Array };

/** one placed object: `map` moved to (x, z), turned by rotY about Y and scaled */
export type Standable = { x: number; z: number; baseY: number; rotY: number; scaleXZ: number; scaleY: number; map: TopMap };

export function topMapFromTriangles(positions: ArrayLike<number>, index: ArrayLike<number> | null, cells = 18): TopMap {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    minX = Math.min(minX, positions[i]!);
    maxX = Math.max(maxX, positions[i]!);
    minZ = Math.min(minZ, positions[i + 2]!);
    maxZ = Math.max(maxZ, positions[i + 2]!);
  }
  const sizeX = Math.max(maxX - minX, 1e-6);
  const sizeZ = Math.max(maxZ - minZ, 1e-6);
  const heights = new Float32Array(cells * cells).fill(-Infinity);
  const raise = (i: number, j: number, y: number) => {
    const k = Math.min(cells - 1, Math.max(0, j)) * cells + Math.min(cells - 1, Math.max(0, i));
    if (y > heights[k]!) heights[k] = y;
  };
  const cellOf = (v: number, min: number, size: number) => Math.floor(((v - min) / size) * cells);
  const count = index ? index.length : positions.length / 3;
  const corner = (n: number) => (index ? index[n]! : n) * 3;
  for (let t = 0; t < count; t += 3) {
    const a = corner(t);
    const b = corner(t + 1);
    const c = corner(t + 2);
    const ax = positions[a]!, ay = positions[a + 1]!, az = positions[a + 2]!;
    const bx = positions[b]!, by = positions[b + 1]!, bz = positions[b + 2]!;
    const cx = positions[c]!, cy = positions[c + 1]!, cz = positions[c + 2]!;
    // triangles smaller than a cell can miss every cell centre, so each corner counts for its own cell too
    raise(cellOf(ax, minX, sizeX), cellOf(az, minZ, sizeZ), ay);
    raise(cellOf(bx, minX, sizeX), cellOf(bz, minZ, sizeZ), by);
    raise(cellOf(cx, minX, sizeX), cellOf(cz, minZ, sizeZ), cy);
    const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(det) < 1e-12) continue;
    const i0 = Math.max(0, cellOf(Math.min(ax, bx, cx), minX, sizeX));
    const i1 = Math.min(cells - 1, cellOf(Math.max(ax, bx, cx), minX, sizeX));
    const j0 = Math.max(0, cellOf(Math.min(az, bz, cz), minZ, sizeZ));
    const j1 = Math.min(cells - 1, cellOf(Math.max(az, bz, cz), minZ, sizeZ));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const px = minX + ((i + 0.5) / cells) * sizeX;
        const pz = minZ + ((j + 0.5) / cells) * sizeZ;
        const u = ((bz - cz) * (px - cx) + (cx - bx) * (pz - cz)) / det;
        const v = ((cz - az) * (px - cx) + (ax - cx) * (pz - cz)) / det;
        const w = 1 - u - v;
        if (u < 0 || v < 0 || w < 0) continue;
        raise(i, j, u * ay + v * by + w * cy);
      }
    }
  }
  return { minX, minZ, sizeX, sizeZ, cells, heights };
}

type Placed = Standable & { cos: number; sin: number; reach: number };

/** how many points around her feet are tested, besides the centre */
const RING = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

export class Standables {
  private readonly placed: Placed[];

  constructor(list: readonly Standable[]) {
    this.placed = list.map((s) => ({
      ...s,
      cos: Math.cos(s.rotY),
      sin: Math.sin(s.rotY),
      // from the placement point to the farthest corner of the map
      reach: Math.hypot(Math.max(Math.abs(s.map.minX), Math.abs(s.map.minX + s.map.sizeX)), Math.max(Math.abs(s.map.minZ), Math.abs(s.map.minZ + s.map.sizeZ))) * s.scaleXZ,
    }));
  }

  get count(): number {
    return this.placed.length;
  }

  /** world height of the highest top surface at a point, or −Infinity where nothing stands */
  topAt(x: number, z: number): number {
    let best = -Infinity;
    for (const s of this.placed) {
      const dx = x - s.x;
      const dz = z - s.z;
      if (dx * dx + dz * dz > s.reach * s.reach) continue;
      // undo the placement: three's rotation about Y by θ maps (x, z) to (x cos θ + z sin θ, −x sin θ + z cos θ)
      const lx = (dx * s.cos - dz * s.sin) / s.scaleXZ;
      const lz = (dx * s.sin + dz * s.cos) / s.scaleXZ;
      const { map } = s;
      const i = Math.floor(((lx - map.minX) / map.sizeX) * map.cells);
      const j = Math.floor(((lz - map.minZ) / map.sizeZ) * map.cells);
      if (i < 0 || j < 0 || i >= map.cells || j >= map.cells) continue;
      const y = s.baseY + map.heights[j * map.cells + i]! * s.scaleY;
      if (y > best) best = y;
    }
    return best;
  }

  /** the highest top under a disc of feet: the centre and four points at `radius` */
  topUnder(x: number, z: number, radius: number): number {
    let best = this.topAt(x, z);
    for (const [ox, oz] of RING) best = Math.max(best, this.topAt(x + ox * radius, z + oz * radius));
    return best;
  }
}
