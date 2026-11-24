/**
 * The grove's five answers (DECISIONS E17): a feather, an acorn, a fern frond, a river stone and a rhododendron
 * bloom. Each glass tree asks its riddle and she answers by bringing the right one from the forest floor. They are
 * grown here, not loaded: every shape is a swept or revolved surface with shared normals, painted per vertex, so each
 * is one small mesh. They lie in a soft ember glow, ride in her hand, and are set down where the story says.
 */
import * as THREE from 'three/webgpu';
import { attribute, cameraProjectionMatrix, dot, modelViewMatrix, mx_noise_float, normalView, positionLocal, positionView, pow, saturate, sin, smoothstep, time, uv, vec3, vec4 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../core/random';
import type { Vec3Node } from '../core/tsl';
import { SUNLIGHT } from '../sky/sunlight';
import { glowThrough, hollowed } from '../veg/materials';
import type { WorldState } from '../world/WorldState';

export const GROVE_OBJECT_KINDS = ['feather', 'acorn', 'frond', 'stone', 'bloom'] as const;
export type GroveObjectKind = (typeof GROVE_OBJECT_KINDS)[number];
export type GroveObjectPlaces = Readonly<Partial<Record<GroveObjectKind, Point>>>;

type Point = { x: number; y: number; z: number };
type Vert = { p: THREE.Vector3; c: THREE.Color; rough: number; grain: number };
type Fill = (u: number, v: number, out: Vert) => void;

const EMBER = new THREE.Color(0xf2c46d);
const TAU = Math.PI * 2;
const hex = (value: number) => new THREE.Color(value);
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * A grid of `cols` × `rows` vertices filled by `fill(u, v)`, u across and v along, both 0..1. `wrap` joins the last
 * column to the first, so tubes and solids of revolution have no seam in their shading.
 */
export function sheet(cols: number, rows: number, wrap: boolean, fill: Fill): THREE.BufferGeometry {
  const positions = new Float32Array(cols * rows * 3);
  const colors = new Float32Array(cols * rows * 3);
  const rough = new Float32Array(cols * rows);
  const grain = new Float32Array(cols * rows);
  const vert: Vert = { p: new THREE.Vector3(), c: new THREE.Color(), rough: 0.8, grain: 0 };
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      const i = r * cols + k;
      vert.rough = 0.8;
      vert.grain = 0;
      fill(k / (wrap ? cols : cols - 1), r / (rows - 1), vert);
      vert.p.toArray(positions, i * 3);
      vert.c.toArray(colors, i * 3);
      rough[i] = vert.rough;
      grain[i] = vert.grain;
    }
  }
  const index: number[] = [];
  for (let r = 0; r < rows - 1; r++) {
    for (let k = 0; k < (wrap ? cols : cols - 1); k++) {
      const a = r * cols + k;
      const b = r * cols + ((k + 1) % cols);
      index.push(a, a + cols, b, b, a + cols, b + cols);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('rough', new THREE.BufferAttribute(rough, 1));
  geo.setAttribute('grain', new THREE.BufferAttribute(grain, 1));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

const tangent = new THREE.Vector3();
const sideways = new THREE.Vector3();
const upward = new THREE.Vector3();
const ahead = new THREE.Vector3();
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);

/** a round stalk along a path: stems, shafts, stamens */
export function stalk(path: (t: number, out: THREE.Vector3) => void, radius: (t: number) => number, paint: (t: number, out: THREE.Color) => void, rough: number, rings: number, sides = 7): THREE.BufferGeometry {
  return sheet(sides, rings, true, (u, v, out) => {
    path(Math.min(1, v + 0.01), ahead);
    path(Math.max(0, v - 0.01), out.p);
    tangent.subVectors(ahead, out.p).normalize();
    sideways.crossVectors(tangent, Math.abs(tangent.y) > 0.95 ? Z : Y).normalize();
    upward.crossVectors(sideways, tangent);
    path(v, out.p);
    const r = radius(v);
    out.p.addScaledVector(sideways, Math.cos(u * TAU) * r).addScaledVector(upward, Math.sin(u * TAU) * r);
    paint(v, out.c);
    out.rough = rough;
  });
}

/** a solid of revolution about +Y whose surface is given in (angle, 0..1 along the profile) */
export function revolved(cols: number, rows: number, surface: (angle: number, v: number, out: { r: number; y: number }) => void, paint: (angle: number, v: number, out: Vert) => void): THREE.BufferGeometry {
  const at = { r: 0, y: 0 };
  return sheet(cols, rows, true, (u, v, out) => {
    const angle = u * TAU;
    surface(angle, v, at);
    out.p.set(Math.cos(angle) * at.r, at.y, Math.sin(angle) * at.r);
    paint(angle, v, out);
  });
}

export function join(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  if (!out) throw new Error('grove object parts have mismatched attributes');
  return out;
}

/** settle a finished shape on the ground: its lowest point at y = 0, centred over the origin */
export function settle(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  geo.computeBoundingBox();
  const box = geo.boundingBox!; // computed on the line above
  return geo.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
}

export const turned = (geo: THREE.BufferGeometry, x: number, y: number, z: number, at?: THREE.Vector3) => {
  geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z, 'YXZ')));
  return at ? geo.translate(at.x, at.y, at.z) : geo;
};

