/**
 * Valley ground: four Poly Haven (CC0) layers blended by per-vertex weights the layout computes.
 * Base leaf litter; trail (rocky dirt); bank mud near the creek; mossy rock on steep slopes. The meadow's own weight
 * turns the litter to sward. The litter and moss are each sampled twice, at unrelated scales and angles, and mixed by
 * noise, so their repeat does not show as stripes from above.
 */
import * as THREE from 'three/webgpu';
import { attribute, mix, mx_noise_float, normalMap, positionWorld, texture, vec2, vec3, float, sin, smoothstep } from 'three/tsl';
import type { Assets } from '../../core/assets';
import type { Vec3Node } from '../../core/tsl';
import { hollowed } from '../../veg/materials';
import type { WorldState } from '../WorldState';

const LAYERS = ['forest_leaves_02', 'rocky_trail', 'brown_mud_leaves_01', 'mossy_rock'] as const;
const TILE_METRES = [3.5, 3, 3, 5] as const;
const ROUGHNESS = [0.95, 0.9, 0.75, 0.85] as const;
/** the second sample of a layer is this many times larger than the first (not a whole ratio, so the two never line up) */
const UNTILE_SCALE = 2.7;
const SWARD_DEEP = vec3(0.085, 0.17, 0.045);
const SWARD_SUNNY = vec3(0.2, 0.3, 0.075);

export async function buildTerrainMaterial(assets: Assets, world: WorldState): Promise<THREE.MeshStandardNodeMaterial> {
  const load = (layer: string, map: 'diff' | 'nor') =>
    assets.loadTexture(`/assets/tex/ground/${layer}_${map}.jpg`, { color: map === 'diff', repeat: 1 });
  const maps = await Promise.all(LAYERS.map(async (l) => ({ diff: await load(l, 'diff'), nor: await load(l, 'nor') })));

  // weights: x = trail, y = mud, z = rock (litter is what is left)
  const w = attribute('splat', 'vec3');
  const sample = (i: number, kind: 'diff' | 'nor') => texture(maps[i]![kind], vec2(positionWorld.x, positionWorld.z).div(TILE_METRES[i]!));
  const blend = (kind: 'diff' | 'nor') => mix(mix(mix(sample(0, kind), sample(1, kind), w.x), sample(2, kind), w.y), sample(3, kind), w.z);
  const r = (i: number) => float(ROUGHNESS[i]!);

  const x = positionWorld.x;
  const z = positionWorld.z;
  // a second look at the same texture, turned 37° and 2.7× larger; noise picks between the two
  const turned = vec2(x.mul(0.8).add(z.mul(0.6)), z.mul(0.8).sub(x.mul(0.6)));
  const pick = smoothstep(-0.25, 0.25, mx_noise_float(vec3(x.mul(0.21), z.mul(0.21), 0)));
  const untiled = (i: number) => mix(sample(i, 'diff').rgb, texture(maps[i]!.diff, turned.div(TILE_METRES[i]! * UNTILE_SCALE)).rgb, pick);

  // the litter texture is autumn-orange; a Smokies cove floor is darker, with low green moss patches
  const patches = smoothstep(0.0, 0.6, sin(x.mul(0.11).add(sin(z.mul(0.07)).mul(2))).mul(sin(z.mul(0.13).add(sin(x.mul(0.05)).mul(2)))));
  const raw = untiled(0);
  const grey = raw.r.add(raw.g).add(raw.b).div(3);
  const litter = mix(raw, vec3(grey), 0.4).mul(vec3(0.7, 0.71, 0.55));
  const moss = untiled(3);
  const mossy = mix(litter, moss.mul(vec3(0.85, 1.2, 0.7)), patches.mul(0.9));
  // the meadow floor under the grass: sward, deeper and yellower in soft drifts, with the moss texture's grain
  const grain = moss.r.add(moss.g).add(moss.b).div(3).mul(1.7).add(0.42);
  const drifts = mx_noise_float(vec3(x.mul(0.13), z.mul(0.13), 7)).mul(0.5).add(0.5);
  const sward = mix(SWARD_DEEP, SWARD_SUNNY, drifts).mul(grain);
  const floor = mix(mossy, sward, attribute('meadow', 'float'));
  const ground = mix(mix(mix(floor, sample(1, 'diff').rgb, w.x), sample(2, 'diff').rgb.mul(0.8), w.y), sample(3, 'diff').rgb, w.z);

  const material = new THREE.MeshStandardNodeMaterial();
  material.colorNode = hollowed(ground as unknown as Vec3Node, world);
  material.normalNode = normalMap(blend('nor').rgb);
  material.roughnessNode = mix(mix(mix(r(0), r(1), w.x), r(2), w.y), r(3), w.z);
  return material;
}
