/**
 * Small procedural shape kit for the meadow animals: smooth tubes along curves, scaled ellipsoids and rocks,
 * all painted with vertex colours so one merged mesh carries a whole coat pattern.
 */
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** (position, normal) in the geometry's own space to a colour, written into `out` */
export type Paint = (p: THREE.Vector3, n: THREE.Vector3, out: THREE.Color) => void;

export const hex = (value: number) => new THREE.Color(value);

export function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** cheap repeatable mottling from a few sines, in [0, 1] */
export function mottle(p: THREE.Vector3, scale: number): number {
  const v =
    Math.sin(p.x * scale * 1.7 + p.z * scale * 0.9) +
    Math.sin(p.y * scale * 2.3 - p.x * scale * 1.1) * 0.8 +
    Math.sin(p.z * scale * 3.1 + p.y * scale * 1.3) * 0.6;
  return 0.5 + v / 4.4;
}

export function paint(geo: THREE.BufferGeometry, fn: Paint): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  const nor = geo.getAttribute('normal');
  const colors = new Float32Array(pos.count * 3);
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    n.fromBufferAttribute(nor, i);
    fn(p, n, c);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

export const solid = (value: number): Paint => {
  const c = hex(value);
  return (_p, _n, out) => out.copy(c);
};

export type TubeOptions = {
  /** width of the cross-section relative to its height; below 1 is flat sideways, above 1 is tall */
  flat?: number;
  sides?: number;
  /** rings per control point */
  density?: number;
  /** direction the cross-section's height follows when the path is level */
  up?: THREE.Vector3;
};

const UP = new THREE.Vector3(0, 1, 0);

/**
 * A smooth tube along a Catmull-Rom path, radius interpolated between control radii. Ends should use a tiny
 * radius so they close like a rounded tip. Normals are shared around each ring, so there is no faceting.
 */
export function tube(
  points: readonly (readonly [number, number, number])[],
  radii: readonly number[],
  { flat = 1, sides = 10, density = 5, up = UP }: TubeOptions = {},
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(
    points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    'centripetal',
  );
  const rings = (points.length - 1) * density + 1;
  const positions: number[] = [];
  const indices: number[] = [];
  const centre = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const high = new THREE.Vector3();
  for (let i = 0; i < rings; i++) {
    const t = i / (rings - 1);
    curve.getPoint(t, centre);
    curve.getTangent(t, tangent);
    const ref = Math.abs(tangent.dot(up)) > 0.96 ? new THREE.Vector3(0, 0, 1) : up;
    side.crossVectors(tangent, ref).normalize();
    high.crossVectors(side, tangent).normalize();
    const f = t * (radii.length - 1);
    const k = Math.min(radii.length - 2, Math.floor(f));
    const r = (radii[k] ?? 0) + ((radii[k + 1] ?? 0) - (radii[k] ?? 0)) * (f - k);
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const cs = Math.cos(a) * r * flat;
      const sn = Math.sin(a) * r;
      positions.push(
        centre.x + side.x * cs + high.x * sn,
        centre.y + side.y * cs + high.y * sn,
        centre.z + side.z * cs + high.z * sn,
      );
    }
  }
  for (let i = 0; i < rings - 1; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j;
      const b = i * sides + ((j + 1) % sides);
      indices.push(a, a + sides, b, b, a + sides, b + sides);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** an ellipsoid with analytic smooth normals, optionally turned and moved */
export function blob(
  radius: readonly [number, number, number],
  at: readonly [number, number, number] = [0, 0, 0],
  turn: readonly [number, number, number] = [0, 0, 0],
  detail = 14,
): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, detail, Math.max(6, Math.round(detail * 0.75)));
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...at),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(turn[0], turn[1], turn[2], 'YXZ')),
    new THREE.Vector3(...radius),
  );
  return geo.applyMatrix4(m);
}

/** an irregular smooth lump for rocks and stumps: a sphere pushed about by a few sines */
export function lump(
  radius: readonly [number, number, number],
  bumpiness: number,
  seed: number,
): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 18, 12);
  const pos = geo.getAttribute('position');
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const bump =
      1 +
      bumpiness *
        (Math.sin(v.x * 3.1 + seed) * 0.5 + Math.sin(v.z * 2.7 + seed * 1.7) * 0.4 + Math.sin(v.y * 4.3 + seed * 0.6) * 0.3);
    v.multiplyScalar(bump);
    pos.setXYZ(i, v.x * radius[0], v.y * radius[1], v.z * radius[2]);
  }
  geo.computeVertexNormals();
  // the sphere's seam duplicates vertices, so recompute normals by position to hide the join
  return mergeSeam(geo);
}

function mergeSeam(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  const nor = geo.getAttribute('normal');
  const sums = new Map<string, THREE.Vector3>();
  const key = (i: number) => `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
  for (let i = 0; i < pos.count; i++) {
    const k = key(i);
    const s = sums.get(k) ?? new THREE.Vector3();
    s.x += nor.getX(i);
    s.y += nor.getY(i);
    s.z += nor.getZ(i);
    sums.set(k, s);
  }
  for (let i = 0; i < pos.count; i++) {
    const s = sums.get(key(i));
    if (s) {
      s.normalize();
      nor.setXYZ(i, s.x, s.y, s.z);
    }
  }
  return geo;
}

export function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  for (const p of parts) {
    // merged geometries must agree on attributes; shape helpers all produce position, normal and (after paint) color
    p.deleteAttribute('uv');
  }
  const out = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
  parts.forEach((p) => p.dispose());
  if (!out) throw new Error('animal geometry parts have mismatched attributes');
  return out;
}
