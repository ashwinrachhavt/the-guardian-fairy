/** Builds the creek valley's three.js objects from the layout: terrain, trees, thickets, ground cover, rocks, logs. */
import * as THREE from 'three/webgpu';
import { attribute, mix, mx_noise_float, normalWorld, smoothstep, texture, vec3 } from 'three/tsl';
import type { Assets } from '../../core/assets';
import { GRADE } from '../../core/grade';
import type { Vec3Node } from '../../core/tsl';
import type { Knobs } from '../../core/quality';
import { InstancedLod, splitVariants, wholeParts, type LodLevel, type LodPart } from '../../veg/InstancedLod';
import { glowThrough, hollowed, SWAY, vegetationMaterial, type Sway } from '../../veg/materials';
import { SUNLIGHT } from '../../sky/sunlight';
import { mulberry32 } from '../../core/random';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hash, instanceIndex, positionLocal, positionWorld, sin, time, uv } from 'three/tsl';
import type { WorldState } from '../WorldState';
import type { Circle } from '../Colliders';
import { topMapFromTriangles, type Standable, type TopMap } from '../Standables';
import type { Heightfield } from '../Heightfield';
import { buildCreek } from './creek';
import { buildTerrainMaterial } from './terrainMaterial';
import { buildValleyHeightfield, creekDistance, scatterValley, SITES, trailDistance, type Placement, type PlacementKind } from './layout';

type TreeKind = 'poplar' | 'birch' | 'hemlock' | 'rhodo';
type TreeAsset = { variants: string[]; lodDistances: number[]; xzStretch: number; trunkRadius: number };

/** LOD distances at high tier (m); scaled by the tier's lodScale */
const TREES: Record<TreeKind, TreeAsset> = {
  poplar: { variants: ['a', 'b'], lodDistances: [30, 70, 140], xzStretch: 1.6, trunkRadius: 0.5 },
  birch: { variants: ['a', 'b'], lodDistances: [30, 70, 140], xzStretch: 1.2, trunkRadius: 0.4 },
  hemlock: { variants: ['a', 'b'], lodDistances: [30, 70, 140], xzStretch: 1.1, trunkRadius: 0.4 },
  rhodo: { variants: ['a', 'b', 'c'], lodDistances: [24, 65], xzStretch: 1.4, trunkRadius: 1.0 },
};

/** near: switch to the far geometry beyond this distance (m); farFile: a decimated copy with the same variants,
 *  or omitted to reuse the set's cheapest variant */
type PropAsset = { file: string; split: boolean; cull: number; shadow: boolean; scale: number; sway: Sway; near?: number; farFile?: string; solid?: boolean };
const PROPS: Record<Exclude<PlacementKind, TreeKind | 'grass'>, PropAsset> = {
  fern: { file: 'fern_02', split: true, cull: 30, shadow: false, scale: 1.25, sway: SWAY.plant, near: 14 },
  moss: { file: 'moss_01', split: true, cull: 26, shadow: false, scale: 4, sway: SWAY.none },
  sorrel: { file: 'shrub_sorrel_01', split: true, cull: 30, shadow: false, scale: 3.2, sway: SWAY.plant },
  rock: { file: 'rock_moss_set_02', split: true, cull: 150, shadow: true, scale: 1, sway: SWAY.none, near: 22, farFile: 'rock_moss_set_02_far', solid: true },
  log: { file: 'dead_tree_trunk', split: false, cull: 120, shadow: true, scale: 1, sway: SWAY.none, solid: true },
  stump: { file: 'tree_stump_01', split: false, cull: 90, shadow: true, scale: 1, sway: SWAY.none, solid: true },
  // the small plants are scanned at life size (a 16 cm dandelion); the storybook cove grows them larger
  dandelion: { file: 'dandelion_01', split: true, cull: 30, shadow: false, scale: 3, sway: SWAY.plant, near: 10 },
  periwinkle: { file: 'periwinkle_plant', split: true, cull: 30, shadow: false, scale: 2.3, sway: SWAY.plant, near: 9 },
  nettle: { file: 'nettle_plant', split: true, cull: 24, shadow: false, scale: 3.2, sway: SWAY.plant },
  seedling: { file: 'weed_plant_02', split: true, cull: 22, shadow: false, scale: 2.2, sway: SWAY.plant },
  sapling: { file: 'shrub_04', split: false, cull: 34, shadow: false, scale: 2.4, sway: SWAY.bush },
  boulder: { file: 'rock_moss_set_01', split: true, cull: 150, shadow: true, scale: 1, sway: SWAY.none, near: 26, farFile: 'rock_moss_set_01_far', solid: true },
  brokenLog: { file: 'dead_tree_trunk_02', split: false, cull: 70, shadow: true, scale: 1, sway: SWAY.none, solid: true },
  rottedStump: { file: 'tree_stump_02', split: false, cull: 55, shadow: true, scale: 1, sway: SWAY.none, solid: true },
  branch: { file: 'dry_branches_medium_01', split: true, cull: 40, shadow: false, scale: 1.3, sway: SWAY.none },
};