/**
 * A barred flight feather, about 18 cm: a curved shaft, a narrow leading vane and a broad trailing one, barbs swept
 * toward the tip and parted in a few places as a found feather is, down at the base.
 */
export function featherGeometry(): THREE.BufferGeometry {
  const LENGTH = 0.18;
  const rand = mulberry32(7);
  const fray = Array.from({ length: 160 }, () => rand());
  const shaft = (t: number, out: THREE.Vector3) => out.set(LENGTH * (t - 0.5), 0.016 * Math.sin(Math.PI * t), 0.014 * t * t);
  const QUILL = hex(0xe9dcc0);
  const TAWNY = hex(0xb78f5e);
  const DARK = hex(0x35261a);
  const DOWN = hex(0xe4dccd);
  const CREAM = hex(0xf0e2c2);
  const parts = [stalk(shaft, (t) => 0.0017 * (1 - t) + 0.0003, (t, out) => out.copy(QUILL).lerp(TAWNY, smooth(0.2, 0.9, t) * 0.7), 0.4, 48)];
  for (const side of [-1, 1]) {
    const width = side > 0 ? 0.025 : 0.013;
    const partings = side > 0 ? [0.36, 0.63, 0.8] : [0.5, 0.72];
    parts.push(
      sheet(8, 150, false, (u, v, out) => {
        shaft(0.16 + 0.84 * v, out.p);
        let reach = width * Math.pow(Math.sin(Math.PI * Math.pow(v, 0.6)), 0.55);
        for (const parting of partings) reach *= 1 - 0.85 * Math.exp(-(((v - parting) / 0.016) ** 2));
        // the down at the base is loose and uneven
        const loose = 1 - smooth(0.04, 0.2, v);
        reach *= 1 - loose * 0.45 * (fray[Math.floor(v * 149)] ?? 0);
        reach *= u;
        out.p.x += reach * (0.9 - 0.45 * v);
        out.p.z += side * reach;
        // each vane rises from the shaft and its edge curls back down
        out.p.y += reach * 0.3 - u * u * width * 0.2 + Math.sin(v * 60 + side) * 0.0006 * u;
        const bar = smooth(0.3, 0.75, Math.sin(v * TAU * (4.2 + v) - u * 1.6 + side * 0.7) * 0.5 + 0.5);
        out.c.copy(TAWNY).lerp(DARK, bar * 0.85).lerp(CREAM, smooth(0.9, 1, v) * 0.8 + (1 - u) * 0.12).lerp(DOWN, loose * 0.9);
        out.rough = 0.72;
        out.grain = v * 170;
      }),
    );
  }
  return settle(join(parts));
}

/**
 * A white-oak acorn, shown at 7 cm so it can be seen: a glossy ogive nut with its dark nib, seated in a cup of
 * overlapping scales on a short stalk, lying on its side.
 */
