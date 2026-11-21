/**
 * The keeper's ledge (SCOPE_PLAN §4): a shelf of the falls' own rock with the den on its flat, mossy top, about 3 m
 * above the ground in front of it. Its shape is `denLedgeDistance` in layout.ts; the mesh and the ground she stands on
 * are both cut from that one outline, so what she sees is what holds her. Too tall to walk or hop up; she rises to it.
 *
 * It should read as rock that has always been there: the face is laid in three beds of stone, each jutting at its top
 * and undercut below, broken into blocks with cracks between them; the lip is chipped; moss sits on every shelf and
 * hangs a little way over the edge; the stone is dark and wet toward the falls; a few roots come over the lip and
 * down the face. The boulders and ferns at its foot and along its top are `ledgeDressing` (laid with the valley).
 */
import * as THREE from 'three/webgpu';
import { abs, attribute, mix, mx_noise_float, normalWorld, positionWorld, pow, smoothstep, texture, vec3, vec4 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Assets } from '../../core/assets';
import { mulberry32 } from '../../core/random';
import type { FloatNode, Vec3Node } from '../../core/tsl';
import { hollowed } from '../../veg/materials';
import type { Heightfield } from '../Heightfield';
import type { Standable, TopMap } from '../Standables';
import type { WorldState } from '../WorldState';
import { creekDistance, creekX, DEN, DEN_CAVE, DEN_LEDGE, denLedgeDistance, ledgeRimRadius, VALLEY } from './layout';

const AROUND = 168;
/** top rings, as shares of the way from the middle to the rim */
const RINGS = [0, 0.3, 0.55, 0.75, 0.88, 0.96];
/** rows down the face, rim to buried foot: enough that each bed's shelf and undercut stay crisp */
const ROWS = 40;
/** the foot goes this far below the ground, so no gap shows on a slope (m) */
const BURY = 0.7;
const TILE_METRES = 2.6;
const MAP_CELLS = 56;
/** where each bed of stone begins, as shares of the face from lip to foot */
const BEDS = [0, 0.27, 0.58, 1] as const;
/** how wide a block of stone is along the face (m), give or take a third */
const BLOCK_METRES = 1.7;
/** the deepest the face ever sets back from the outline she collides with (m) */
const DEEPEST = 0.8;
const ROOTS = 7;
/** the foot of the falls, where the spray is heaviest */
const FALLS = { x: creekX(DEN_CAVE.lipZ), z: DEN_CAVE.lipZ };