export type Valley = {
  group: THREE.Group;
  heightfield: Heightfield;
  /** trunks and thickets: walls at any height */
  colliders: Circle[];
  /** what the camera's arm must not pass through: the walls, and boulders big enough to hide her */
  cameraBlockers: Circle[];
  /** rocks, logs and stumps: solid, and she can stand on them */
  standables: Standable[];
  update(camera: THREE.Vector3, forward: THREE.Vector3): void;
  /** what the water reflects at grazing angles */
  setSkyTint(hex: number): void;
  stats(): { placements: number; kTrianglesByKind: Record<string, number> };
};

const UP = new THREE.Vector3(0, 1, 0);
const BLOOMS_PER_BUSH = 14;
const MEADOW_GRASS_SCALE = 1.15;
/** at full density; each drift is 6 to 14 clumps of three flowers */
const MEADOW_FLOWER_DRIFTS = 26;

/** 0..1: how much this ground belongs to the meadow, with a wandering edge so the sward does not end on a circle */
function meadowWeight(x: number, z: number): number {
  const m = SITES.meadow;
  const wander = Math.sin(x * 0.31 + z * 0.17) * 1.6 + Math.sin(x * 0.11 - z * 0.23 + 1.7) * 2.2;
  return 1 - THREE.MathUtils.smoothstep(Math.hypot(x - m.x, z - m.z) + wander, m.radius * 0.85, m.radius * 1.3);
}