export function acornGeometry(): THREE.BufferGeometry {
  const NUT_LENGTH = 0.05;
  const NUT_RADIUS = 0.0185;
  const CUP_FROM = 0.036;
  const CUP_HEIGHT = 0.021;
  const CHESTNUT = hex(0x7b4a22);
  const HONEY = hex(0xb9864a);
  const NIB = hex(0x2c1c10);
  const SCALE = hex(0x8f7a5e);
  const CREASE = hex(0x41311f);
  const nut = revolved(
    64,
    40,
    (_a, v, out) => {
      out.y = NUT_LENGTH * v;
      // an ogive: a point that opens fast, widest past the middle, drawing in a little under the cup
      out.r = NUT_RADIUS * (v < 0.62 ? Math.pow(Math.sin((Math.PI / 2) * (v / 0.62)), 0.72) : 1 - 0.1 * ((v - 0.62) / 0.38) ** 2);
    },
    (angle, v, out) => {
      const streak = 0.93 + 0.07 * Math.sin(angle * 19 + Math.sin(angle * 7) * 2);
      out.c.copy(CHESTNUT).lerp(HONEY, smooth(0.4, 0.8, v) * 0.5).multiplyScalar(streak).lerp(NIB, 1 - smooth(0, 0.07, v));
      out.rough = 0.26;
    },
  );
  const ROWS = 8;
  const AROUND = 15;
  const cup = revolved(
    AROUND * 8,
    ROWS * 8 + 1,
    (angle, v, out) => {
      // from the rolled lip up over the bowl to the stalk
      const lip = smooth(0, 0.07, v);
      const bowl = Math.pow(Math.cos((Math.PI / 2) * Math.min(1, v * 0.97)), 0.5);
      const row = Math.min(ROWS - 1, Math.floor(v * ROWS));
      const along = v * ROWS - row;
      const across = (((angle / TAU) * AROUND + row * 0.5) % 1) * 2 - 1;
      // each scale is a shingle: thickest at its free tip, which points down toward the lip
      const shingle = Math.pow(1 - along, 1.4) * Math.sqrt(Math.max(0, 1 - across * across)) * lip;
      out.r = (NUT_RADIUS * (0.9 + 0.2 * lip) + 0.0008) * bowl + shingle * 0.0017 * (0.4 + 0.6 * bowl);
      out.y = CUP_FROM + CUP_HEIGHT * Math.sin((Math.PI / 2) * v) - (1 - lip) * 0.0012;
    },
    (angle, v, out) => {
      const row = Math.min(ROWS - 1, Math.floor(v * ROWS));
      const along = v * ROWS - row;
      const across = Math.abs((((angle / TAU) * AROUND + row * 0.5) % 1) * 2 - 1);
      out.c.copy(SCALE).lerp(CREASE, Math.max(smooth(0.55, 1, along), smooth(0.7, 1, across)) * 0.75).multiplyScalar(0.9 + 0.2 * (1 - along));
      out.rough = 0.95;
    },
  );
  const top = CUP_FROM + CUP_HEIGHT;
  const stem = stalk((t, out) => out.set(0.004 * t * t, top - 0.002 + 0.011 * t, 0.002 * t), (t) => 0.0021 - 0.0006 * t, (_t, out) => out.copy(CREASE).lerp(SCALE, 0.4), 0.9, 8);
  const nib = stalk((t, out) => out.set(0, 0.0008 - 0.003 * t, 0), (t) => 0.0011 * (1 - t) + 0.0001, (_t, out) => out.copy(NIB), 0.6, 5, 6);
  // on its side, nut toward her and tipped a little up out of the litter
  return settle(turned(join([nut, cup, stem, nib]), 0, 0.5, Math.PI / 2 - 0.22));
}

/**
 * A fern frond, about 35 cm: an arching rachis, a bare stipe, and some twenty pairs of lobed pinnae that lengthen and
 * then taper to the tip, each creased along its midrib and drooping a little.
 */
export function frondGeometry(): THREE.BufferGeometry {
  const LENGTH = 0.35;
  const PAIRS = 21;
  const LOBES = 8;
  const rachis = (t: number, out: THREE.Vector3) => out.set(LENGTH * (t - 0.5), 0.05 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.04)), 0.9), 0.012 * Math.sin(t * 5));
  const STIPE = hex(0x5b4a2a);
  const RIB = hex(0x8aa35c);
  const BLADE = hex(0x4c7a2c);
  const YOUNG = hex(0x86a84a);
  const SHADE = hex(0x2f5a22);
  const parts = [stalk(rachis, (t) => 0.0021 * (1 - t) + 0.0004, (t, out) => out.copy(STIPE).lerp(RIB, smooth(0.08, 0.3, t)), 0.6, 60)];
  const rand = mulberry32(23);
  const base = new THREE.Vector3();
  const along = new THREE.Vector3();
  const out2 = new THREE.Vector3();
  const pinna = (t: number, side: number, length: number, last: boolean) => {
    rachis(t, base);
    rachis(Math.min(1, t + 0.02), along);
    along.sub(base).normalize();
    out2.crossVectors(along, Y).normalize().multiplyScalar(side);
    const lift = new THREE.Vector3().crossVectors(out2, along).multiplyScalar(side);
    // pinnae stand out from the rachis low on the frond and sweep toward the tip higher up
    const sweep = last ? 0 : THREE.MathUtils.lerp(1.2, 0.72, t) + (rand() - 0.5) * 0.1;
    const dir = along.clone().multiplyScalar(Math.cos(sweep)).addScaledVector(out2, Math.sin(sweep));
    const edge = new THREE.Vector3().crossVectors(lift, dir).normalize();
    const droop = 0.2 + rand() * 0.15;
    const from = base.clone();
    const tone = 0.9 + rand() * 0.2;
    return sheet(3, LOBES * 6 + 1, false, (u, v, o) => {
      const across = u * 2 - 1;
      // rounded lobes cut by narrow sinuses, shrinking to a point
      const lobe = 1 - 0.55 * Math.pow(Math.abs(Math.cos(Math.PI * LOBES * v)), 5);
      const half = length * 0.15 * Math.pow(1 - v, 0.75) * smooth(0, 0.04, v) * lobe + 0.0004;
      o.p
        .copy(from)
        .addScaledVector(dir, length * v + Math.abs(across) * half * 0.55)
        .addScaledVector(edge, across * half)
        .addScaledVector(lift, Math.abs(across) * half * 0.35 - length * droop * v * v + 0.0015);
      o.c.copy(BLADE).lerp(RIB, (1 - Math.abs(across)) * 0.55).lerp(YOUNG, smooth(0.55, 1, t) * 0.5 + v * 0.15).lerp(SHADE, Math.abs(across) * (1 - lobe) * 1.2).multiplyScalar(tone);
      o.rough = 0.7;
    });
  };
  for (let i = 0; i < PAIRS; i++) {
    const t = 0.17 + (0.79 * i) / (PAIRS - 1);
    const k = i / (PAIRS - 1);
    // lanceolate: short at the base, longest a third of the way up, then drawing to a point
    const length = 0.055 * (k < 0.3 ? THREE.MathUtils.lerp(0.5, 1, smooth(0, 0.3, k)) : Math.pow(1 - (k - 0.3) / 0.7, 0.85) * 0.94 + 0.06);
    parts.push(pinna(t, 1, length, false), pinna(t + 0.012, -1, length * (0.94 + rand() * 0.1), false));
  }
  parts.push(pinna(0.965, 1, 0.014, true));
  return settle(join(parts));
}

