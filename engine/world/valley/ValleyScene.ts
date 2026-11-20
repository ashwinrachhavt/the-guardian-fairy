/** Builds the creek valley's three.js objects from the layout: terrain, trees, thickets, ground cover, rocks, logs. */
import * as THREE from 'three/webgpu';
import { float, mix, normalWorld, positionWorld, smoothstep, texture, vec3 } from 'three/tsl';
import type { Assets } from '../../core/assets';
import { GRADE } from '../../core/grade';
import type { Vec3Node } from '../../core/tsl';
import type { Knobs } from '../../core/quality';
import { VIEW } from '../../core/view';
import { clustered, splitRow, thinned } from '../../veg/decimate';
import { grounded, InstancedLod, splitVariants, wholeParts, type LodLevel, type LodPart, type ShadowProxy, type ViewCull } from '../../veg/InstancedLod';
import { hollowed, instanceFoot, SWAY, vegetationMaterial, type Sway } from '../../veg/materials';
import { SHADOW_REACH } from '../../sky/sunlight';
import { mulberry32 } from '../../core/random';
import type { WorldState } from '../WorldState';
import type { Circle } from '../Colliders';
import { topMapFromTriangles, type Standable, type TopMap } from '../Standables';
import type { Heightfield } from '../Heightfield';
import { buildCanopy } from './canopy';
import { buildCreek } from './creek';
import { bloomParts, carpetParts, flowerParts, grassParts, type NearFar } from './flora';
import { BEND_HOLLOW, groundAt, paintGroundMap, underCanopy } from './groundMap';
import { buildTerrain } from './terrain';
import { buildValleyHeightfield, scatterValley, SITES, trailDistance, type Placement, type PlacementKind } from './layout';

type TreeKind = 'poplar' | 'birch' | 'hemlock' | 'rhodo';
/**
 * distances: where each baked LOD file hands over to the next (m, high tier; scaled by the tier's lodScale).
 * silhouette: past the last file's distance, the same model with `share` of its leaf cards, each grown by `grow`, out
 * to `to` metres. radius: how far a crown reaches from its trunk (what the view must allow for).
 */
type TreeAsset = { variants: string[]; distances: number[]; silhouette?: { share: number; grow: number; to: number }; xzStretch: number; trunkRadius: number; radius: number };

const TREES: Record<TreeKind, TreeAsset> = {
  poplar: { variants: ['a', 'b'], distances: [20, 55, 150], xzStretch: 1.6, trunkRadius: 0.5, radius: 8 },
  birch: { variants: ['a', 'b'], distances: [18, 55, 150], xzStretch: 1.2, trunkRadius: 0.4, radius: 7 },
  // the hemlock's last baked LOD is still 3,600 triangles: in the mist it is a third of that
  hemlock: { variants: ['a', 'b'], distances: [18, 42, 70], silhouette: { share: 0.32, grow: 1.6, to: 150 }, xzStretch: 1.1, trunkRadius: 0.4, radius: 6 },
  rhodo: { variants: ['a', 'b', 'c'], distances: [13, 30], silhouette: { share: 0.4, grow: 1.45, to: 65 }, xzStretch: 1.4, trunkRadius: 1.0, radius: 3 },
};
/** which baked LOD casts the shadows (the full model's crown, at a fifth of the triangles) */
const TREE_SHADOW_LOD = 1;

/**
 * near: within this distance the full model (m); beyond it `far`, out to `cull`.
 * far: 'file' = a decimated copy baked beside it; 'cheapest' = the set's lightest variant; 'clustered' = the model
 * with its vertices merged on a grid of that many metres (solid things only); 'same' = no far model.
 * shadow: the far model casts for it, in the shadow pass only.
 * row: the scan is several plants in one mesh, side by side: cut it at gaps of this many metres.
 */