/** a fixed 0..1 for a block of stone in a bed */
const hash = (block: number, bed: number) => {
  const s = Math.sin(block * 127.1 + bed * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

type RimPoint = { a: number; r: number; s: number };

/**
 * How far the face sets back from the outline at a point (m): `s` is how far along the rim (m), `t` how far down the
 * face (0 at the lip, 1 at the buried foot). Each bed juts at its top and is undercut toward its bottom; each block
 * sits a little in or out of its neighbours, and its bed lines wander. It is never negative, so she never walks into rock.
 */
function faceRecess(s: number, t: number): { recess: number; bed: number; under: number; joint: number } {
  const along = (bed: number) => s / BLOCK_METRES + hash(bed, 7) * 3 + Math.sin(s * 0.37 + bed) * 0.45;
  const blockAt = (bed: number) => Math.floor(along(bed));
  // where a bed line lies under this block: it wanders block to block, and now and then a block runs through it
  const lineAt = (line: number) => {
    const h = hash(blockAt(line), line + 5);
    return h < 0.22 ? null : BEDS[line]! + (h - 0.6) * 0.22 + Math.sin(s * 0.9 + line * 2) * 0.03;
  };
  let from = 0;
  let to = 1;
  let bed = 0;
  for (let line = 1; line < BEDS.length - 1; line++) {
    const y = lineAt(line);
    if (y === null) continue;
    if (t >= y) {
      from = y;
      bed = line;
    } else {
      to = y;
      break;
    }
  }
  const block = blockAt(bed);
  const u = Math.min(1, Math.max(0, (t - from) / Math.max(0.05, to - from)));
  const under = Math.pow(u, 1.7);
  const set = hash(block, bed + 11) * 0.34 + bed * 0.05;
  // a cracked joint between two blocks: a narrow groove
  const f = along(bed) - block;
  const joint = 1 - THREE.MathUtils.smoothstep(Math.min(f, 1 - f), 0, 0.07);
  const grain = Math.sin(s * 3.1 + t * 17) * 0.03 + Math.sin(s * 7.7 - t * 9) * 0.02;
  return { recess: Math.min(DEEPEST, Math.max(0.03, 0.05 + set + under * 0.32 + joint * 0.12 + grain)), bed, under, joint };
}

/** 0..1: how wet the stone is here, from the spray of the falls and the creek beside it */
function wetness(x: number, z: number, t: number): number {
  const spray = 1 - THREE.MathUtils.smoothstep(Math.hypot(x - FALLS.x, z - FALLS.z), 5, 15);
  const splash = (1 - THREE.MathUtils.smoothstep(creekDistance(x, z), 1.5, 5)) * (0.4 + 0.6 * t);
  return Math.min(1, Math.max(spray, splash));
}

/** `material`: the valley's mossy rock, which the cave over the shelf is made of too */
export type DenLedge = { mesh: THREE.Mesh; standable: Standable; top: number; material: THREE.MeshStandardNodeMaterial };

export async function buildDenLedge(heightfield: Heightfield, assets: Assets, world: WorldState): Promise<DenLedge> {
  const top = heightfield.heightAt(DEN.x, DEN.z) + DEN_LEDGE.rise;
  const cx = DEN_LEDGE.x;
  const cz = DEN_LEDGE.z;
  const positions: number[] = [];
  /** per vertex: ambient shade (1 open, less in undercuts), wetness, moss hanging over the lip, root */
  const rock: number[] = [];
  const index: number[] = [];
  let along = 0;
  const rim: RimPoint[] = [];
  for (let i = 0; i < AROUND; i++) {
    const a = (i / AROUND) * Math.PI * 2;
    const r = ledgeRimRadius(a);
    const prev = rim[i - 1];
    if (prev) along += Math.hypot(Math.cos(a) * r - Math.cos(prev.a) * prev.r, Math.sin(a) * r - Math.sin(prev.a) * prev.r);
    rim.push({ a, r, s: along });
  }
  // the top: a centre point, then rings out to the rim, gently uneven
  positions.push(cx, top + 0.03, cz);
  rock.push(1, wetness(cx, cz, 0), 0, 0);
  for (const share of RINGS) {
    for (const { a, r } of rim) {
      const x = cx + Math.cos(a) * r * share;
      const z = cz + Math.sin(a) * r * share;
      // a hand of unevenness, worn hollows and swells, less toward the lip so the rim stays where she lands
      positions.push(x, top + (Math.sin(x * 1.7) * Math.sin(z * 1.3) * 0.035 + Math.sin(x * 0.6 + z * 0.9) * 0.03) * (1 - share * 0.6), z);
      rock.push(1, wetness(x, z, 0), 0, 0);
    }
  }
  // the face: from a chipped, rounded lip down to below the ground, bed by bed
  const facePoint = (p: RimPoint, t: number, out = 0) => {
    const { recess } = faceRecess(p.s, t);
    const lip = t === 0 ? 0.07 : recess;
    const d = p.r - lip + out;
    const x = cx + Math.cos(p.a) * d;
    const z = cz + Math.sin(p.a) * d;
    const ground = heightfield.heightAt(x, z) - BURY;
    // the lip is chipped: some blocks have lost a hand of stone off their top edge
    const chip = t === 0 ? Math.max(0, hash(Math.floor(p.s / BLOCK_METRES), 3) - 0.4) * 0.3 : 0;
    const y = top - 0.1 - chip + (ground - top + 0.1) * t;
    return new THREE.Vector3(x, y, z);
  };
  for (let k = 0; k <= ROWS; k++) {
    const t = k / ROWS;
    for (const p of rim) {
      const v = facePoint(p, t);
      positions.push(v.x, v.y, v.z);
      const { under, joint } = faceRecess(p.s, t);
      rock.push((1 - 0.5 * under) * (1 - 0.45 * joint), wetness(v.x, v.z, t), 1 - THREE.MathUtils.smoothstep(t, 0.02, 0.2), 0);
    }
  }
  const ring = (row: number) => 1 + row * AROUND;
  for (let i = 0; i < AROUND; i++) {
    const j = (i + 1) % AROUND;
    index.push(0, ring(0) + j, ring(0) + i);
  }
  const rows = RINGS.length + ROWS + 1;
  for (let row = 0; row < rows - 1; row++) {
    for (let i = 0; i < AROUND; i++) {
      const j = (i + 1) % AROUND;
      const a = ring(row) + i;
      const b = ring(row) + j;
      const c = ring(row + 1) + i;
      const d = ring(row + 1) + j;
      index.push(a, b, c, b, d, c);
    }
  }
  const face = new THREE.BufferGeometry();
  face.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  face.setAttribute('rock', new THREE.Float32BufferAttribute(rock, 4));
  face.setIndex(index);
  face.computeVertexNormals();

  const geometry = mergeGeometries([face, ...roots(rim, facePoint, top)]);
  if (!geometry) throw new Error('buildDenLedge: the roots did not merge with the rock');
  const material = await ledgeMaterial(assets, world);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'den-ledge';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, standable: ledgeStandable(top), top, material };
}

/**
 * A few roots from the top, over the lip and down the face, hugging it: on the sides away from the falls, where
 * something could grow. Each is a tapering tube, marked as root for the material.
 */
function roots(rim: RimPoint[], facePoint: (p: RimPoint, t: number, out?: number) => THREE.Vector3, top: number): THREE.BufferGeometry[] {
  const rand = mulberry32(31);
  const out: THREE.BufferGeometry[] = [];
  for (let n = 0; n < ROOTS * 4 && out.length < ROOTS; n++) {
    const p = rim[Math.floor(rand() * rim.length)]!;
    const lip = facePoint(p, 0);
    if (wetness(lip.x, lip.z, 0) > 0.3) continue;
    const inward = new THREE.Vector3(DEN_LEDGE.x - lip.x, 0, DEN_LEDGE.z - lip.z).normalize();
    const reach = 0.25 + rand() * 0.3;
    const points = [lip.clone().addScaledVector(inward, 0.9 + rand() * 0.6).setY(top + 0.02), lip.clone().addScaledVector(inward, 0.15).setY(top + 0.01), lip.clone().setY(lip.y + 0.02)];
    const drift = (rand() - 0.5) * 0.6;
    for (const t of [0.06, 0.12, 0.2, 0.28].filter((t) => t < reach)) {
      const q = rim[(rim.indexOf(p) + Math.round(drift * t * 20) + rim.length) % rim.length]!;
      points.push(facePoint(q, t, -0.01));
    }
    const curve = new THREE.CatmullRomCurve3(points);
    const thick = 0.035 + rand() * 0.03;
    const tube = new THREE.TubeGeometry(curve, 24, thick, 6, false);
    // taper toward the tip
    const pos = tube.attributes.position as THREE.BufferAttribute;
    const centres = curve.getSpacedPoints(24);
    for (let v = 0; v < pos.count; v++) {
      const seg = Math.floor(v / 7);
      const c = centres[Math.min(seg, centres.length - 1)]!;
      const k = 1 - (seg / 24) * 0.8;
      pos.setXYZ(v, c.x + (pos.getX(v) - c.x) * k, c.y + (pos.getY(v) - c.y) * k, c.z + (pos.getZ(v) - c.z) * k);
    }
    tube.deleteAttribute('uv');
    tube.computeVertexNormals();
    const rockAttr = new Float32Array(pos.count * 4);
    for (let v = 0; v < pos.count; v++) rockAttr.set([1, 0, 0, 1], v * 4);
    tube.setAttribute('rock', new THREE.BufferAttribute(rockAttr, 4));
    out.push(tube);
  }
  return out;
}

/** the flat top she stands on, from the same outline: the ledge's height inside it, nothing outside */
function ledgeStandable(top: number): Standable {
  const half = Math.max(DEN_LEDGE.halfX, DEN_LEDGE.halfZ) + 1;
  const heights = new Float32Array(MAP_CELLS * MAP_CELLS).fill(-Infinity);
  for (let j = 0; j < MAP_CELLS; j++) {
    for (let i = 0; i < MAP_CELLS; i++) {
      const x = DEN_LEDGE.x - half + ((i + 0.5) / MAP_CELLS) * half * 2;
      const z = DEN_LEDGE.z - half + ((j + 0.5) / MAP_CELLS) * half * 2;
      if (denLedgeDistance(x, z) < 0) heights[j * MAP_CELLS + i] = 0;
    }
  }
  const map: TopMap = { minX: -half, minZ: -half, sizeX: half * 2, sizeZ: half * 2, cells: MAP_CELLS, heights };
  return { x: DEN_LEDGE.x, z: DEN_LEDGE.z, baseY: top, rotY: 0, scaleXZ: 1, scaleY: 1, map };
}

/**
 * The valley's mossy rock, laid on from three sides by world position so it never stretches down the face: warm grey
 * stone with pale lichen, moss on whatever faces up and hanging over the lip, dark and glossy where the falls wet it,
 * shaded in the undercuts, and bark where a root runs.
 */
async function ledgeMaterial(assets: Assets, world: WorldState): Promise<THREE.MeshStandardNodeMaterial> {
  const diff = await assets.loadTexture('/assets/tex/ground/mossy_rock_diff.jpg', { color: true, repeat: 1 });
  const data = attribute('rock', 'vec4') as unknown as ReturnType<typeof vec4>;
  const shade = data.x as unknown as FloatNode;
  const wet = data.y as unknown as FloatNode;
  const drape = data.z as unknown as FloatNode;
  const root = data.w as unknown as FloatNode;
  const p = positionWorld.div(TILE_METRES);
  const w = pow(abs(normalWorld), vec3(4));
  const weights = w.div(w.x.add(w.y).add(w.z));
  const side = texture(diff, p.zy).rgb.mul(weights.x).add(texture(diff, p.xz).rgb.mul(weights.y)).add(texture(diff, p.xy).rgb.mul(weights.z));
  const lum = side.r.mul(0.3).add(side.g.mul(0.59)).add(side.b.mul(0.11));
  // warm grey stone, streaked darker where water has run down it, with pale lichen in patches
  const streak = mx_noise_float(vec3(positionWorld.x.mul(1.4), positionWorld.y.mul(0.15), positionWorld.z.mul(1.4))).mul(0.5).add(0.5);
  const lichen = smoothstep(0.35, 0.6, mx_noise_float(positionWorld.mul(0.9)));
  const stone = mix(side, vec3(lum), 0.55).mul(vec3(1.0, 0.95, 0.87)).mul(mix(0.62, 1.05, streak));
  const lichened = mix(stone, vec3(0.62, 0.6, 0.5).mul(lum.mul(0.6).add(0.45)), lichen.mul(0.35));
  // moss on every shelf, and in tongues hanging a little way down from the lip
  const tongues = smoothstep(0.1, 0.45, mx_noise_float(vec3(positionWorld.x.mul(2.2), positionWorld.y.mul(0.6), positionWorld.z.mul(2.2))).add(drape.mul(0.7)).sub(0.35));
  const moss = vec3(0.1, 0.17, 0.05).mul(lum.mul(1.3).add(0.45));
  // the top is not one carpet: moss in drifts with bare, lichened stone between, and on every shelf of the face
  const drifts = smoothstep(0.42, 0.62, mx_noise_float(vec3(positionWorld.x.mul(0.55), 0, positionWorld.z.mul(0.55))).mul(0.5).add(0.5).add(mx_noise_float(positionWorld.mul(2.1)).mul(0.12)));
  const mossy = smoothstep(0.5, 0.8, normalWorld.y).mul(drifts.mul(0.75).add(0.25)).max(drape.mul(tongues));
  const dry = mix(lichened, moss, mossy).mul(shade);
  const bark = vec3(0.2, 0.14, 0.09).mul(lum.mul(0.8).add(0.6));
  const colour = mix(mix(dry, dry.mul(0.55), wet), bark, root);
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92 });
  m.colorNode = hollowed(colour as unknown as Vec3Node, world) as unknown as Vec3Node;
  m.roughnessNode = mix(0.93, 0.38, wet.mul(mossy.oneMinus()));
  return m;
}