/**
 * A creek stone that fits a palm: flattened and worn round by water, slate grey with warmer patches and a band of
 * white quartz running through it.
 */
export function stoneGeometry(): THREE.BufferGeometry {
  const SLATE = hex(0x5d676c);
  const WARM = hex(0x7b7265);
  const DEEP = hex(0x444d52);
  const QUARTZ = hex(0xece8dc);
  const dir = new THREE.Vector3();
  const band = new THREE.Vector3(0.82, 0.3, 0.48).normalize();
  const geo = sheet(104, 60, true, (u, v, out) => {
    const polar = v * Math.PI;
    dir.set(Math.sin(polar) * Math.cos(u * TAU), Math.cos(polar), -Math.sin(polar) * Math.sin(u * TAU));
    // worn, not turned on a lathe: one end heavier, faint flats and hollows
    const worn = 1 + 0.1 * Math.sin(dir.x * 2.1 + 0.6) + 0.08 * Math.sin(dir.z * 2.9 + dir.y * 1.7 + 2) + 0.05 * Math.sin(dir.x * 4.3 - dir.z * 3.1) + 0.03 * Math.sin(dir.x * 7 + dir.z * 6 + dir.y * 5);
    // a pebble's rim is fuller than an ellipsoid's
    const flat = Math.sign(dir.y) * Math.pow(Math.abs(dir.y), 1.25);
    out.p.set(dir.x * 0.051 * (1 + 0.1 * dir.x), flat * 0.02, dir.z * 0.037).multiplyScalar(worn);
    const across = dir.dot(band) + 0.05 * Math.sin(dir.y * 6 + dir.z * 4);
    const vein = Math.max(1 - smooth(0.05, 0.11, Math.abs(across - 0.12)), (1 - smooth(0.0, 0.06, Math.abs(across + 0.3))) * 0.6);
    const patch = 0.5 + 0.5 * Math.sin(dir.x * 3.3 + dir.z * 2.2 + 1) * Math.sin(dir.z * 4.1 - dir.y * 2 + 0.3);
    out.c.copy(SLATE).lerp(WARM, patch * 0.5).lerp(DEEP, (1 - patch) * 0.4).lerp(QUARTZ, vein);
    out.rough = THREE.MathUtils.lerp(0.82, 0.6, vein);
  });
  return settle(turned(geo, 0.06, 0.4, -0.05));
}

const THROAT = new THREE.Color().setRGB(0.6, 0.2, 0.4);
const PETAL = new THREE.Color().setRGB(0.86, 0.43, 0.63);
const PETAL_TIP = new THREE.Color().setRGB(0.96, 0.68, 0.81);

