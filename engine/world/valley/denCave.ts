/**
 * The keeper's cave (the author's story, chapter five: "Behind the curtain of water was the cave"). The terrain is
 * left as it is: the cave is rock built out from the cliff over the keeper's shelf. A roof reaches from the top of
 * the cliff to a lip in front of the shelf, and the creek runs over it and falls from that lip (creek.ts); a wall
 * comes down each side, a jamb narrows each side of the mouth, and a back wall hides where the hillside meets the
 * shelf. The measurements are `DEN_CAVE` in layout.ts; the rock is the shelf's own (denLedge.ts).
 */
import * as THREE from 'three/webgpu';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Circle } from '../Colliders';
import type { Heightfield } from '../Heightfield';
import { creekX, DEN, DEN_CAVE, DEN_LEDGE } from './layout';

/** rock is cut into vertices about this far apart (m): fine enough for its beds and blocks to show; coarser on the low tier */
export const ROCK_CELL = { fine: 0.5, coarse: 1 } as const;
const BED_METRES = 1.1;
const BLOCK_METRES = 1.9;
/** the furthest a face stands out from its block's box (m) */
const PROUD = 0.5;
/** the walls go this far below the lowest ground at their feet, so no gap shows (m) */
const BURY = 1.2;
/** how thick the walls' colliders are, and how far apart along a wall (m) */
const COLLIDER_RADIUS = 1.15;
const COLLIDER_STEP = 1.5;

/**
 * The shoulders of the outcrop, the same on each side: how far out from the cave's wall each begins and how wide it is
 * (m), how tall as a share of the roof's height above the ground, and how far back from the lip its front stands (m).
 */
const SHOULDERS = [
  { out: 0, wide: 3.6, tall: 0.86, front: 2.6 },
  { out: 3.2, wide: 3.8, tall: 0.62, front: 5.4 },
  { out: 6.6, wide: 4.2, tall: 0.36, front: 8.6 },
] as const;