type PropAsset = {
  file: string;
  split: boolean;
  near: number;
  cull: number;
  far: 'file' | 'cheapest' | 'same' | { clustered: number };
  /** past this distance the far model keeps only this share of its cards, each grown to hold the outline */
  thin?: { from: number; share: number; grow: number };
  shadow: boolean;
  scale: number;
  sway: Sway;
  solid?: boolean;
  petals?: boolean;
  row?: number;
};
const PROPS: Record<Exclude<PlacementKind, TreeKind | 'grass' | 'carpet'>, PropAsset> = {
  fern: { file: 'fern_02', split: true, near: 8, cull: 30, far: 'cheapest', thin: { from: 13, share: 0.45, grow: 1.35 }, shadow: false, scale: 1.25, sway: SWAY.plant },
  moss: { file: 'moss_01', split: true, near: 20, cull: 20, far: 'same', shadow: false, scale: 4, sway: SWAY.none },
  sorrel: { file: 'shrub_sorrel_01', split: true, near: 7, cull: 28, far: 'cheapest', shadow: false, scale: 3.2, sway: SWAY.plant, petals: true },
  rock: { file: 'rock_moss_set_02', split: true, near: 10, cull: 150, far: 'file', shadow: true, scale: 1, sway: SWAY.none, solid: true },
  log: { file: 'dead_tree_trunk', split: false, near: 18, cull: 110, far: { clustered: 0.09 }, shadow: true, scale: 1, sway: SWAY.none, solid: true },
  stump: { file: 'tree_stump_01', split: false, near: 18, cull: 90, far: { clustered: 0.11 }, shadow: true, scale: 1, sway: SWAY.none, solid: true },
  // the small plants are scanned at life size; the storybook cove grows them a little larger, not twice over: a
  // dandelion the height of her shin, a periwinkle flower the width of two fingers
  dandelion: { file: 'dandelion_01', split: true, near: 8, cull: 26, far: 'cheapest', shadow: false, scale: 1.8, sway: SWAY.plant, petals: true },
  periwinkle: { file: 'periwinkle_plant', split: true, near: 8, cull: 26, far: 'cheapest', shadow: false, scale: 1.35, sway: SWAY.plant, petals: true },
  nettle: { file: 'nettle_plant', split: true, near: 9, cull: 22, far: 'cheapest', shadow: false, scale: 2.6, sway: SWAY.plant },
  seedling: { file: 'weed_plant_02', split: true, near: 9, cull: 22, far: 'cheapest', shadow: false, scale: 1.7, sway: SWAY.plant },
  sapling: { file: 'shrub_04', split: false, near: 30, cull: 30, far: 'same', shadow: false, scale: 2.4, sway: SWAY.bush, row: 0.012 },
  boulder: { file: 'rock_moss_set_01', split: true, near: 12, cull: 150, far: 'file', shadow: true, scale: 1, sway: SWAY.none, solid: true },
  brokenLog: { file: 'dead_tree_trunk_02', split: false, near: 18, cull: 70, far: { clustered: 0.13 }, shadow: true, scale: 1, sway: SWAY.none, solid: true },
  rottedStump: { file: 'tree_stump_02', split: false, near: 18, cull: 55, far: { clustered: 0.11 }, shadow: true, scale: 1, sway: SWAY.none, solid: true },
  branch: { file: 'dry_branches_medium_01', split: true, near: 28, cull: 28, far: 'same', shadow: false, scale: 1.3, sway: SWAY.none },
};

/** the made flora (flora.ts): the full part within `near` metres, the light one out to `cull` */
const MADE = {
  grass: { near: 13, cull: 34 },
  flower: { near: 12, cull: 40 },
  carpet: { near: 11, cull: 26 },
  bloom: { near: 8, cull: 46 },
} as const;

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
const BLOOMS_PER_BUSH = 18;
const MEADOW_GRASS_SCALE = 1.15;
/** at full density; each drift is 8 to 18 clumps of five flowers */
const MEADOW_FLOWER_DRIFTS = 34;
/** half the camera's vertical field of view (55°), in radians */
const HALF_FOV = THREE.MathUtils.degToRad(27.5);

/** 0..1: how much this ground belongs to the meadow, with a wandering edge so the sward does not end on a circle */
function meadowWeight(x: number, z: number): number {
  const m = SITES.meadow;
  const wander = Math.sin(x * 0.31 + z * 0.17) * 1.6 + Math.sin(x * 0.11 - z * 0.23 + 1.7) * 2.2;
  return 1 - THREE.MathUtils.smoothstep(Math.hypot(x - m.x, z - m.z) + wander, m.radius * 0.85, m.radius * 1.3);
}