/** one Catawba flower, opening along +Y: a five-lobed funnel with a freckled upper lobe, stamens and a long style */
function floret(rand: () => number, size: number): THREE.BufferGeometry {
  const RADIUS = 0.024 * size;
  const DEPTH = 0.026 * size;
  const turn = rand() * TAU;
  const FRECKLE = hex(0x7a5a1e);
  const FILAMENT = hex(0xf3d3e2);
  const ANTHER = hex(0x9a6a48);
  const GREEN = hex(0x6f8a45);
  const lobeAt = (angle: number) => Math.pow(Math.abs(Math.cos(2.5 * (angle - turn))), 0.32);
  const corolla = revolved(
    90,
    18,
    (angle, v, out) => {
      const lobe = lobeAt(angle);
      // fused below, cut into five lobes above; the lobes spread flat and their tips turn back
      out.r = (0.0035 * size + (RADIUS - 0.0035 * size) * Math.pow(v, 1.35)) * (1 - 0.5 * smooth(0.3, 1, v) * (1 - lobe));
      out.y = DEPTH * Math.pow(Math.sin((Math.PI / 2) * v), 0.8) - 0.006 * size * v ** 4 + 0.0016 * size * Math.sin(angle * 15 + turn * 3) * v * v * lobe;
    },
    (angle, v, out) => {
      const lobe = lobeAt(angle);
      out.c.copy(THROAT).lerp(PETAL, smooth(0.15, 0.6, v)).lerp(PETAL_TIP, smooth(0.6, 1, v) * (0.25 + 0.3 * lobe));
      // a deeper line down the middle of each lobe
      out.c.lerp(THROAT, Math.pow(lobe, 14) * 0.22 * (1 - v));
      // the upper lobe carries the flower's freckles
      const upper = Math.cos(angle - turn) > 0.86 && v > 0.32 && v < 0.74;
      if (upper && Math.sin(angle * 61) * Math.sin(v * 83 + angle * 17) > 0.45) out.c.lerp(FRECKLE, 0.7);
      out.rough = 0.62;
    },
  );
  const parts = [corolla];
  for (let i = 0; i < 8; i++) {
    const style = i === 7;
    const a = turn + Math.PI + (style ? 0 : (i - 3) * 0.42);
    const reach = RADIUS * (style ? 0.8 : 0.42 + rand() * 0.22);
    const height = DEPTH * (style ? 1.45 : 1 + rand() * 0.25);
    // they lie along the lower lobes and curve up at their ends
    const path = (t: number, out: THREE.Vector3) => out.set(Math.cos(a) * reach * t, 0.003 * size + height * (0.55 * t + 0.45 * t * t * t), Math.sin(a) * reach * t);
    parts.push(stalk(path, () => 0.00045 * size, (_t, out) => out.copy(FILAMENT), 0.6, 9, 5));
    const tip = new THREE.Vector3();
    path(1, tip);
    parts.push(
      sheet(8, 6, true, (u, v, out) => {
        const r = (style ? 0.0011 : 0.0015) * size;
        out.p.set(Math.sin(v * Math.PI) * Math.cos(u * TAU) * r, Math.cos(v * Math.PI) * r * 0.7, Math.sin(v * Math.PI) * Math.sin(u * TAU) * r * 1.5).add(tip);
        out.c.copy(style ? THROAT : ANTHER);
        out.rough = 0.7;
      }),
    );
  }
  parts.push(stalk((t, out) => out.set(0, -0.02 * size * (1 - t), 0), (t) => (0.001 + 0.0012 * t) * size, (_t, out) => out.copy(GREEN), 0.7, 5, 6));
  return join(parts);
}

/** a leathery evergreen rhododendron leaf lying along +X from the origin */
function rhododendronLeaf(length: number, tone: number): THREE.BufferGeometry {
  const TOP = hex(0x2f4d27).multiplyScalar(tone);
  const RIB = hex(0x7d9450);
  return sheet(7, 16, false, (u, v, out) => {
    const across = u * 2 - 1;
    const half = length * 0.19 * Math.pow(Math.sin(Math.PI * Math.pow(v, 0.8)), 0.7);
    // rolled edges and a tip that turns down, as the real leaf holds itself
    out.p.set(length * v, -0.16 * length * v * v - across * across * half * 0.4 + 0.002 * Math.abs(across), across * half);
    out.c.copy(TOP).lerp(RIB, Math.pow(1 - Math.abs(across), 6) * 0.6);
    out.rough = 0.34;
  });
}

/**
 * A sprig of Catawba rhododendron, about 10 cm across: six open flowers in a small truss over a whorl of leaves on a
 * woody stem, lying as it fell with the flowers turned up.
 */
export function bloomGeometry(): THREE.BufferGeometry {
  const rand = mulberry32(31);
  const WOOD = hex(0x5a4632);
  const parts: THREE.BufferGeometry[] = [];
  const heart = new THREE.Vector3(0, 0.03, 0);
  const face = (polar: number, around: number, size: number) => {
    const axis = new THREE.Vector3(Math.sin(polar) * Math.cos(around), Math.cos(polar), Math.sin(polar) * Math.sin(around));
    const geo = floret(rand, size);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, axis));
    parts.push(geo.translate(heart.x + axis.x * 0.02 * size, heart.y + axis.y * 0.02 * size, heart.z + axis.z * 0.02 * size));
  };
  face(0.12, 0.4, 1);
  for (let k = 0; k < 5; k++) face(1.02 + rand() * 0.14, (k / 5) * TAU + rand() * 0.3, 0.88 + rand() * 0.14);
  for (let k = 0; k < 5; k++) {
    const leaf = rhododendronLeaf(0.044 + rand() * 0.01, 0.85 + rand() * 0.3);
    parts.push(turned(leaf, 0, (k / 5) * TAU + rand() * 0.7, -0.1 + rand() * 0.45, new THREE.Vector3(0, 0.012, 0)));
  }
  parts.push(stalk((t, out) => out.set(0.004 * t * t, 0.034 - 0.05 * t, 0.006 * t), (t) => 0.0024 + 0.0006 * t, (_t, out) => out.copy(WOOD), 0.85, 8));
  // lying on its side with the flowers turned up toward whoever finds it
  return settle(turned(join(parts), 0.75, 0, 0));
}

