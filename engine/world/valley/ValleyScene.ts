/** Builds the creek valley's three.js objects from the layout: terrain, trees, thickets, ground cover, rocks, logs. */
import * as THREE from 'three/webgpu';
import { mix, normalWorld, smoothstep, texture, vec3 } from 'three/tsl';
import type { Assets } from '../../core/assets';
import type { Vec3Node } from '../../core/tsl';
import type { Knobs } from '../../core/quality';
import { InstancedLod, splitVariants, wholeParts, type LodLevel, type LodPart } from '../../veg/InstancedLod';
import { hollowed, SWAY, vegetationMaterial, type Sway } from '../../veg/materials';
import { mulberry32 } from '../../core/random';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hash, instanceIndex, positionLocal, sin, time, uv } from 'three/tsl';
import type { WorldState } from '../WorldState';
import type { Circle } from '../Colliders';
import { topMapFromTriangles, type Standable, type TopMap } from '../Standables';
import type { Heightfield } from '../Heightfield';
import { buildCreek } from './creek';
import { buildTerrainMaterial } from './terrainMaterial';
import { buildValleyHeightfield, creekDistance, scatterValley, trailDistance, type Placement, type PlacementKind } from './layout';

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
    const cheapest = variants.reduce((a, b) => (triangles(b) < triangles(a) ? b : a));
    const levelsFor = (part: LodPart, vi: number): LodLevel[] =>
      asset.near
        ? [
            { maxDistance: asset.near * knobs.lodScale, parts: [part] },
            { maxDistance: asset.cull * knobs.lodScale, parts: [far?.[vi] ? { geometry: far[vi]!.geometry, material: part.material } : cheapest] },
          ]
        : [{ maxDistance: asset.cull * knobs.lodScale, parts: [part] }];
    for (const v of [...variants, ...(far ?? [])]) v.material = kind === 'rock' ? mossyRock(v.material, world) : vegetationMaterial(v.material, asset.sway, world, false);
    variants.forEach((part, vi) => {
      const mine = placements.filter((p) => p.kind === kind && p.variant % variants.length === vi);
      if (!mine.length) return;
      if (kind === 'rock') for (const p of mine) if (p.scale > 0.9) boulders.push({ x: p.x, z: p.z, r: 0.45 * p.scale });
      const sink = (p: Placement) => (kind === 'rock' ? 0.32 * p.scale : 0.02);
      if (asset.solid) {
        const top = topMap(part.geometry);
        for (const p of mine) standables.push({ x: p.x, z: p.z, baseY: heightfield.heightAt(p.x, p.z) - sink(p), rotY: p.rotY, scaleXZ: p.scale * asset.scale, scaleY: p.scale * asset.scale, map: top });
      }
      const lod = new InstancedLod(`${kind}-${vi}`, levelsFor(part, vi), mine.map((p) => matrixFor({ ...p, scale: p.scale * asset.scale }, 1, sink(p))), asset.shadow);
      lods.push(lod);
      group.add(lod.group);
    });
  }

  const tufts = placements.filter((p) => p.kind === 'grass');
  const grassLod = new InstancedLod('grass', [{ maxDistance: 34 * knobs.lodScale, parts: [grassPart(world)] }], tufts.map((p) => matrixFor(p, 1, 0.02)), false);
  lods.push(grassLod);
  group.add(grassLod.group);

  // Catawba rhododendron blooms (DECISIONS S12): open wherever the forest is alive, shut in the Hollow, so every
  // healing ring leaves flowers behind it
  const rand = mulberry32(5);
  const blooms = placements
    .filter((p) => p.kind === 'rhodo')
    .flatMap((p) =>
      Array.from({ length: 7 }, () => {
        const a = rand() * Math.PI * 2;
        const r = (1.0 + rand() * 0.9) * p.scale;
        const x = p.x + Math.cos(a) * r;
        const z = p.z + Math.sin(a) * r;
        const s = 1.1 + rand() * 0.9;
        return new THREE.Matrix4().compose(new THREE.Vector3(x, heightfield.heightAt(p.x, p.z) + (1.1 + rand() * 1.7) * p.scale, z), new THREE.Quaternion().setFromAxisAngle(UP, a), new THREE.Vector3(s, s, s));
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
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const trail = Math.exp(-((trailDistance(x, z) / 1.5) ** 2));
    const mud = Math.exp(-((creekDistance(x, z) / 3.4) ** 2)) * (1 - trail);
    const slope = 1 - normals.getY(i);
    const rock = THREE.MathUtils.smoothstep(slope, 0.22, 0.42) * (1 - trail);
    splat.set([trail, mud, rock], i * 3);
  }
  geo.setAttribute('splat', new THREE.BufferAttribute(splat, 3));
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

/** a truss of rhododendron flowers: a few soft pink blossoms that swell from nothing as the place comes alive */
function bloomPart(world: WorldState): LodPart {
  const petals = [[0, 0, 0, 0.11], [0.1, 0.02, 0.03, 0.085], [-0.08, 0.03, 0.06, 0.08], [0.02, 0.05, -0.1, 0.085], [-0.04, -0.02, -0.07, 0.07]].map(([x, y, z, r]) =>
    new THREE.IcosahedronGeometry(r!, 1).translate(x!, y!, z!),
  );
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.6 });
  const open = world.hollowAt().oneMinus();
  material.colorNode = vec3(0.85, 0.5, 0.67);
  material.emissiveNode = vec3(0.85, 0.5, 0.67).mul(0.12);
  // positionLocal already carries each bloom's place here, so scaling it would drag the flower toward the world's
  // origin (the pink streaks at the edge of a healing). A shut bloom is simply not drawn.
  material.alphaTest = 0.5;
  material.opacityNode = open;
  return { geometry: mergeGeometries(petals), material };
}

/** a tuft of grass: a few tapered blades, darker at the root, swaying from the tip */
function grassPart(world: WorldState): LodPart {
  const blades: THREE.BufferGeometry[] = [];
  const rand = mulberry32(8);
  for (let i = 0; i < 7; i++) {
    const h = 0.28 + rand() * 0.32;
    const blade = new THREE.PlaneGeometry(0.035, h, 1, 3);
    const p = blade.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < p.count; v++) {
      const t = (p.getY(v) + h / 2) / h;
      // taper to a point and lean outward
      p.setXYZ(v, p.getX(v) * (1 - t * 0.85), p.getY(v) + h / 2, t * t * 0.12);
    }
    const a = rand() * Math.PI * 2;
    blade.rotateX((rand() - 0.3) * 0.5).rotateY(a).translate(Math.cos(a) * rand() * 0.12, 0, Math.sin(a) * rand() * 0.12);
    blades.push(blade);
  }
  const geometry = mergeGeometries(blades);
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.85 });
  const tip = uv().y;
  const tint = hash(instanceIndex).mul(0.25).add(0.85);
  const green = mix(vec3(0.1, 0.19, 0.06), vec3(0.42, 0.56, 0.2), tip).mul(tint);
  material.colorNode = hollowed(green as unknown as Vec3Node, world);
  material.emissiveNode = green.mul(0.08);
  const phase = hash(instanceIndex).mul(6.283);
  const bend = tip.mul(tip).mul(0.07);
  material.positionNode = positionLocal.add(vec3(sin(time.mul(1.6).add(phase)).mul(bend), 0, sin(time.mul(1.2).add(phase.mul(1.7))).mul(bend)));
  return { geometry, material };
}
