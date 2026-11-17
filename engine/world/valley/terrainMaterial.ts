/**
 * Valley ground: four Poly Haven (CC0) layers blended by per-vertex weights the layout computes.
 * Base leaf litter; trail (rocky dirt); bank mud near the creek; mossy rock on steep slopes.
 */
import * as THREE from 'three/webgpu';
import { attribute, mix, normalMap, positionWorld, texture, vec2, vec3, float, sin, smoothstep } from 'three/tsl';
import type { Assets } from '../../core/assets';
import type { Vec3Node } from '../../core/tsl';
import { hollowed } from '../../veg/materials';
import type { WorldState } from '../WorldState';

const LAYERS = ['forest_leaves_02', 'rocky_trail', 'brown_mud_leaves_01', 'mossy_rock'] as const;
const TILE_METRES = [3.5, 3, 3, 5] as const;
const ROUGHNESS = [0.95, 0.9, 0.75, 0.85] as const;

export async function buildTerrainMaterial(assets: Assets, world: WorldState): Promise<THREE.MeshStandardNodeMaterial> {
  const load = (layer: string, map: 'diff' | 'nor') =>
    assets.loadTexture(`/assets/tex/ground/${layer}_${map}.jpg`, { color: map === 'diff', repeat: 1 });
  const maps = await Promise.all(LAYERS.map(async (l) => ({ diff: await load(l, 'diff'), nor: await load(l, 'nor') })));

  // weights: x = trail, y = mud, z = rock (litter is what is left)
  const w = attribute('splat', 'vec3');
  const sample = (i: number, kind: 'diff' | 'nor') => texture(maps[i]![kind], vec2(positionWorld.x, positionWorld.z).div(TILE_METRES[i]!));
  const blend = (kind: 'diff' | 'nor') => mix(mix(mix(sample(0, kind), sample(1, kind), w.x), sample(2, kind), w.y), sample(3, kind), w.z);
  const r = (i: number) => float(ROUGHNESS[i]!);

  // the litter texture is autumn-orange; a Smokies cove floor is darker, with low green moss patches
  const x = positionWorld.x;
  const z = positionWorld.z;
  const patches = smoothstep(0.15, 0.75, sin(x.mul(0.11).add(sin(z.mul(0.07)).mul(2))).mul(sin(z.mul(0.13).add(sin(x.mul(0.05)).mul(2)))));
  const raw = sample(0, 'diff').rgb;
  const grey = raw.r.add(raw.g).add(raw.b).div(3);
  const litter = mix(raw, vec3(grey), 0.35).mul(vec3(0.6, 0.58, 0.48));
  const mossy = mix(litter, sample(3, 'diff').rgb.mul(vec3(0.7, 0.85, 0.6)), patches.mul(0.85));
  const ground = mix(mix(mix(mossy, sample(1, 'diff').rgb, w.x), sample(2, 'diff').rgb.mul(0.8), w.y), sample(3, 'diff').rgb, w.z);

  const material = new THREE.MeshStandardNodeMaterial();
  material.colorNode = hollowed(ground as unknown as Vec3Node, world);
  material.normalNode = normalMap(blend('nor').rgb);
  material.roughnessNode = mix(mix(mix(r(0), r(1), w.x), r(2), w.y), r(3), w.z);
  return material;
}