type Look = { thin: boolean; speckle: number; barbs: boolean; petals?: boolean };
type Kind = {
  geometry: () => THREE.BufferGeometry;
  look: Look;
  /** how it sits in her palm, in the hand anchor's frame (+Y out of the palm, +Z along the fingers); rotation is applied X, then Z, then Y */
  held: { position: readonly [number, number, number]; rotation: readonly [number, number, number] };
  /** how far above the ground its glow sits (m) */
  glowLift: number;
};

const KINDS: Record<GroveObjectKind, Kind> = {
  feather: { geometry: featherGeometry, look: { thin: true, speckle: 0, barbs: true }, held: { position: [-0.023, 0.075, 0.032], rotation: [0, -2.2, 1.1] }, glowLift: 0.12 },
  acorn: { geometry: acornGeometry, look: { thin: false, speckle: 0.05, barbs: false }, held: { position: [0, -0.014, 0], rotation: [0, 1.2, 0] }, glowLift: 0.1 },
  frond: { geometry: frondGeometry, look: { thin: true, speckle: 0, barbs: false }, held: { position: [-0.058, 0.153, -0.025], rotation: [-Math.PI / 2, 2.74, 1.2] }, glowLift: 0.14 },
  stone: { geometry: stoneGeometry, look: { thin: false, speckle: 0.16, barbs: false }, held: { position: [0, -0.012, 0], rotation: [0, 0.6, 0] }, glowLift: 0.1 },
  bloom: { geometry: bloomGeometry, look: { thin: true, speckle: 0, barbs: false, petals: true }, held: { position: [0, -0.012, 0.01], rotation: [0, Math.PI, 0] }, glowLift: 0.12 },
};

/** vertex paint, drained by the Hollowing as plants are, with a thin ember edge so the thing reads as worth finding */
function groveMaterial(world: WorldState, { thin, speckle, barbs, petals }: Look): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ side: thin ? THREE.DoubleSide : THREE.FrontSide });
  let paint = attribute('color', 'vec3') as unknown as Vec3Node;
  if (speckle > 0) paint = paint.mul(mx_noise_float(positionLocal.mul(520)).mul(speckle).add(1)) as unknown as Vec3Node;
  // the barbs of a vane, finer than the mesh could carry
  if (barbs) paint = paint.mul(sin(attribute('grain', 'float').mul(TAU)).mul(0.09).add(0.95)) as unknown as Vec3Node;
  const living = hollowed(paint, world);
  m.colorNode = living;
  m.roughnessNode = attribute('rough', 'float');
  const edge = pow(saturate(dot(normalView, positionView.normalize().negate())).oneMinus(), 2.5);
  const ember = vec3(EMBER.r, EMBER.g, EMBER.b).mul(edge).mul(0.22);
  // petals carry a little of the day's light in their own colour (as the thickets' trusses do); leaves let it through
  const lit = petals ? living.mul(SUNLIGHT.leafGlow.mul(1.1).add(0.03)) : glowThrough(living);
  m.emissiveNode = thin ? lit.add(ember) : ember;
  return m;
}

/** build one of the five as a mesh at true scale, resting on y = 0 (captures, and anything that wants just one) */
export function buildGroveObject(kind: GroveObjectKind, world: WorldState): THREE.Mesh {
  const mesh = new THREE.Mesh(KINDS[kind].geometry(), groveMaterial(world, KINDS[kind].look));
  mesh.name = `grove-${kind}`;
  mesh.castShadow = true;
  return mesh;
}

type State = 'hidden' | 'lying' | 'carried' | 'set';
type Item = { kind: GroveObjectKind; mesh: THREE.Mesh; state: State; glow: number; wantGlow: number };

