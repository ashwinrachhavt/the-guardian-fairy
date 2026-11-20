/**
 * Valley ground: four Poly Haven (CC0) layers blended by the ground map the layout paints (groundMap.ts) and by slope.
 * The forest floor is living cover first: moss and low green, lighter and yellower where the canopy lets the sun in,
 * with leaf litter lying on it in patches. The trail is worn dirt with a ragged edge, the creek's bank is wet mud,
 * steep ground is mossy rock, and the meadow's own weight turns the floor to sward. The litter and moss are each
 * sampled twice, at unrelated scales and angles, and mixed by noise, so their repeat does not show as stripes.
 */
import * as THREE from 'three/webgpu';
import { attribute, mix, mx_noise_float, normalMap, positionWorld, texture, vec2, vec3, float, smoothstep } from 'three/tsl';
import type { Assets } from '../../core/assets';
import type { Vec3Node } from '../../core/tsl';
import { hollowed } from '../../veg/materials';
import { SUNLIGHT } from '../../sky/sunlight';
import type { WorldState } from '../WorldState';
import { groundAt, underCanopy } from './groundMap';

const LAYERS = ['forest_leaves_02', 'rocky_trail', 'brown_mud_leaves_01', 'mossy_rock'] as const;
const TILE_METRES = [3.5, 3, 3, 5] as const;
const ROUGHNESS = [0.95, 0.9, 0.75, 0.85] as const;
/** the second sample of a layer is this many times larger than the first (not a whole ratio, so the two never line up) */
const UNTILE_SCALE = 2.7;
const SWARD_DEEP = vec3(0.085, 0.17, 0.045);
const SWARD_SUNNY = vec3(0.2, 0.3, 0.075);
/** the forest floor's cover: deep moss in the shade, a brighter yellow-green where the sun reaches the ground */
const COVER_SHADE = vec3(0.06, 0.125, 0.04);
const COVER_SUN = vec3(0.17, 0.26, 0.065);
/** how much of a litter patch is litter: the rest is the green showing through */
const LITTER_STRENGTH = 0.7;

export async function buildTerrainMaterial(assets: Assets, world: WorldState): Promise<THREE.MeshStandardNodeMaterial> {
  const load = (layer: string, map: 'diff' | 'nor') =>
    assets.loadTexture(`/assets/tex/ground/${layer}_${map}.jpg`, { color: map === 'diff', repeat: 1 });
  const maps = await Promise.all(LAYERS.map(async (l) => ({ diff: await load(l, 'diff'), nor: await load(l, 'nor') })));

  const x = positionWorld.x;
  const z = positionWorld.z;
  const ground = groundAt();
  // a path worn by feet has a ragged edge: fine noise moves the line a hand's width either way
  const ragged = mx_noise_float(vec3(x.mul(1.3), z.mul(1.3), 2)).mul(0.14);
  const trail = smoothstep(0.3, 0.62, ground.r.add(ragged));
  // the bank is mud for a few steps up from the water, and wet and dark over the last of them; the line wanders
  const damp = ground.g.add(ragged.mul(1.4));
  const wet = smoothstep(0.08, 0.5, damp).mul(trail.oneMinus());
  const soaked = smoothstep(0.55, 0.9, damp).mul(trail.oneMinus());
  const rock = attribute('rock', 'float').mul(trail.oneMinus());
  const sample = (i: number, kind: 'diff' | 'nor') => texture(maps[i]![kind], vec2(x, z).div(TILE_METRES[i]!));
  // steep rock is laid from the side (the valley's walls face across it), so a slope is not one stretched smear
  const side = vec2(z.add(x.mul(0.3)), positionWorld.y.mul(1.15)).div(TILE_METRES[3]);
  const across = smoothstep(0.35, 0.6, attribute('rock', 'float'));
  const rockSample = (kind: 'diff' | 'nor') => mix(sample(3, kind), texture(maps[3]![kind], side), across);

  // a second look at the same texture, turned 37° and 2.7× larger; noise picks between the two
  const turned = vec2(x.mul(0.8).add(z.mul(0.6)), z.mul(0.8).sub(x.mul(0.6)));
  const pick = smoothstep(-0.25, 0.25, mx_noise_float(vec3(x.mul(0.21), z.mul(0.21), 0)));
  const untiled = (i: number) => mix(sample(i, 'diff').rgb, texture(maps[i]!.diff, turned.div(TILE_METRES[i]! * UNTILE_SCALE)).rgb, pick);

  // the litter texture is autumn-orange; a Smokies cove floor is darker and browner
  const raw = untiled(0);
  const grey = raw.r.add(raw.g).add(raw.b).div(3);
  const litter = mix(raw, vec3(grey), 0.5).mul(vec3(0.6, 0.6, 0.47));
  const moss = untiled(3);
  const grain = moss.r.add(moss.g).add(moss.b).div(3).mul(1.7).add(0.42);
  // living cover: the moss texture's own colour for variety, under a green that follows the light
  const sunlit = smoothstep(0.35, 0.9, ground.a);
  // soft drifts, yellower and deeper, shared by the forest's cover and the meadow's sward
  const swell = mx_noise_float(vec3(x.mul(0.13), z.mul(0.13), 7)).mul(0.5).add(0.5);
  const cover = mix(mix(COVER_SHADE, COVER_SUN, sunlit.mul(0.65).add(swell.mul(0.35))).mul(grain), moss.mul(vec3(0.8, 1.2, 0.62)), 0.35);
  // litter lies in drifts, a quarter of the floor, thicker where the crowns are closed
  // (each noise is paid for on every pixel of ground: the drift's ragged edge borrows the trail's)
  const drift = mx_noise_float(vec3(x.mul(0.15), z.mul(0.15), 3)).add(ragged.mul(2.2));
  const littered = smoothstep(0.12, 0.42, drift.sub(sunlit.mul(0.18))).mul(LITTER_STRENGTH);
  const forest = mix(cover, litter, littered);
  // the meadow floor under the grass: sward, deeper and yellower in soft drifts, with the moss texture's grain
  const sward = mix(SWARD_DEEP, SWARD_SUNNY, swell).mul(grain);
  const floor = mix(forest, sward, ground.b);
  // under the moon the path is packed earth, warm against the blue, and the floor sinks into the dark
  const night = SUNLIGHT.moonFloor;
  const path = sample(1, 'diff').rgb.mul(mix(vec3(0.92, 0.88, 0.8), vec3(0.62, 0.5, 0.38), night));
  const mud = sample(2, 'diff').rgb.mul(mix(float(0.8), float(0.38), soaked));
  const earth = mix(mix(mix(floor, path, trail), mud, wet), rockSample('diff').rgb, rock);
  const color = earth.mul(night.mul(-0.38).add(1));

  const r = (i: number) => float(ROUGHNESS[i]!);
  const floorNormal = mix(sample(3, 'nor'), sample(0, 'nor'), littered);
  const material = new THREE.MeshStandardNodeMaterial();
  material.colorNode = hollowed(color as unknown as Vec3Node, world);
  material.normalNode = normalMap(mix(mix(mix(floorNormal, sample(1, 'nor'), trail), sample(2, 'nor'), wet), rockSample('nor'), rock).rgb);
  // wet mud by the water glistens a little; at night nothing on the floor catches the moon as a sheen
  const rough = mix(mix(mix(mix(mix(r(3), r(0), littered), r(1), trail), r(2), wet), float(0.38), soaked), r(3), rock);
  material.roughnessNode = mix(rough, float(1), night);
  underCanopy(material);
  return material;
}
