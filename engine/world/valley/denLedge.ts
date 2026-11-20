/**
 * The keeper's ledge (SCOPE_PLAN §4): a shelf of grey rock against the foot of the falls with the den on its flat,
 * mossy top, about 3 m above the ground in front of it. Its shape is `denLedgeDistance` in layout.ts; the mesh and the
 * ground she stands on are both cut from that one outline, so what she sees is what holds her. Too tall to walk or
 * hop up; she rises to it.
 */
import * as THREE from 'three/webgpu';
import { abs, mix, mx_noise_float, normalWorld, positionWorld, pow, smoothstep, texture, vec3 } from 'three/tsl';
import type { Assets } from '../../core/assets';
import type { Vec3Node } from '../../core/tsl';
import { hollowed } from '../../veg/materials';
import type { Heightfield } from '../Heightfield';
import type { Standable, TopMap } from '../Standables';
import type { WorldState } from '../WorldState';
import { DEN, DEN_LEDGE, denLedgeDistance } from './layout';

const AROUND = 112;
/** top rings, as shares of the way from the middle to the rim */
const RINGS = [0, 0.3, 0.55, 0.75, 0.88, 0.96];
/** rows down the face, rim to buried foot */
const ROWS = 12;
/** the foot goes this far below the ground, so no gap shows on a slope (m) */
const BURY = 0.7;
const TILE_METRES = 2.6;
const MAP_CELLS = 56;

/** how far from the ledge's middle its edge lies along `angle` (m), found by halving */
function rimRadius(angle: number): number {
  let lo = 0;
  let hi = 14;
  for (let i = 0; i < 30; i++) {
    const r = (lo + hi) / 2;
    if (denLedgeDistance(DEN_LEDGE.x + Math.cos(angle) * r, DEN_LEDGE.z + Math.sin(angle) * r) < 0) lo = r;
    else hi = r;
  }
  return lo;
}

/**
 * The face is broken into rough steps and hollows, a fixed pattern by angle and height (0 at the lip, 1 at the foot).
 * It only ever sets back from the outline she collides with, so she never walks into rock.
 */
const faceRecess = (angle: number, k: number) => {
  const strata = Math.abs(Math.sin(k * 9.5 + Math.sin(angle * 4) * 1.5)) * 0.22;
  const hollows = (Math.sin(angle * 9 + k * 2.3) * 0.5 + 0.5) * 0.25 + (Math.sin(angle * 23 - k * 4.1) * 0.5 + 0.5) * 0.1;
  return strata + hollows;
};

export type DenLedge = { mesh: THREE.Mesh; standable: Standable; top: number };

export async function buildDenLedge(heightfield: Heightfield, assets: Assets, world: WorldState): Promise<DenLedge> {
  const top = heightfield.heightAt(DEN.x, DEN.z) + DEN_LEDGE.rise;
  const cx = DEN_LEDGE.x;
  const cz = DEN_LEDGE.z;
  const positions: number[] = [];
  const index: number[] = [];
  const rim = Array.from({ length: AROUND }, (_, i) => {
    const a = (i / AROUND) * Math.PI * 2;
    return { a, r: rimRadius(a) };
  });
  // the top: a centre point, then rings out to the rim, gently uneven
  positions.push(cx, top + 0.03, cz);
  for (const share of RINGS) {
    for (const { a, r } of rim) {
      const x = cx + Math.cos(a) * r * share;
      const z = cz + Math.sin(a) * r * share;
      positions.push(x, top + Math.sin(x * 1.7) * Math.sin(z * 1.3) * 0.03, z);
    }
  }
  // the face: from a rounded lip down to below the ground, each row bulging a little in or out
  for (let k = 0; k <= ROWS; k++) {
    const t = k / ROWS;
    for (const { a, r } of rim) {
      const out = r - (k === 0 ? 0.08 : faceRecess(a, t));
      const x = cx + Math.cos(a) * out;
      const z = cz + Math.sin(a) * out;
      const ground = heightfield.heightAt(x, z) - BURY;
      positions.push(x, k === 0 ? top - 0.1 : top - 0.1 + (ground - top + 0.1) * t, z);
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
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();

  const mesh = new THREE.Mesh(geometry, await ledgeMaterial(assets, world));
  mesh.name = 'den-ledge';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return { mesh, standable: ledgeStandable(top), top };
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

/** the valley's mossy rock, laid on from three sides by world position so it never stretches down the face */
async function ledgeMaterial(assets: Assets, world: WorldState): Promise<THREE.MeshStandardNodeMaterial> {
  const diff = await assets.loadTexture('/assets/tex/ground/mossy_rock_diff.jpg', { color: true, repeat: 1 });
  const p = positionWorld.div(TILE_METRES);
  const w = pow(abs(normalWorld), vec3(4));
  const weights = w.div(w.x.add(w.y).add(w.z));
  const side = texture(diff, p.zy).rgb.mul(weights.x).add(texture(diff, p.xz).rgb.mul(weights.y)).add(texture(diff, p.xy).rgb.mul(weights.z));
  const lum = side.r.mul(0.3).add(side.g.mul(0.59)).add(side.b.mul(0.11));
  // grey granite on the face, streaked darker where water has run down it
  const streak = mx_noise_float(vec3(positionWorld.x.mul(1.4), positionWorld.y.mul(0.15), positionWorld.z.mul(1.4))).mul(0.5).add(0.5);
  const granite = mix(side, vec3(lum), 0.7).mul(vec3(0.9, 0.93, 0.92)).mul(mix(0.7, 1.05, streak));
  const moss = vec3(0.09, 0.15, 0.045).mul(lum.mul(1.3).add(0.4));
  const mossy = smoothstep(0.55, 0.85, normalWorld.y);
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92 });
  m.colorNode = hollowed(mix(granite, moss, mossy) as unknown as Vec3Node, world) as unknown as Vec3Node;
  return m;
}
