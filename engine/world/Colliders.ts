/** Vertical-cylinder obstacles (trunks, boulders) on the ground plane. The player is a circle of `radius` in XZ. */
export type Circle = { x: number; z: number; r: number };

export class Colliders {
  constructor(readonly circles: readonly Circle[]) {}

  /** push a circle at (x, z) out of every obstacle; returns the corrected position */
  resolve(x: number, z: number, radius: number): { x: number; z: number } {
    let px = x;
    let pz = z;
    for (let pass = 0; pass < 2; pass++) {
      for (const c of this.circles) {
        const dx = px - c.x;
        const dz = pz - c.z;
        const min = c.r + radius;
        const d2 = dx * dx + dz * dz;
        if (d2 >= min * min) continue;
        const d = Math.sqrt(d2) || 1e-4;
        px = c.x + (dx / d) * min;
        pz = c.z + (dz / d) * min;
      }
    }
    return { x: px, z: pz };
  }

  /** distance along an XZ ray to the first obstacle, or Infinity (camera spring arm) */
  raycastXZ(ox: number, oz: number, dx: number, dz: number, maxDist: number, pad = 0): number {
    const len = Math.hypot(dx, dz);
    if (len < 1e-6) return Infinity;
    const ux = dx / len;
    const uz = dz / len;
    let best = Infinity;
    for (const c of this.circles) {
      const r = c.r + pad;
      const fx = ox - c.x;
      const fz = oz - c.z;
      const b = fx * ux + fz * uz;
      const cc = fx * fx + fz * fz - r * r;
      if (cc < 0) continue;
      const disc = b * b - cc;
      if (disc < 0) continue;
      const t = -b - Math.sqrt(disc);
      if (t >= 0 && t < best && t <= maxDist) best = t;
    }
    return best;
  }
}