/** on the ground they are shown nearly twice as large, so the follow camera can tell a feather from a frond; in her hand they are true size */
const LYING_SCALE = 1.8;
const GLOW_SIZE = 0.8;
const CARRIED_LIGHT = 0.35;
/** m toward the camera */
const GLOW_DEPTH_BIAS = 0.3;
const GLOW: Record<State, number> = { hidden: 0, lying: 1, carried: 0.5, set: 0 };
/** the right answer, shown to her after two refusals: its glow larger and brighter than the others' */
const BECKON_GLOW = 2.2;
const SHIVER_SECONDS = 0.6;
const QUAD = [[0, 0], [1, 0], [1, 1], [0, 1]] as const;
const scratch = new THREE.Vector3();

export class GroveObjects {
  /** add to the scene once: everything lying or set down lives here, in world coordinates */
  readonly group = new THREE.Group();
  /** the light a carried object throws on her and the ground; add it to the scene if wanted */
  readonly light = new THREE.PointLight(0xf2c46d, 0, 3, 1.6);
  private readonly items: Item[];
  private readonly glows: THREE.Mesh;
  private readonly glowAt: THREE.BufferAttribute;
  private readonly glowLevel: THREE.BufferAttribute;
  private beckoned: GroveObjectKind | null = null;
  /** seconds left of the carried one's shiver as a tree refuses it */
  private shiver = 0;

  constructor(world: WorldState) {
    this.group.name = 'grove-objects';
    this.items = GROVE_OBJECT_KINDS.map((kind) => {
      const mesh = buildGroveObject(kind, world);
      mesh.visible = false;
      this.group.add(mesh);
      return { kind, mesh, state: 'hidden', glow: 0, wantGlow: 0 };
    });
    // all five glows are one mesh: a quad each, turned to the camera in the vertex stage
    const count = this.items.length;
    const geometry = new THREE.BufferGeometry();
    this.glowAt = new THREE.BufferAttribute(new Float32Array(count * 12), 3);
    this.glowLevel = new THREE.BufferAttribute(new Float32Array(count * 8), 2);
    const corners = new Float32Array(count * 8);
    const index: number[] = [];
    for (let i = 0; i < count; i++) {
      QUAD.forEach(([x, y], k) => {
        corners.set([x, y], (i * 4 + k) * 2);
        this.glowLevel.setXY(i * 4 + k, 0, i * 1.7);
      });
      index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    }
    geometry.setAttribute('position', this.glowAt);
    geometry.setAttribute('uv', new THREE.BufferAttribute(corners, 2));
    geometry.setAttribute('glow', this.glowLevel);
    geometry.setIndex(index);
    const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const level = attribute('glow', 'vec2');
    const breath = sin(time.mul(1.8).add(level.y)).mul(0.14).add(1);
    const corner = uv().sub(0.5).mul(level.x.min(BECKON_GLOW).mul(breath).mul(GLOW_SIZE));
    const centre = modelViewMatrix.mul(vec4(positionLocal, 1));
    const flat = cameraProjectionMatrix.mul(centre.add(vec4(corner, 0, 0)));
    // tested for depth as if it stood a little nearer, so the ground it rests on does not cut a line through it
    const nearer = cameraProjectionMatrix.mul(centre.add(vec4(corner, GLOW_DEPTH_BIAS, 0)));
    material.vertexNode = vec4(flat.xy, nearer.z.div(nearer.w).mul(flat.w), flat.w);
    const soft = uv().sub(0.5).length().mul(2).oneMinus().clamp(0, 1);
    // it calls from across the clearing and thins as she comes close, so the thing itself is what she sees
    const far = smoothstep(0.7, 3, centre.z.negate()).mul(0.7).add(0.3);
    material.colorNode = vec3(0.95, 0.77, 0.43);
    material.opacityNode = soft.mul(soft).mul(level.x).mul(far).mul(0.42);
    this.glows = new THREE.Mesh(geometry, material);
    this.glows.name = 'grove-object-glows';
    this.glows.frustumCulled = false;
    this.glows.renderOrder = 2;
    this.group.add(this.glows);
  }

  /**
   * Lay the objects on the forest floor, each glowing softly. Points are ground points (y is the earth there); a
   * kind left out stays hidden, and null takes everything away.
   */
  lay(places: GroveObjectPlaces | null) {
    this.items.forEach((item, i) => {
      const at = places?.[item.kind];
      if (at) this.park(item, 'lying', at, i * 2.4 + 0.7);
      else this.park(item, 'hidden');
    });
  }

  /** rest one on the ground again, glowing (put back where it lay) */
  lie(kind: GroveObjectKind, at: Point, yaw = 0) {
    this.park(this.item(kind), 'lying', at, yaw);
  }

  /** the right answer glows larger and brighter where it lies, or none does */
  beckon(kind: GroveObjectKind | null) {
    this.beckoned = kind;
    for (const item of this.items) if (item.state === 'lying') item.wantGlow = item.kind === kind ? BECKON_GLOW : GLOW.lying;
  }