export async function buildValley(assets: Assets, knobs: Knobs, world: WorldState): Promise<Valley> {
  const group = new THREE.Group();
  group.name = 'valley';
  const heightfield = buildValleyHeightfield();
  const creek = buildCreek(heightfield, world);
  group.add(await terrainMesh(heightfield, assets, world), creek.group);

  const placements = scatterValley(knobs.density);
  const colliders: Circle[] = [];
  const boulders: Circle[] = [];
  const standables: Standable[] = [];
  const lods: InstancedLod[] = [];
  const matrixFor = (p: Placement, stretch: number, sink: number) => {
    const s = p.scale;
    const xz = s * stretch * (p.girth ?? 1);
    return new THREE.Matrix4().compose(
      new THREE.Vector3(p.x, heightfield.heightAt(p.x, p.z) - sink, p.z),
      new THREE.Quaternion().setFromAxisAngle(UP, p.rotY),
      new THREE.Vector3(xz, s, xz),
    );
  };

  for (const [kind, asset] of Object.entries(TREES) as [TreeKind, TreeAsset][]) {
    await Promise.all(
      asset.variants.map(async (variant, vi) => {
        const files = await Promise.all(asset.lodDistances.map((_, lod) => assets.loadGLTF(`/assets/veg/trees/${kind}_${variant}_lod${lod}.glb`)));
        const lod0 = wholeParts(files[0]!.scene).map((part) => ({ ...part, material: treeMaterial(kind, part.material, world) }));
        // every LOD shares the LOD0 materials (same textures, one GPU copy)
        const levels: LodLevel[] = files.map((g, lod) => ({
          maxDistance: asset.lodDistances[lod]! * knobs.lodScale,
          parts: wholeParts(g.scene).map((part) => ({ geometry: part.geometry, material: lod0.find((p) => p.material.name === part.material.name)?.material ?? treeMaterial(kind, part.material, world) })),
        }));
        const mine = placements.filter((p) => p.kind === kind && p.variant % asset.variants.length === vi);
        for (const p of mine) colliders.push({ x: p.x, z: p.z, r: asset.trunkRadius * p.scale * (p.girth ?? 1) });
        const lod = new InstancedLod(`${kind}-${variant}`, levels, mine.map((p) => matrixFor(p, asset.xzStretch, 0.15)), true);
        lods.push(lod);
        group.add(lod.group);
      }),
    );
  }

  for (const [kind, asset] of Object.entries(PROPS) as [Exclude<PlacementKind, TreeKind | 'grass'>, PropAsset][]) {
    const gltf = await assets.loadGLTF(`/assets/veg/props/${asset.file}.glb`);
    const variants: LodPart[] = asset.split ? splitVariants(gltf.scene) : [firstPart(wholeParts(gltf.scene))];
    const far = asset.farFile ? splitVariants((await assets.loadGLTF(`/assets/veg/props/${asset.farFile}.glb`)).scene) : null;
    const stone = kind === 'rock' || kind === 'boulder';
    const cheapest = variants.reduce((a, b) => (triangles(b) < triangles(a) ? b : a));
    const levelsFor = (part: LodPart, vi: number): LodLevel[] =>
      asset.near
        ? [
            { maxDistance: asset.near * knobs.lodScale, parts: [part] },
            { maxDistance: asset.cull * knobs.lodScale, parts: [far?.[vi] ? { geometry: far[vi]!.geometry, material: part.material } : cheapest] },
          ]
        : [{ maxDistance: asset.cull * knobs.lodScale, parts: [part] }];
    for (const v of [...variants, ...(far ?? [])]) v.material = stone ? mossyRock(v.material, world) : vegetationMaterial(v.material, asset.sway, world, false);
    variants.forEach((part, vi) => {
      const mine = placements.filter((p) => p.kind === kind && p.variant % variants.length === vi);
      if (!mine.length) return;
      if (kind === 'rock') for (const p of mine) if (p.scale > 0.9) boulders.push({ x: p.x, z: p.z, r: 0.45 * p.scale });
      if (kind === 'boulder') for (const p of mine) boulders.push({ x: p.x, z: p.z, r: 1.1 * p.scale });
      const sink = (p: Placement) => (kind === 'rock' ? 0.32 * p.scale : kind === 'boulder' ? 0.22 * p.scale : 0.02);
      if (asset.solid) {
        const top = topMap(part.geometry);
        for (const p of mine) standables.push({ x: p.x, z: p.z, baseY: heightfield.heightAt(p.x, p.z) - sink(p), rotY: p.rotY, scaleXZ: p.scale * asset.scale, scaleY: p.scale * asset.scale, map: top });
      }
      const lod = new InstancedLod(`${kind}-${vi}`, levelsFor(part, vi), mine.map((p) => matrixFor({ ...p, scale: p.scale * asset.scale }, 1, sink(p))), asset.shadow);
      lods.push(lod);
      group.add(lod.group);
    });
  }

  // meadow grass stands taller and fuller than the tufts at the trail's edge
  const tufts = placements.filter((p) => p.kind === 'grass').map((p) => (meadowWeight(p.x, p.z) > 0.3 ? { ...p, scale: p.scale * MEADOW_GRASS_SCALE } : p));
  const grassLod = new InstancedLod('grass', [{ maxDistance: 34 * knobs.lodScale, parts: [grassPart(world)] }], tufts.map((p) => matrixFor(p, 1, 0.02)), false);
  lods.push(grassLod);
  group.add(grassLod.group);

  // meadow flowers, in drifts: a few dozen clumps, never a carpet
  const meadowRand = mulberry32(19);
  const flowers: THREE.Matrix4[] = [];
  for (let drift = 0; drift < Math.round(MEADOW_FLOWER_DRIFTS * knobs.density); drift++) {
    const a = meadowRand() * Math.PI * 2;
    const r = Math.sqrt(meadowRand()) * SITES.meadow.radius;
    const cx = SITES.meadow.x + Math.cos(a) * r;
    const cz = SITES.meadow.z + Math.sin(a) * r;
    const clumps = 6 + Math.floor(meadowRand() * 9);
    for (let k = 0; k < clumps; k++) {
      const x = cx + (meadowRand() + meadowRand() - 1) * 2.2;
      const z = cz + (meadowRand() + meadowRand() - 1) * 2.2;
      const rotY = meadowRand() * Math.PI * 2;
      const scale = 0.8 + meadowRand() * 0.6;
      if (trailDistance(x, z) < 0.9 || meadowWeight(x, z) < 0.3) continue;
      flowers.push(matrixFor({ kind: 'grass', variant: 0, x, z, rotY, scale }, 1, 0));
    }
  }
  const flowerLod = new InstancedLod('flower', [{ maxDistance: 42 * knobs.lodScale, parts: [flowerPart(world)] }], flowers, false);
  lods.push(flowerLod);
  group.add(flowerLod.group);

  // Catawba rhododendron blooms (DECISIONS S12): open wherever the forest is alive, shut in the Hollow, so every
  // healing ring leaves flowers behind it. Each truss sits on the bush's outside and faces out and up.
  const rand = mulberry32(5);
  const outward = new THREE.Vector3();
  const blooms = placements
    .filter((p) => p.kind === 'rhodo')
    .flatMap((p) =>
      Array.from({ length: BLOOMS_PER_BUSH }, () => {
        const a = rand() * Math.PI * 2;
        const r = (0.85 + rand() * 0.8) * p.scale;
        const x = p.x + Math.cos(a) * r;
        const z = p.z + Math.sin(a) * r;
        const s = 1.0 + rand() * 0.6;
        outward.set(Math.cos(a) * 0.55, 0.83, Math.sin(a) * 0.55).normalize();
        return new THREE.Matrix4().compose(new THREE.Vector3(x, heightfield.heightAt(p.x, p.z) + (1.1 + rand() * 1.7) * p.scale, z), new THREE.Quaternion().setFromUnitVectors(UP, outward), new THREE.Vector3(s, s, s));
      }),
    );
  const bloomLod = new InstancedLod('bloom', [{ maxDistance: 46 * knobs.lodScale, parts: [bloomPart(world)] }], blooms, false);
  lods.push(bloomLod);
  group.add(bloomLod.group);

  return {
    group,
    heightfield,
    colliders,
    cameraBlockers: [...colliders, ...boulders],
    standables,
    setSkyTint: (hex) => void creek.skyTint.value.setHex(hex),
    update(camera, forward) {
      for (const lod of lods) lod.update(camera, forward);
      // the grade lets go where she stands on hollow ground (the picture is graded as a whole)
      GRADE.hollow.value = world.hollowAtPoint(camera.x, camera.z);
    },
    stats: () => {
      const byKind: Record<string, number> = {};
      for (const lod of lods) {
        const kind = lod.group.name.split('-')[0]!;
        byKind[kind] = (byKind[kind] ?? 0) + Math.round(lod.visibleTriangles() / 1000);
      }
      return { placements: placements.length, kTrianglesByKind: byKind };
    },
  };
}