/** small low things (ground cover, cobbles) that would hide something lying on the ground */
const COVERS = new Set<PlacementKind>(['carpet', 'fern', 'sorrel', 'moss', 'grass', 'seedling', 'nettle', 'dandelion', 'periwinkle', 'branch']);
/** how far ground cover keeps from a `keepClear` point (m) */
const KEEP_CLEAR = 0.9;

/**
 * `extras`: authored placements laid over the scatter, the same on every tier (free roam's high rocks).
 * `keepClear`: where small things lie on the ground for her to find (free roam's finds, the grove's objects): no fern,
 * leaf cover or loose cobble grows over them.
 */
export async function buildValley(assets: Assets, knobs: Knobs, world: WorldState, extras: readonly Placement[] = [], keepClear: readonly { x: number; z: number }[] = []): Promise<Valley> {
  const group = new THREE.Group();
  group.name = 'valley';
  const heightfield = buildValleyHeightfield();
  const covers = (p: Placement) => COVERS.has(p.kind) || !!p.loose;
  const placements = [...scatterValley(knobs.density).filter((p) => !covers(p) || !keepClear.some((k) => Math.hypot(p.x - k.x, p.z - k.z) < KEEP_CLEAR * Math.max(1, p.scale))), ...extras];
  // the ground map must be painted before any ground material samples it
  paintGroundMap(buildCanopy(placements), meadowWeight);
  const creek = buildCreek(heightfield, world);
  group.add(await buildTerrain(heightfield, assets, world), creek.group);

  const colliders: Circle[] = [];
  const boulders: Circle[] = [];
  const standables: Standable[] = [];
  const lods: InstancedLod[] = [];
  const add = (lod: InstancedLod) => {
    lods.push(lod);
    group.add(lod.group);
  };
  const scaled = (metres: number) => metres * knobs.lodScale;
  SHADOW_REACH.value = knobs.shadowReach;
  const matrixFor = (p: Placement, stretch: number, sink: number) => {
    const s = p.scale;
    const xz = s * stretch * (p.girth ?? 1);
    return new THREE.Matrix4().compose(
      new THREE.Vector3(p.x, heightfield.heightAt(p.x, p.z) - sink + (p.lift ?? 0), p.z),
      new THREE.Quaternion().setFromAxisAngle(UP, p.rotY),
      new THREE.Vector3(xz, s, xz),
    );
  };
  const nearFar = (name: string, parts: NearFar, range: { near: number; cull: number }, matrices: THREE.Matrix4[], feet?: ArrayLike<number>) =>
    add(new InstancedLod(name, [{ maxDistance: scaled(range.near), parts: [parts.near] }, { maxDistance: scaled(range.cull), parts: [parts.far] }], matrices, false, 1.5, feet));

  /** where trusses can sit on each rhododendron model: points on the outside of its foliage, in the model's own space */
  const rhodoShell: THREE.Vector3[][] = [];

  for (const [kind, asset] of Object.entries(TREES) as [TreeKind, TreeAsset][]) {
    await Promise.all(
      asset.variants.map(async (variant, vi) => {
        const files = await Promise.all(asset.distances.map((_, lod) => assets.loadGLTF(`/assets/veg/trees/${kind}_${variant}_lod${lod}.glb`)));
        const lod0 = wholeParts(files[0]!.scene).map((part) => ({ ...part, material: treeMaterial(kind, part.material, world) }));
        // every LOD shares the LOD0 materials (same textures, one GPU copy)
        const partsOf = (lod: number): LodPart[] =>
          wholeParts(files[lod]!.scene).map((part) => ({ geometry: part.geometry, material: lod0.find((p) => p.material.name === part.material.name)?.material ?? treeMaterial(kind, part.material, world) }));
        const levels: LodLevel[] = [{ maxDistance: scaled(asset.distances[0]!), parts: lod0 }, ...asset.distances.slice(1).map((d, i) => ({ maxDistance: scaled(d), parts: partsOf(i + 1) }))];
        if (asset.silhouette) {
          const { share, grow, to } = asset.silhouette;
          const last = levels[levels.length - 1]!.parts;
          levels.push({ maxDistance: scaled(to), parts: last.map((part) => ({ geometry: /leaves/i.test(part.material.name) ? thinned(part.geometry, share, grow) : clustered(part.geometry, 0.5), material: part.material })) });
        }
        const shadow: ShadowProxy = { maxDistance: knobs.shadowReach, parts: levels[Math.min(TREE_SHADOW_LOD, levels.length - 1)]!.parts };
        if (kind === 'rhodo') rhodoShell[vi] = foliageShell(lod0.find((p) => /leaves/i.test(p.material.name))?.geometry ?? lod0[0]!.geometry);
        const mine = placements.filter((p) => p.kind === kind && p.variant % asset.variants.length === vi);
        for (const p of mine) colliders.push({ x: p.x, z: p.z, r: asset.trunkRadius * p.scale * (p.girth ?? 1) });
        add(new InstancedLod(`${kind}-${variant}`, levels, mine.map((p) => matrixFor(p, asset.xzStretch, 0.15)), shadow, asset.radius));
      }),
    );
  }

  for (const [kind, asset] of Object.entries(PROPS) as [keyof typeof PROPS, PropAsset][]) {
    const gltf = await assets.loadGLTF(`/assets/veg/props/${asset.file}.glb`);
    const whole = asset.split ? splitVariants(gltf.scene) : [firstPart(wholeParts(gltf.scene))];
    const variants: LodPart[] = asset.row ? splitRow(whole[0]!.geometry, asset.row).map((geometry) => grounded({ geometry, material: whole[0]!.material })) : whole;
    const baked = asset.far === 'file' ? splitVariants((await assets.loadGLTF(`/assets/veg/props/${asset.file}_far.glb`)).scene) : null;
    const stone = kind === 'rock' || kind === 'boulder';
    for (const v of [...variants, ...(baked ?? [])]) v.material = stone ? mossyRock(v.material, world) : vegetationMaterial(v.material, asset.sway, world, false, { floor: true, petals: asset.petals });
    const cheapest = variants.reduce((a, b) => (triangles(b) < triangles(a) ? b : a));
    const farOf = (part: LodPart, vi: number): LodPart | null => {
      if (asset.far === 'same') return null;
      if (asset.far === 'cheapest') return cheapest;
      if (asset.far === 'file') return { geometry: baked![vi]?.geometry ?? part.geometry, material: part.material }; // 'file' loaded it above
      return { geometry: clustered(part.geometry, asset.far.clustered), material: part.material };
    };
    const pooled = asset.far === 'cheapest';
    const sink = (p: Placement) => (kind === 'rock' ? 0.32 * p.scale : kind === 'boulder' ? 0.22 * p.scale : 0.02);
    const place = (p: Placement) => matrixFor({ ...p, scale: p.scale * asset.scale }, 1, sink(p));
    variants.forEach((part, vi) => {
      const mine = placements.filter((p) => p.kind === kind && p.variant % variants.length === vi);
      if (!mine.length) return;
      if (kind === 'rock') for (const p of mine) if (p.scale > 0.9) boulders.push({ x: p.x, z: p.z, r: 0.45 * p.scale });
      if (kind === 'boulder') for (const p of mine) boulders.push({ x: p.x, z: p.z, r: 1.1 * p.scale });
      // she walks through a sapling's leaves, but the camera's arm stops short of its heart
      if (kind === 'sapling') for (const p of mine) boulders.push({ x: p.x, z: p.z, r: 0.25 * p.scale * asset.scale });
      if (asset.solid) {
        const top = topMap(part.geometry);
        for (const p of mine) if (!p.loose) standables.push({ x: p.x, z: p.z, baseY: heightfield.heightAt(p.x, p.z) - sink(p) + (p.lift ?? 0), rotY: p.rotY, scaleXZ: p.scale * asset.scale, scaleY: p.scale * asset.scale, map: top });
      }
      const far = farOf(part, vi);
      // a set whose far model is one shared plant draws it once for the whole kind (below), not once per variant
      const levels: LodLevel[] = pooled ? [{ maxDistance: scaled(asset.near), parts: [part] }] : far ? [{ maxDistance: scaled(asset.near), parts: [part] }, { maxDistance: scaled(asset.cull), parts: [far] }] : [{ maxDistance: scaled(asset.cull), parts: [part] }];
      const shadow = asset.shadow ? { maxDistance: knobs.shadowReach, parts: [far ?? part] } : false;
      add(new InstancedLod(`${kind}-${vi}`, levels, mine.map(place), shadow, stone || asset.solid ? 3 : 1.5));
    });
    if (pooled) {
      const all = placements.filter((p) => p.kind === kind);
      const levels: LodLevel[] = [{ maxDistance: scaled(asset.near), parts: [] }];
      if (asset.thin) levels.push({ maxDistance: scaled(asset.thin.from), parts: [cheapest] }, { maxDistance: scaled(asset.cull), parts: [{ geometry: thinned(cheapest.geometry, asset.thin.share, asset.thin.grow), material: cheapest.material }] });
      else levels.push({ maxDistance: scaled(asset.cull), parts: [cheapest] });
      if (all.length) add(new InstancedLod(`${kind}-far`, levels, all.map(place), false));
    }
  }

  // meadow grass stands taller and fuller than the tufts at the trail's edge
  const tufts = placements.filter((p) => p.kind === 'grass').map((p) => (meadowWeight(p.x, p.z) > 0.3 ? { ...p, scale: p.scale * MEADOW_GRASS_SCALE } : p));
  nearFar('grass', grassParts(world), MADE.grass, tufts.map((p) => matrixFor(p, 1, 0.02)));
  nearFar('carpet', carpetParts(world), MADE.carpet, placements.filter((p) => p.kind === 'carpet').map((p) => matrixFor(p, 1, 0.01)));

  // meadow flowers, in drifts: a few dozen clumps, never a carpet
  const meadowRand = mulberry32(19);
  const flowers: THREE.Matrix4[] = [];
  for (let drift = 0; drift < Math.round(MEADOW_FLOWER_DRIFTS * knobs.density); drift++) {
    const a = meadowRand() * Math.PI * 2;
    const r = Math.sqrt(meadowRand()) * SITES.meadow.radius;
    const cx = SITES.meadow.x + Math.cos(a) * r;
    const cz = SITES.meadow.z + Math.sin(a) * r;
    const clumps = 8 + Math.floor(meadowRand() * 11);
    for (let k = 0; k < clumps; k++) {
      const x = cx + (meadowRand() + meadowRand() - 1) * 2.2;
      const z = cz + (meadowRand() + meadowRand() - 1) * 2.2;
      const rotY = meadowRand() * Math.PI * 2;
      const scale = 0.85 + meadowRand() * 0.4;
      if (trailDistance(x, z) < 0.9 || meadowWeight(x, z) < 0.3) continue;
      flowers.push(matrixFor({ kind: 'grass', variant: 0, x, z, rotY, scale }, 1, 0));
    }
  }
  nearFar('flower', flowerParts(world), MADE.flower, flowers);

  // Catawba rhododendron blooms (DECISIONS S12): pink wherever the forest is alive, fewer and paper-white in the
  // Hollow, so every healing ring leaves flowers behind it. Each truss sits on the outside of its bush's own foliage
  // and faces out and up.
  const rand = mulberry32(5);
  const outward = new THREE.Vector3();
  const blooms: THREE.Matrix4[] = [];
  const bloomFeet: number[] = [];
  for (const p of placements) {
    if (p.kind !== 'rhodo') continue;
    const shell = rhodoShell[p.variant % TREES.rhodo.variants.length];
    if (!shell?.length) continue;
    const bush = matrixFor(p, TREES.rhodo.xzStretch, 0.15);
    const foot = heightfield.heightAt(p.x, p.z) - 0.15;
    for (let k = 0; k < BLOOMS_PER_BUSH; k++) {
      const at = shell[Math.floor(rand() * shell.length)]!.clone().applyMatrix4(bush);
      outward.set(at.x - p.x, 0, at.z - p.z).normalize().multiplyScalar(0.5).setY(0.86).normalize();
      const s = 0.95 + rand() * 0.5;
      blooms.push(new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromUnitVectors(UP, outward), new THREE.Vector3(s, s, s)));
      bloomFeet.push(foot);
    }
  }
  nearFar('bloom', bloomParts(world), MADE.bloom, blooms, bloomFeet);

  const view: ViewCull = { reach: Infinity, wedge: true, near: 9 };
  let tick = 0;
  return {
    group,
    heightfield,
    colliders,
    cameraBlockers: [...colliders, ...boulders],
    standables,
    setSkyTint: (hex) => void creek.skyTint.value.setHex(hex),
    update(camera, forward) {
      // what the frame can hold: a wedge either side of where she looks, cut short when she looks at her feet, and
      // everything close when the camera is high above the ground
      const above = Math.max(1, camera.y - heightfield.heightAt(camera.x, camera.z));
      const down = -VIEW.pitch;
      view.wedge = VIEW.pitch < 0.3;
      view.near = Math.max(6, above * 4);
      view.reach = down > HALF_FOV + 0.05 ? (above / Math.tan(down - HALF_FOV)) * 2 + 12 : Infinity;
      // a third of the groups re-sort on any one frame, so a turn of the head is never one long frame
      tick++;
      lods.forEach((lod, i) => {
        if ((i + tick) % 3 === 0) lod.update(camera, forward, view);
      });
      // the grade lets go where she stands on hollow ground (the picture is graded as a whole)
      GRADE.hollow.value = world.hollowAtPoint(camera.x, camera.z);
      BEND_HOLLOW.value = world.hollowAtPoint(SITES.riverBend.x, SITES.riverBend.z);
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

/**
 * Points on the outside of a bush's foliage: for each direction out from its middle, the farthest leaf triangle's
 * centre (a triangle's centre is on the leaf; its corners may be the card's clear margin). Upper half only.
 */
function foliageShell(leaves: THREE.BufferGeometry): THREE.Vector3[] {
  const position = leaves.getAttribute('position');
  const index = leaves.index?.array;
  leaves.computeBoundingBox();
  const box = leaves.boundingBox!; // just computed
  const middle = new THREE.Vector3((box.min.x + box.max.x) / 2, box.min.y + (box.max.y - box.min.y) * 0.45, (box.min.z + box.max.z) / 2);
  const best = new Map<string, { at: THREE.Vector3; far: number }>();
  const corner = new THREE.Vector3();
  const count = index ? index.length : position.count;
  for (let t = 0; t + 2 < count; t += 3) {
    const at = new THREE.Vector3();
    for (let k = 0; k < 3; k++) at.add(corner.fromBufferAttribute(position, index ? index[t + k]! : t + k));
    at.multiplyScalar(1 / 3);
    const out = at.clone().sub(middle);
    const far = out.length();
    const rise = Math.asin(THREE.MathUtils.clamp(out.y / far, -1, 1));
    if (rise < -0.1) continue;
    const key = `${Math.round((Math.atan2(out.z, out.x) / Math.PI) * 7)}:${Math.round(rise * 3.2)}`;
    if (far > (best.get(key)?.far ?? 0)) best.set(key, { at, far });
  }
  return [...best.values()].map((b) => b.at);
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
  // a stone in or beside the creek is washed clean of moss and dark and glossy low down, where the water reaches it
  const byWater = smoothstep(0.55, 0.95, groundAt().g);
  const low = smoothstep(0.75, 0.2, positionWorld.y.sub(instanceFoot));
  const wet = byWater.mul(low.mul(0.75).add(0.25));
  const mossy = smoothstep(0.5, 0.85, normalWorld.y).mul(byWater.mul(0.7).oneMinus());
  const dry = mix(granite, vec3(0.2, 0.3, 0.09).mul(lum.mul(1.6).add(0.4)), mossy);
  m.colorNode = hollowed(mix(dry, dry.mul(vec3(0.42, 0.45, 0.47)), wet) as unknown as Vec3Node, world);
  m.roughnessNode = mix(float(0.9), float(0.32), wet);
  underCanopy(m);
  moss.set(source, m);
  return m;
}