const hash = (a: number, b: number, c = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

/**
 * How far the rock stands out at a point (m, never negative): beds of stone a stride thick, each broken into blocks
 * that sit a little in or out of their neighbours, with a slow swell over the whole face so no edge is ruled.
 */
function proud(p: THREE.Vector3, seed: number): number {
  const bed = Math.floor(p.y / BED_METRES + Math.sin(p.x * 0.21 + p.z * 0.17 + seed) * 0.35);
  const along = (p.x + p.z * 0.8) / BLOCK_METRES + hash(bed, seed) * 5;
  const block = hash(Math.floor(along), bed, seed);
  // a dark joint between blocks and between beds
  const inBlock = along - Math.floor(along);
  const inBed = p.y / BED_METRES + Math.sin(p.x * 0.21 + p.z * 0.17 + seed) * 0.35 - bed;
  const joint = Math.min(1, Math.min(inBlock, 1 - inBlock) * 7) * Math.min(1, Math.min(inBed, 1 - inBed) * 6);
  const swell = Math.sin(p.x * 0.45 + seed) * Math.sin(p.z * 0.4 + seed * 1.7) * 0.5 + 0.5;
  return PROUD * (0.25 + 0.5 * block + 0.25 * swell) * (0.35 + 0.65 * joint);
}

export type RockLook = {
  /** 0..1 how wet a point is */
  wet(p: THREE.Vector3): number;
  /** 0..1 ambient shade at a point (1 open air) */
  shade(p: THREE.Vector3): number;
};

/** how far a block's edges and corners are worn round (m), at most 45% of its thinnest side */
const WORN = 1.1;
/** the whole outcrop leans and bulges a little, so no long edge is straight (m) */
const WARP = 0.75;

/** a slow bend of space, the same for every block, so neighbours bend together and stay joined */
function warp(p: THREE.Vector3) {
  p.x += Math.sin(p.z * 0.23 + p.y * 0.31) * WARP * 0.6 + Math.sin(p.z * 0.61 + 1.3) * WARP * 0.25;
  p.y += Math.sin(p.x * 0.27 + p.z * 0.19 + 0.7) * WARP * 0.45;
  p.z += Math.sin(p.x * 0.29 + p.y * 0.37 + 2.1) * WARP * 0.6 + Math.sin(p.x * 0.7) * WARP * 0.2;
}

/** one block of living rock filling the box `min`..`max`, its edges worn round and its faces broken into beds and blocks */
export function rockBlock(min: THREE.Vector3, max: THREE.Vector3, seed: number, look: RockLook, cell: number = ROCK_CELL.fine): THREE.BufferGeometry {
  const size = max.clone().sub(min);
  const cuts = (metres: number) => Math.max(2, Math.min(44, Math.round(metres / cell)));
  const box = new THREE.BoxGeometry(size.x, size.y, size.z, cuts(size.x), cuts(size.y), cuts(size.z));
  box.deleteAttribute('uv');
  box.deleteAttribute('normal');
  // one skin, so the corners do not open when the faces are pushed out
  const skin = mergeVertices(box, 1e-4);
  const position = skin.attributes.position as THREE.BufferAttribute;
  // worn round: every point is pulled onto a box with rounded edges of radius `worn`
  const worn = Math.min(WORN, Math.min(size.x, size.y, size.z) * 0.45);
  const centre = min.clone().add(max).multiplyScalar(0.5);
  const core = new THREE.Vector3();
  const off = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    off.fromBufferAttribute(position, i);
    core.set(THREE.MathUtils.clamp(off.x, -size.x / 2 + worn, size.x / 2 - worn), THREE.MathUtils.clamp(off.y, -size.y / 2 + worn, size.y / 2 - worn), THREE.MathUtils.clamp(off.z, -size.z / 2 + worn, size.z / 2 - worn));
    off.sub(core);
    if (off.lengthSq() > 0) off.setLength(worn);
    position.setXYZ(i, centre.x + core.x + off.x, centre.y + core.y + off.y, centre.z + core.z + off.z);
  }
  skin.computeVertexNormals();
  const normal = skin.attributes.normal as THREE.BufferAttribute;
  const rock = new Float32Array(position.count * 4);
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    n.fromBufferAttribute(normal, i);
    const out = proud(p, seed);
    // moss hangs from an upper edge: where the top of the block turns over into its face
    const drape = p.y > max.y - 0.3 && Math.abs(n.y) < 0.9 ? 1 : 0;
    rock.set([look.shade(p) * (0.6 + 0.4 * Math.min(1, out / (PROUD * 0.55))), look.wet(p), drape, 0], i * 4);
    p.addScaledVector(n, out);
    warp(p);
    position.setXYZ(i, p.x, p.y, p.z);
  }
  skin.setAttribute('rock', new THREE.BufferAttribute(rock, 4));
  skin.computeVertexNormals();
  return skin;
}

/** the boxes the cave's rock fills, in world metres, from the shelf's top `top` and the roof's top `roofTop` */
export function caveBlocks(top: number, roofTop: number, lowestGround: number): { name: string; min: THREE.Vector3; max: THREE.Vector3 }[] {
  const { lipZ, backZ, innerX, outerX, mouthX, jambDepth, height } = DEN_CAVE;
  const under = top + height;
  const foot = lowestGround - BURY;
  const backFace = DEN_LEDGE.z - DEN_LEDGE.halfZ + 0.6;
  const v = (x: number, y: number, z: number) => new THREE.Vector3(DEN.x + x, y, z);
  return [
    { name: 'roof', min: v(-outerX - 0.7, under, backZ), max: v(outerX + 0.7, roofTop, lipZ) },
    { name: 'west wall', min: v(-outerX, foot, backZ), max: v(-innerX, under + 0.6, lipZ - 0.5) },
    { name: 'east wall', min: v(innerX, foot, backZ), max: v(outerX, under + 0.6, lipZ - 0.5) },
    { name: 'west jamb', min: v(-innerX - 0.3, foot, lipZ - jambDepth), max: v(-mouthX, under + 0.6, lipZ - 0.35) },
    { name: 'east jamb', min: v(mouthX, foot, lipZ - jambDepth), max: v(innerX + 0.3, under + 0.6, lipZ - 0.35) },
    { name: 'back wall', min: v(-innerX - 0.3, top - 0.6, backZ), max: v(innerX + 0.3, under + 0.6, backFace) },
    // the outcrop steps down and back on each side until it is the hillside again
    ...[-1, 1].flatMap((side) =>
      SHOULDERS.map(({ out, wide, tall, front }, i) => {
        const [a, b] = [side * (outerX + out - 0.9), side * (outerX + out + wide)];
        return { name: `${side < 0 ? 'west' : 'east'} shoulder ${i + 1}`, min: v(Math.min(a, b), foot, backZ - 1), max: v(Math.max(a, b), foot + BURY + (roofTop - foot - BURY) * tall, lipZ - front) };
      }),
    ),
  ];
}