  /** a tree will not take what she holds: it shivers in her hand */
  refuse() {
    this.shiver = SHIVER_SECONDS;
  }

  /** take one out of the world (lifted and not shown, or given away) */
  hide(kind: GroveObjectKind) {
    this.park(this.item(kind), 'hidden');
  }

  /** show one carried: it rides on `hand` (the Player's `handAnchor`) until it is set down, laid again or hidden */
  carry(kind: GroveObjectKind, hand: THREE.Object3D) {
    const item = this.item(kind);
    const { position, rotation } = KINDS[kind].held;
    item.state = 'carried';
    item.wantGlow = GLOW.carried;
    hand.add(item.mesh);
    item.mesh.visible = true;
    item.mesh.position.set(...position);
    item.mesh.rotation.set(...rotation, 'YZX');
    item.mesh.scale.setScalar(1);
  }

  /** rest one at a ground point with no glow: answered, or put back where it will not call to her again */
  setDown(kind: GroveObjectKind, at: Point, yaw = 0) {
    this.park(this.item(kind), 'set', at, yaw);
  }

  isLying(kind: GroveObjectKind): boolean {
    return this.item(kind).state === 'lying';
  }

  /** where one is now, in world space (null while hidden) */
  positionOf(kind: GroveObjectKind, out: THREE.Vector3): THREE.Vector3 | null {
    const item = this.item(kind);
    return item.state === 'hidden' ? null : item.mesh.getWorldPosition(out);
  }

  /** each thing on the ground is drawn only within `metres` of the camera: they lie the valley's length apart */
  cull(camera: THREE.Vector3, metres: number) {
    let any = false;
    for (const item of this.items) {
      if (item.state === 'hidden') continue;
      const { x, z } = item.mesh.position;
      const near = item.state === 'carried' || (camera.x - x) ** 2 + (camera.z - z) ** 2 < metres * metres;
      item.mesh.visible = near;
      any ||= near;
    }
    this.glows.visible = any;
  }

  update(dt: number) {
    let held: Item | null = null;
    const ease = 1 - Math.exp(-dt * 5);
    this.shiver = Math.max(0, this.shiver - dt);
    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i]!;
      if (item.state === 'carried') held = item;
      else if (Math.abs(item.wantGlow - item.glow) < 1e-3) continue;
      item.glow += (item.wantGlow - item.glow) * ease;
      this.placeGlow(i, item);
    }
    if (held) {
      const [rx, ry, rz] = KINDS[held.kind].held.rotation;
      held.mesh.rotation.set(rx, ry, rz + Math.sin(this.shiver * 48) * 0.25 * (this.shiver / SHIVER_SECONDS), 'YZX');
    }
    this.light.intensity += ((held ? CARRIED_LIGHT : 0) - this.light.intensity) * ease;
    // a hand's width above it: a light inside her palm would burn the hand white
    if (held) held.mesh.getWorldPosition(this.light.position).y += 0.22;
  }

  dispose() {
    for (const item of this.items) {
      item.mesh.removeFromParent();
      item.mesh.geometry.dispose();
      (item.mesh.material as THREE.Material).dispose();
    }
    this.glows.geometry.dispose();
    (this.glows.material as THREE.Material).dispose();
    this.group.removeFromParent();
    this.light.removeFromParent();
    this.light.dispose();
  }

  private item(kind: GroveObjectKind): Item {
    const item = this.items.find((it) => it.kind === kind);
    if (!item) throw new Error(`no grove object "${kind}"`);
    return item;
  }

  /** back into the group (out of her hand), resting at a ground point */
  private park(item: Item, state: Exclude<State, 'carried'>, at?: Point, yaw = 0) {
    item.state = state;
    item.wantGlow = state === 'lying' && item.kind === this.beckoned ? BECKON_GLOW : GLOW[state];
    item.mesh.visible = state !== 'hidden';
    if (item.mesh.parent !== this.group) this.group.add(item.mesh);
    if (at) {
      item.mesh.position.set(at.x, at.y, at.z);
      item.mesh.rotation.set(0, yaw, 0, 'XYZ');
      item.mesh.scale.setScalar(LYING_SCALE);
    }
    if (state === 'hidden') item.glow = 0;
    this.placeGlow(this.items.indexOf(item), item);
  }

  private placeGlow(i: number, item: Item) {
    this.group.worldToLocal(item.mesh.getWorldPosition(scratch));
    scratch.y += item.state === 'carried' ? 0.03 : KINDS[item.kind].glowLift * LYING_SCALE;
    for (let k = 0; k < 4; k++) {
      this.glowAt.setXYZ(i * 4 + k, scratch.x, scratch.y, scratch.z);
      this.glowLevel.setX(i * 4 + k, item.glow);
    }
    this.glowAt.needsUpdate = true;
    this.glowLevel.needsUpdate = true;
  }
}