const topMap = (g: THREE.BufferGeometry): TopMap => topMapFromTriangles(g.attributes.position!.array, g.index?.array ?? null);

const triangles = (p: LodPart) => (p.geometry.index?.count ?? p.geometry.attributes.position!.count) / 3;

/** log and stump GLBs are a single mesh */
function firstPart(parts: LodPart[]): LodPart {
  const first = parts[0];
  if (!first) throw new Error('prop has no meshes');
  return first;
}

async function terrainMesh(hf: Heightfield, assets: Assets, world: WorldState): Promise<THREE.Mesh> {
  const segs = hf.resolution - 1;
  const geo = new THREE.PlaneGeometry(hf.size, hf.size, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) pos.setY(i, hf.heightAt(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();
  const normals = geo.attributes.normal as THREE.BufferAttribute;
  const splat = new Float32Array(pos.count * 3);
  const meadow = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const trail = Math.exp(-((trailDistance(x, z) / 1.5) ** 2));
    const mud = Math.exp(-((creekDistance(x, z) / 3.4) ** 2)) * (1 - trail);
    const slope = 1 - normals.getY(i);
    const rock = THREE.MathUtils.smoothstep(slope, 0.22, 0.42) * (1 - trail);
    splat.set([trail, mud, rock], i * 3);
    meadow[i] = meadowWeight(x, z);
  }
  geo.setAttribute('splat', new THREE.BufferAttribute(splat, 3));
  geo.setAttribute('meadow', new THREE.BufferAttribute(meadow, 1));
  const mesh = new THREE.Mesh(geo, await buildTerrainMaterial(assets, world));
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  return mesh;
}

/** bark and leaves sway differently; rhododendron never turns to glass (only the grove's canopy trees do) */
function treeMaterial(kind: TreeKind, source: THREE.Material, world: WorldState): THREE.Material {
  const leaves = /leaves/i.test(source.name);
  const sway = kind === 'rhodo' ? SWAY.bush : leaves ? SWAY.canopy : SWAY.trunk;
  return vegetationMaterial(source, sway, world, kind !== 'rhodo');
}

const moss = new Map<THREE.Material, THREE.Material>();
/** grey granite with moss on the upward faces (the scan's albedo is ochre) */
function mossyRock(source: THREE.Material, world: WorldState): THREE.Material {
  const cached = moss.get(source);
  if (cached) return cached;
  const src = source as THREE.MeshStandardMaterial;
  const m = new THREE.MeshStandardNodeMaterial({ normalMap: src.normalMap, roughness: 0.9 });
  const albedo = src.map ? texture(src.map).rgb : vec3(0.5);
  const lum = albedo.r.mul(0.3).add(albedo.g.mul(0.59)).add(albedo.b.mul(0.11));
  const granite = mix(albedo, vec3(lum), 0.75).mul(vec3(0.92, 0.95, 0.93));
  m.colorNode = hollowed(mix(granite, vec3(0.2, 0.3, 0.09).mul(lum.mul(1.6).add(0.4)), smoothstep(0.5, 0.85, normalWorld.y)) as unknown as Vec3Node, world);
  moss.set(source, m);
  return m;
}

/** triangles with a colour per corner; every normal comes from `normalAt`, so a cluster shades as one soft form */
function paintedGeometry(triangles: { at: THREE.Vector3; color: readonly [number, number, number] }[][], normalAt: (p: THREE.Vector3) => THREE.Vector3): THREE.BufferGeometry {
  const corners = triangles.flat();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(corners.flatMap((c) => [c.at.x, c.at.y, c.at.z]), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(corners.flatMap((c) => [...c.color]), 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(corners.flatMap((c) => normalAt(c.at).toArray()), 3));
  // u = height above the part's foot (m), for sway: positionLocal already includes the instance's place
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(corners.flatMap((c) => [c.at.y, 0]), 2));
  return geometry;
}

const TRUSS_RADIUS = 0.1;
const PETAL_LENGTH = 0.078;
const THROAT = [0.6, 0.2, 0.4] as const;
const PETAL = [0.86, 0.43, 0.63] as const;
const PETAL_TIP = [0.96, 0.68, 0.81] as const;

/**
 * A truss of Catawba rhododendron: a dome of thirteen five-petalled flowers, each a shallow funnel with a deep
 * throat and pale tips. It is not drawn while its ground is hollow.
 */
function bloomPart(world: WorldState): LodPart {
  const rand = mulberry32(11);
  const triangles: { at: THREE.Vector3; color: readonly [number, number, number] }[][] = [];
  const floret = (axis: THREE.Vector3) => {
    const turn = new THREE.Quaternion().setFromUnitVectors(UP, axis);
    const centre = axis.clone().multiplyScalar(TRUSS_RADIUS);
    const place = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyQuaternion(turn).add(centre);
    const spin = rand() * Math.PI * 2;
    const length = PETAL_LENGTH * (0.85 + rand() * 0.3);
    const throat = { at: place(0, -0.016, 0), color: THROAT };
    for (let k = 0; k < 5; k++) {
      const a = spin + (k * Math.PI * 2) / 5;
      const side = (da: number) => ({ at: place(Math.cos(a + da) * length * 0.6, 0.014, Math.sin(a + da) * length * 0.6), color: PETAL });
      const tip = { at: place(Math.cos(a) * length, 0.006, Math.sin(a) * length), color: PETAL_TIP };
      triangles.push([throat, side(-0.52), tip], [throat, tip, side(0.52)]);
    }
  };
  floret(UP.clone());
  for (const [count, polar] of [[5, 0.82], [7, 1.42]] as const) {
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2 + rand() * 0.5;
      floret(new THREE.Vector3(Math.sin(polar) * Math.cos(a), Math.cos(polar), Math.sin(polar) * Math.sin(a)));
    }
  }
  const heart = new THREE.Vector3(0, -0.07, 0);
  const geometry = paintedGeometry(triangles, (p) => p.clone().sub(heart).normalize());
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.6, side: THREE.DoubleSide });
  const open = world.hollowAt().oneMinus();
  const pink = attribute('color', 'vec3').mul(hash(instanceIndex).mul(0.22).add(0.88));
  material.colorNode = pink;
  // petals are thin: they carry a little of the day's light, and a trace at night
  material.emissiveNode = pink.mul(SUNLIGHT.leafGlow.mul(1.1).add(0.03));
  // positionLocal already carries each bloom's place here, so scaling it would drag the flower toward the world's
  // origin (the pink streaks at the edge of a healing). A shut bloom is simply not drawn.
  material.alphaTest = 0.5;
  material.opacityNode = open;
  return { geometry, material };
}

