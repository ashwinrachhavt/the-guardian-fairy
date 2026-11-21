/**
 * The keeper as a solid figure made from his painted portraits. A portrait's cut-out says where he is; how far a
 * point lies inside that outline says how thick he is there, so his trunk is deep, his arms and fingers shallow, and
 * he rounds off to nothing at his edge. A front and a back are raised from the same outline and meet at the rim.
 * Each pose is its own shape on the same grid, so the poses blend as morph targets. Pure: typed arrays in, arrays out.
 */

/** cells along each side of the grid the figure is raised on; fewer on the low tier */
export const RELIEF_CELLS = { fine: 112, coarse: 64 } as const;
/** a cell counts as him when its cut-out is at least this opaque */
const INSIDE = 0.5;
/** as shares of the portrait's side: how far in from his edge he reaches full thickness, and that thickness to the front */
const ROUND_OVER = 0.1;
const FRONT_DEPTH = 0.2;
/** his back is a little flatter than his front: seated and hunched, he is about as deep as he is wide */
const BACK_SHARE = 0.85;

/**
 * How far each cell lies inside the outline, in cells (0 outside): a two-pass chamfer distance. `alpha` is `width`
 * cells by `height` rows, row by row.
 */
export function insideDistance(alpha: ArrayLike<number>, width: number, height: number): Float32Array {
  const d = new Float32Array(width * height);
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= width || y >= height ? 0 : d[y * width + x]!);
  for (let i = 0; i < d.length; i++) d[i] = alpha[i]! >= INSIDE ? Infinity : 0;
  const DIAGONAL = Math.SQRT2;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (d[i] === 0) continue;
      d[i] = Math.min(d[i]!, at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + DIAGONAL, at(x + 1, y - 1) + DIAGONAL);
    }
  }
  for (let y = height - 1; y >= 0; y--) {
    for (let x = width - 1; x >= 0; x--) {
      const i = y * width + x;
      if (d[i] === 0) continue;
      d[i] = Math.min(d[i]!, at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + DIAGONAL, at(x - 1, y + 1) + DIAGONAL);
    }
  }
  return d;
}

/**
 * The same, for a figure that sits on the ground: nothing below him is an edge. The outline is filled down to his
 * lowest row and mirrored below it before measuring, so he keeps his full thickness to the ground.
 */
function seatedDistance(alpha: ArrayLike<number>, cells: number): Float32Array {
  let floor = cells - 1;
  while (floor > 0 && !Array.from({ length: cells }, (_, x) => alpha[floor * cells + x]!).some((a) => a >= INSIDE)) floor--;
  const below = Math.min(floor, Math.ceil(ROUND_OVER * cells) + 2);
  const rows = floor + 1 + below;
  // under his lowest point in each column he is taken to go on down to the ground: the gaps under his arms and
  // between his feet are not his underside (the portrait's own cut-out still trims what is drawn there)
  const grounded = new Float32Array(cells * (floor + 1));
  for (let x = 0; x < cells; x++) {
    let above = false;
    for (let y = 0; y <= floor; y++) {
      above ||= alpha[y * cells + x]! >= INSIDE;
      grounded[y * cells + x] = above ? 1 : 0;
    }
  }
  const mirrored = new Float32Array(cells * rows);
  for (let y = 0; y < rows; y++) {
    const from = y <= floor ? y : floor - (y - floor);
    for (let x = 0; x < cells; x++) mirrored[y * cells + x] = grounded[from * cells + x]!;
  }
  const d = insideDistance(mirrored, cells, rows);
  const out = new Float32Array(cells * cells);
  out.set(d.subarray(0, (floor + 1) * cells));
  return out;
}

/**
 * His thickness toward the viewer at each cell, as a share of the portrait's side: a quarter-circle rise from the
 * edge over `ROUND_OVER`, then level, then smoothed so no crease shows where the rise ends.
 */
export function reliefDepth(alpha: ArrayLike<number>, cells: number): Float32Array {
  const inside = seatedDistance(alpha, cells);
  const over = ROUND_OVER * cells;
  let depth = new Float32Array(cells * cells);
  for (let i = 0; i < depth.length; i++) {
    const u = Math.min(1, inside[i]! / over);
    depth[i] = FRONT_DEPTH * Math.sqrt(1 - (1 - u) * (1 - u));
  }
  for (let pass = 0; pass < 2; pass++) {
    const next = new Float32Array(depth.length);
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        const i = y * cells + x;
        if (inside[i] === 0) continue;
        let sum = 0;
        let n = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const [nx, ny] = [x + dx, y + dy];
            // only among his own cells: the rise from his edge is already in the profile, and the ground is no edge
            if (nx < 0 || ny < 0 || nx >= cells || ny >= cells || inside[ny * cells + nx] === 0) continue;
            sum += depth[ny * cells + nx]!;
            n++;
          }
        }
        next[i] = sum / n;
      }
    }
    depth = next;
  }
  return depth;
}

export type ReliefMesh = {
  /** two sheets of `cells`² points, the front then the back: x and y on the portrait's plane (metres, feet at y = 0), z toward the viewer */
  positions: Float32Array[];
  uvs: Float32Array;
  /** 0 on the front sheet, 1 on the back */
  back: Float32Array;
  index: number[];
};

/**
 * The figure's sheets for each pose, `height` metres tall and wide, sharing one set of triangles: every cell that is
 * him in any pose, on both sheets. `depths` holds one `reliefDepth` per pose.
 */
export function reliefMesh(depths: readonly Float32Array[], cells: number, height: number): ReliefMesh {
  const count = cells * cells;
  const uvs = new Float32Array(count * 4);
  const back = new Float32Array(count * 2);
  const positions = depths.map(() => new Float32Array(count * 6));
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      const i = y * cells + x;
      const [u, v] = [(x + 0.5) / cells, 1 - (y + 0.5) / cells];
      for (const sheet of [0, 1]) {
        const k = sheet * count + i;
        uvs.set([u, v], k * 2);
        back[k] = sheet;
        for (const [pose, depth] of depths.entries()) positions[pose]!.set([(u - 0.5) * height, v * height, depth[i]! * height * (sheet ? -BACK_SHARE : 1)], k * 3);
      }
    }
  }
  const index: number[] = [];
  const his = (x: number, y: number) => depths.some((depth) => depth[y * cells + x]! > 0);
  for (let y = 0; y < cells - 1; y++) {
    for (let x = 0; x < cells - 1; x++) {
      // a cell with any corner on him is drawn: the portrait's own cut-out trims the rest
      if (!his(x, y) && !his(x + 1, y) && !his(x, y + 1) && !his(x + 1, y + 1)) continue;
      const [a, b, c, d] = [y * cells + x, y * cells + x + 1, (y + 1) * cells + x, (y + 1) * cells + x + 1];
      index.push(a, c, b, b, c, d);
      index.push(count + a, count + b, count + c, count + b, count + d, count + c);
    }
  }
  return { positions, uvs, back, index };
}