/** circles she and the camera cannot pass: down each side wall and at each jamb */
export function caveColliders(): Circle[] {
  const { lipZ, backZ, innerX, mouthX, jambDepth } = DEN_CAVE;
  const circles: Circle[] = [];
  for (const side of [-1, 1]) {
    for (let z = backZ + COLLIDER_RADIUS; z < lipZ - 0.5; z += COLLIDER_STEP) circles.push({ x: DEN.x + side * (innerX + COLLIDER_RADIUS + 0.35), z, r: COLLIDER_RADIUS });
    for (const { out, wide, front } of SHOULDERS) {
      const x = DEN.x + side * (DEN_CAVE.outerX + out + wide / 2);
      for (let z = backZ + 1; z < lipZ - front - wide / 2 + 0.6; z += wide * 0.7) circles.push({ x, z, r: wide / 2 + 0.4 });
      circles.push({ x, z: lipZ - front - wide / 2 + 0.2, r: wide / 2 + 0.3 });
    }
    const jambMid = (mouthX + innerX + 0.3) / 2;
    circles.push({ x: DEN.x + side * (jambMid + 0.2), z: lipZ - jambDepth / 2 - 0.2, r: (innerX + 0.3 - mouthX) / 2 + 0.25 });
  }
  return circles;
}

/** true inside the cave, under its roof: between the walls, behind the lip */
export const underCaveRoof = (x: number, z: number) => Math.abs(x - DEN.x) < DEN_CAVE.outerX + 0.7 && z < DEN_CAVE.lipZ && z > DEN_CAVE.backZ;

/** the roof's top: the creek's bed where it comes to the old top of the cliff, carried level out to the lip */
export const caveRoofTop = (heightfield: Heightfield) => heightfield.heightAt(creekX(DEN_CAVE.cliffTopZ), DEN_CAVE.cliffTopZ);

export type DenCave = { mesh: THREE.Mesh; colliders: Circle[]; underside: number };

/** `fine`: false on the low tier, where the rock is cut coarser and throws no shadow of its own */
export function buildDenCave(heightfield: Heightfield, top: number, material: THREE.Material, fine: boolean): DenCave {
  const roofTop = caveRoofTop(heightfield);
  const { lipZ, outerX } = DEN_CAVE;
  // the ground falls away toward the pool: the walls are buried below the lowest of it
  let lowest = Infinity;
  for (const x of [-outerX, 0, outerX]) for (let z = DEN_CAVE.backZ; z <= lipZ; z += 1) lowest = Math.min(lowest, heightfield.heightAt(DEN.x + x, z));
  const look: RockLook = {
    // the spray wets everything near the lip, the outside more than the inside
    wet: (p) => THREE.MathUtils.clamp(1 - (lipZ - p.z) / 3.2, 0, 1) * (Math.abs(p.x - DEN.x) < DEN_CAVE.mouthX + 1.5 ? 1 : 0.5),
    // inside the cave little sky reaches the stone
    shade: (p) => (underCaveRoof(p.x, p.z) && Math.abs(p.x - DEN.x) < DEN_CAVE.innerX + 0.4 && p.y < top + DEN_CAVE.height + 0.3 ? 0.55 + 0.45 * THREE.MathUtils.clamp((p.z - (lipZ - 4)) / 4, 0, 1) : 1),
  };
  const geometry = mergeGeometries(caveBlocks(top, roofTop, lowest).map((b, i) => rockBlock(b.min, b.max, 3 + i * 1.7, look, fine ? ROCK_CELL.fine : ROCK_CELL.coarse)));
  if (!geometry) throw new Error('buildDenCave: the rock did not merge');
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'den-cave';
  mesh.castShadow = fine;
  mesh.receiveShadow = true;
  return { mesh, colliders: caveColliders(), underside: top + DEN_CAVE.height };
}