const STEM = [0.16, 0.3, 0.08] as const;
const FLOWER_HEART = [0.95, 0.7, 0.2] as const;
const WHITE = [1, 1, 1] as const;

/** a clump of three meadow flowers on thin stems: eight rays around a gold heart. The rays are white in the mesh and
 *  each clump tints them: mostly fleabane white, some buttercup, a few pale rhododendron pink */
function flowerPart(world: WorldState): LodPart {
  const rand = mulberry32(23);
  const triangles: { at: THREE.Vector3; color: readonly [number, number, number] }[][] = [];
  for (let f = 0; f < 3; f++) {
    const a = rand() * Math.PI * 2;
    const foot = new THREE.Vector3(Math.cos(a) * 0.07 * f, 0, Math.sin(a) * 0.07 * f);
    const height = 0.42 + rand() * 0.2;
    const head = foot.clone().add(new THREE.Vector3(Math.cos(a) * 0.05, height, Math.sin(a) * 0.05));
    const across = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.008);
    const stem = (p: THREE.Vector3, sign: number) => ({ at: p.clone().addScaledVector(across, sign), color: STEM });
    triangles.push([stem(foot, -1), stem(foot, 1), stem(head, 1)], [stem(foot, -1), stem(head, 1), stem(head, -1)]);
    // the head turns well off the vertical, toward where the stem leans, so it shows its face from eye level too
    const tilt = new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(Math.cos(a) * 0.95, 1, Math.sin(a) * 0.95).normalize());
    const place = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyQuaternion(tilt).add(head);
    const ray = 0.062 + rand() * 0.016;
    for (let k = 0; k < 8; k++) {
      const b = (k / 8) * Math.PI * 2;
      const at = (db: number, r: number, y: number) => place(Math.cos(b + db) * r, y, Math.sin(b + db) * r);
      const root = { at: at(0, 0.01, 0.002), color: WHITE };
      const tip = { at: at(0, ray, 0.014), color: WHITE };
      const flank = (db: number) => ({ at: at(db, ray * 0.62, 0.01), color: WHITE });
      triangles.push([root, flank(-0.34), tip], [root, tip, flank(0.34)]);
    }
    for (let k = 0; k < 5; k++) {
      const b = (k / 5) * Math.PI * 2;
      const b2 = ((k + 1) / 5) * Math.PI * 2;
      triangles.push([{ at: place(0, 0.02, 0), color: FLOWER_HEART }, { at: place(Math.cos(b) * 0.015, 0.005, Math.sin(b) * 0.015), color: FLOWER_HEART }, { at: place(Math.cos(b2) * 0.015, 0.005, Math.sin(b2) * 0.015), color: FLOWER_HEART }]);
    }
  }
  const geometry = paintedGeometry(triangles, () => UP);
  const material = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.7 });
  const paint = attribute('color', 'vec3');
  // only pure white takes the clump's tint (stems and hearts keep their own colour)
  const isRay = smoothstep(0.9, 0.99, paint.b);
  const kind = hash(instanceIndex.add(77));
  const rays = mix(mix(vec3(0.93, 0.92, 0.86), vec3(0.93, 0.76, 0.2), smoothstep(0.58, 0.6, kind)), vec3(0.88, 0.6, 0.72), smoothstep(0.86, 0.88, kind));
  const living = hollowed(mix(paint, rays, isRay) as unknown as Vec3Node, world);
  material.colorNode = living;
  material.emissiveNode = living.mul(SUNLIGHT.leafGlow);
  const phase = hash(instanceIndex).mul(6.283);
  const bend = uv().x.mul(uv().x).mul(0.3);
  material.positionNode = positionLocal.add(vec3(sin(time.mul(1.5).add(phase)).mul(bend), 0, sin(time.mul(1.1).add(phase.mul(1.7))).mul(bend)));
  return { geometry, material };
}

