/**
 * The valley floor as meshes: the heightfield at full detail where she can walk and coarser on the walls, cut into
 * strips along the valley so the view only pays for the ground in front of it (the mist thins with height, so the far
 * walls stay in sight and no strip is dropped for distance alone).
 */
import * as THREE from 'three/webgpu';
import type { Assets } from '../../core/assets';
import type { Heightfield } from '../Heightfield';
import type { WorldState } from '../WorldState';
import { VALLEY } from './layout';
import { buildTerrainMaterial } from './terrainMaterial';

/** heightfield cells per coarse step on the valley walls and beyond the valley's ends */
const COARSE_STEP = 4;
/** the creek wanders ±15 m and the play area reaches 56 m either side of it */
const FINE_HALF_WIDTH = 81;
const STRIP_METRES = 60;

/** grid lines of the heightfield to keep: every one inside [from, to], every fourth outside */
function lines(hf: Heightfield, from: number, to: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < hf.resolution; i++) {
    const at = -hf.half + i * hf.cell;
    if ((at >= from && at <= to) || i % COARSE_STEP === 0 || i === hf.resolution - 1) out.push(i);
  }
  return out;
}

export async function buildTerrain(hf: Heightfield, assets: Assets, world: WorldState): Promise<THREE.Group> {
  const material = await buildTerrainMaterial(assets, world);
  const columns = lines(hf, -FINE_HALF_WIDTH, FINE_HALF_WIDTH);
  const rows = lines(hf, VALLEY.zMin - 12, VALLEY.zMax + 10);
  const at = (i: number) => -hf.half + i * hf.cell;
  const height = (i: number, j: number) => hf.heightAt(at(i), at(j));
  const group = new THREE.Group();
  group.name = 'terrain';
  const rowsPerStrip = Math.max(2, Math.round(STRIP_METRES / hf.cell));
  for (let start = 0; start < rows.length - 1; ) {
    // a strip ends on a shared row, so neighbours meet vertex for vertex
    let end = start + 1;
    while (end < rows.length - 1 && rows[end]! - rows[start]! < rowsPerStrip) end++;
    const strip = rows.slice(start, end + 1);
    const position = new Float32Array(columns.length * strip.length * 3);
    const normal = new Float32Array(columns.length * strip.length * 3);
    const rock = new Float32Array(columns.length * strip.length);
    const uv = new Float32Array(columns.length * strip.length * 2);
    strip.forEach((j, sj) => {
      columns.forEach((i, si) => {
        const v = sj * columns.length + si;
        position.set([at(i), height(i, j), at(j)], v * 3);
        // the slope of the heightfield itself, so a strip's edge shades like its neighbour's
        const n = new THREE.Vector3(height(i - 1, j) - height(i + 1, j), 2 * hf.cell, height(i, j - 1) - height(i, j + 1)).normalize();
        normal.set([n.x, n.y, n.z], v * 3);
        rock[v] = THREE.MathUtils.smoothstep(1 - n.y, 0.22, 0.42);
        // the ground's textures are laid by world position; uv only gives the normal map its bearings
        uv.set([at(i) / hf.size + 0.5, 0.5 - at(j) / hf.size], v * 2);
      });
    });
    const index: number[] = [];
    for (let sj = 0; sj < strip.length - 1; sj++) {
      for (let si = 0; si < columns.length - 1; si++) {
        const a = sj * columns.length + si;
        const b = a + columns.length;
        index.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('rock', new THREE.BufferAttribute(rock, 1));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geometry.setIndex(index);
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    mesh.name = 'terrain-strip';
    group.add(mesh);
    start = end;
  }
  return group;
}