/** a tuft of grass: a spread of tapered blades, darker at the root, swaying from the tip. Its normals point up, so a
 *  field of tufts takes the light as one soft sward and not as glittering cards */
function grassPart(world: WorldState): LodPart {
  const blades: THREE.BufferGeometry[] = [];
  const rand = mulberry32(8);
  for (let i = 0; i < 14; i++) {
    const h = 0.2 + rand() * 0.34;
    const blade = new THREE.PlaneGeometry(0.03, h, 1, 2);
    const p = blade.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < p.count; v++) {
      const t = (p.getY(v) + h / 2) / h;
      // taper to a point and lean outward
      p.setXYZ(v, p.getX(v) * (1 - t * 0.85), p.getY(v) + h / 2, t * t * 0.14);
    }
    const a = rand() * Math.PI * 2;
    const out = Math.sqrt(rand()) * 0.3;
    blade.rotateX((rand() - 0.3) * 0.5).rotateY(a).translate(Math.cos(a) * out, 0, Math.sin(a) * out);
    blades.push(blade);
  }
  const geometry = mergeGeometries(blades);
  const normal = geometry.attributes.normal as THREE.BufferAttribute;
  for (let v = 0; v < normal.count; v++) normal.setXYZ(v, 0, 1, 0);
  const material = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.85 });
  const tip = uv().y;
  const tint = hash(instanceIndex).mul(0.25).add(0.85);
  // soft drifts of yellower grass across a field
  const sunny = mx_noise_float(vec3(positionWorld.x.mul(0.13), positionWorld.z.mul(0.13), 7)).mul(0.5).add(0.5);
  const tipColor = mix(vec3(0.24, 0.4, 0.12), vec3(0.4, 0.47, 0.15), sunny);
  const green = mix(vec3(0.085, 0.17, 0.05), tipColor, tip).mul(tint);
  const living = hollowed(green as unknown as Vec3Node, world);
  material.colorNode = living;
  material.emissiveNode = glowThrough(living).mul(tip).mul(0.6);
  const phase = hash(instanceIndex).mul(6.283);
  const bend = tip.mul(tip).mul(0.07);
  material.positionNode = positionLocal.add(vec3(sin(time.mul(1.6).add(phase)).mul(bend), 0, sin(time.mul(1.2).add(phase.mul(1.7))).mul(bend)));
  return { geometry, material };
}
