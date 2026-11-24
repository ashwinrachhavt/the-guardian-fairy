/**
 * The creek valley (PRODUCT_SPEC §5.3): one authored Smokies cove. The creek runs from the falls at the valley head
 * (−Z) to the trailhead (+Z). Pure functions and data only, so it is testable and every run is identical.
 * Units: metres. Y up. Sage enters at the trailhead facing −Z.
 */
import { Heightfield } from '../Heightfield';
import { mulberry32 } from '../../core/random';
import type { Spot } from '../types';
import { buildCanopy, type Canopy } from './canopy';
import { scatterCreekAndGrove } from './creekScatter';

export const VALLEY = {
  sizeX: 300,
  sizeZ: 420,
  /** play area along the valley (m) */
  zMin: -158,
  zMax: 186,
  fallsZ: -152,
};

export type SiteId = 'riverBend' | 'glassGrove' | 'meadow' | 'falls';
export type Site = { x: number; z: number; radius: number; clearing: boolean };

export const creekX = (z: number) => 10 * Math.sin(z * 0.017) + 5 * Math.sin(z * 0.043 + 1.3);
export const halfWidth = (z: number) => 38 + 10 * Math.sin(z * 0.011 + 0.5);
const smoothstep = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** half the creek's width at the waterline where it runs at its usual width (m); the river bend keeps this */
export const WATER_HALF_WIDTH = 1.8;
/** the creek's slow pools, where it spreads: [z, half width at the widest, metres it takes to widen and narrow] */
const POOLS: readonly (readonly [number, number, number])[] = [[138, 2.8, 4.5], [80, 3.0, 5.5], [30, 3.05, 6], [-56, 2.9, 5.5], [-116, 2.7, 4.5]];
/** the riffles, where the bed steepens and the creek narrows and breaks white: [z, metres either way] */
export const RIFFLES: readonly (readonly [number, number])[] = [[163, 3], [125, 2.4], [93, 2.6], [57, 3], [3, 3], [-24, 2.6], [-87, 3], [-129, 2.4]];
/** the plunge pool under the falls: a bowl wider than the creek, its water level with its outflow. It lies in front of the keeper's cave, where the water comes down off the cave's lip */
export const PLUNGE_POOL = { z: VALLEY.fallsZ + 11, halfLength: 4.6, halfWidth: 3.3, depth: 1.1 } as const;
/** 0..1: how much of a riffle the creek is at this z */
export const riffleAt = (z: number) => RIFFLES.reduce((r, [rz, reach]) => Math.max(r, Math.exp(-(((z - rz) / reach) ** 2))), 0);
/** 0..1: how far inside the plunge pool this z is */
const inPlunge = (z: number) => Math.max(0, 1 - ((z - PLUNGE_POOL.z) / PLUNGE_POOL.halfLength) ** 2);

/** half the creek's width at its waterline at this z (m): wide still pools, narrow white riffles, never ruled */
export function waterHalfWidth(z: number): number {
  let w = WATER_HALF_WIDTH + 0.14 * Math.sin(z * 0.23 + 1.1) + 0.08 * Math.sin(z * 0.57 + 0.4);
  for (const [pz, widest, reach] of POOLS) w += (widest - WATER_HALF_WIDTH) * Math.exp(-(((z - pz) / reach) ** 2));
  w -= 0.55 * riffleAt(z);
  return Math.max(w, PLUNGE_POOL.halfWidth * Math.sqrt(inPlunge(z)));
}

/** metres from where the bank would be if the creek ran at its usual width: placements keep off the water by this */
export const bankDistance = (x: number, z: number) => creekDistance(x, z) - Math.max(0, waterHalfWidth(z) - WATER_HALF_WIDTH);

export const SITES: Record<SiteId, Site> = {
  riverBend: { x: creekX(110) + 6, z: 110, radius: 11, clearing: true },
  glassGrove: { x: creekX(28) + 24, z: 28, radius: 20, clearing: false },
  meadow: { x: creekX(-52) - 24, z: -52, radius: 16, clearing: true },
  falls: { x: creekX(-146), z: -146, radius: 12, clearing: true },
};

/** where Granny's five note pages lie in the glass grove (offsets from its centre, metres) */
export const NOTE_PAGE_SPOTS: readonly { x: number; z: number }[] = [
  [-9, 9], [8, 12], [13, -3], [2, -13], [-12, -6],
].map(([dx, dz]) => ({ x: SITES.glassGrove.x + dx!, z: SITES.glassGrove.z + dz! }));

export type HideKind = 'water' | 'stump' | 'boulder' | 'log' | 'thicket';
/** a chosen spot and what the thing hidden there lies beside; `stood`: its landmark is authored elsewhere, so none is stood for it */
export type Hide = { x: number; z: number; beside: HideKind; stood?: true };
const fromGrove = (dx: number, dz: number, beside: HideKind): Hide => ({ x: SITES.glassGrove.x + dx, z: SITES.glassGrove.z + dz, beside });
/** her sitting rock: a low boulder in the river bend's clearing, looking over the water (game/wanderFinds.ts stands it) */
export const SITTING_ROCK_AT = { x: SITES.riverBend.x - 1.3, z: SITES.riverBend.z + 3 };
/**
 * Where the grove's five answers are hidden (author, 2026-11-23: no sense of a hunt while they lay round the grove, so
 * they are hidden across the whole valley she has walked). Each tree's `where` line names a place she has seen or can
 * find on the map: the river's stone at the first still pool below the trailhead, the acorn by the stump at the
 * trailhead, the feather under her sitting rock at the river bend, the frond by a fallen tree on the far bank where no
 * trail runs, across the white water between the bend and the grove. Only the bloom is near, at the laurel on the
 * slope beside the grove, so the first answer comes quickly and teaches the rest.
 */
export const GROVE_HIDES = {
  stone: { x: creekX(138) + 1, z: 138, beside: 'water' },
  acorn: { x: creekX(175) + 18.5, z: 175, beside: 'stump' },
  feather: { x: SITTING_ROCK_AT.x + 1.5, z: SITTING_ROCK_AT.z - 2.2, beside: 'boulder', stood: true },
  frond: { x: creekX(55) - 21, z: 55, beside: 'log' },
  bloom: fromGrove(16, -16, 'thicket'),
} as const satisfies Record<string, Hide>;
/** nothing is hidden south of this (z): 6 m short of the mist that closes the grove, so she never searches against the wall */
export const GROVE_HIDE_SOUTH_LIMIT = SITES.glassGrove.z - SITES.glassGrove.radius - 12 + 6;
/** the prop stood at a hiding place when the scatter grew none there, so the riddle's place is real on every tier */
const HIDE_PROP: Readonly<Partial<Record<HideKind, { kind: PlacementKind; scale: number; clear: number }>>> = {
  stump: { kind: 'stump', scale: 1.25, clear: 2.4 },
  boulder: { kind: 'boulder', scale: 0.8, clear: 3.4 },
  log: { kind: 'brokenLog', scale: 1.1, clear: 3.4 },
};

/**
 * Where the river's five word-stones lie, in the order of its verse: [metres along the valley from the bend (+ = back
 * toward the trailhead), metres out from the creek on the trail's side]. She carries each one back to the stepping
 * stones at the bend before she fetches the next, so the walk is a fan of short trips that alternate upstream and
 * downstream, each a little further than the last. The fourth lies tucked low by the water below the bend, the one
 * she has to look for. The scatter keeps every one of them clear of trunks, thickets and boulders.
 */
export const WORD_STONE_OFFSETS: readonly (readonly [number, number])[] = [[4, 5.8], [-3.5, 4.6], [6.5, 6.6], [-6, 4.4], [9, 5.2]];
export const WORD_STONE_SPOTS: readonly { x: number; z: number }[] = WORD_STONE_OFFSETS.map(([along, out]) => ({ x: creekX(SITES.riverBend.z + along) + out, z: SITES.riverBend.z + along }));
/** where she stands on the bank to set a word-stone down, at the near end of the stepping stones */
export const WORD_STONE_STAND = { x: creekX(SITES.riverBend.z + 1.2) + 3.6, z: SITES.riverBend.z + 1.2 };

/** where the four animals of Chapter 3 are at home, around the meadow: before their voices are lost, and once every one is back */
export const MEADOW_ANIMALS = {
  deer: { x: SITES.meadow.x - 7, z: SITES.meadow.z - 5 },
  frog: { x: SITES.meadow.x + 6, z: SITES.meadow.z + 6 },
  raven: { x: SITES.meadow.x + 7, z: SITES.meadow.z - 6 },
  hummingbird: { x: SITES.meadow.x - 5, z: SITES.meadow.z + 7 },
} as const;
export type AnimalPlace = { x: number; z: number; /** what it faces */ toward: { x: number; z: number } };
export type AnimalPlaces = Readonly<Record<keyof typeof MEADOW_ANIMALS, AnimalPlace>>;
const facingMeadow = (at: { x: number; z: number }): AnimalPlace => ({ ...at, toward: SITES.meadow });
export const ANIMALS_AT_HOME: AnimalPlaces = {
  deer: facingMeadow(MEADOW_ANIMALS.deer),
  frog: facingMeadow(MEADOW_ANIMALS.frog),
  raven: facingMeadow(MEADOW_ANIMALS.raven),
  hummingbird: facingMeadow(MEADOW_ANIMALS.hummingbird),
};
/** the laurel the hummingbird hovers at, beside the ford (stood with the valley, so it is there on every tier) */
export const FORD_LAUREL = { x: creekX(-14) + 12.6, z: -14.6 };
/**
 * Where the animals are while their voices are lost (author, 2026-11-23: they were all in one place, so there was
 * nothing to find). Only the deer kept to the meadow. The frog went to still water, on the bank of the wide pool
 * beside the glass grove; the raven flew down the valley to her sitting rock at the river bend; the hummingbird
 * stopped at a laurel beside the ford. Each is at a place the map names, 45 to 140 m from the next.
 */
export const ANIMALS_WANDERED: AnimalPlaces = {
  deer: ANIMALS_AT_HOME.deer,
  frog: { x: creekX(30) + waterHalfWidth(30) + 1, z: 30, toward: SITES.glassGrove },
  raven: { ...SITTING_ROCK_AT, toward: { x: SITES.riverBend.x + 4, z: SITES.riverBend.z - 6 } },
  hummingbird: { x: creekX(-14) + 10, z: -14, toward: FORD_LAUREL },
};

/** the walking trail, trailhead to falls (crosses the creek once, before the meadow) */
export const TRAIL: readonly (readonly [number, number])[] = [
  [creekX(182) + 14, 182],
  [creekX(150) + 11, 150],
  [creekX(122) + 9, 122],
  [SITES.riverBend.x + 4, SITES.riverBend.z - 6],
  [creekX(80) + 12, 80],
  [creekX(50) + 16, 50],
  [SITES.glassGrove.x - 4, SITES.glassGrove.z],
  [creekX(0) + 10, 0],
  [creekX(-20) + 2, -20],
  [creekX(-30) - 8, -30],
  [SITES.meadow.x + 6, SITES.meadow.z + 4],
  [creekX(-85) - 12, -85],
  [creekX(-115) - 9, -115],
  [creekX(-138) - 6, -138],
];

/** Bigfoot's den: in the cave behind the waterfall (the author's story, chapter five), on the creek's own line */
export const DEN = { x: creekX(VALLEY.fallsZ + 2.5), z: VALLEY.fallsZ + 2.5 };

/**
 * The cave's floor (SCOPE_PLAN §4): a shelf of rock at the foot of the cliff, about 1.5 m above the banks and 3.6 m above the pool's bed in front of it
 * (too high to hop, and within the 4 m she can rise from anywhere across the mouth), with the den on top. She cannot walk or jump up it; she rises to it, through the falling water or beside it. A
 * rounded rectangle with a ragged edge; `rise` is its flat top above the ground at the den.
 */
export const DEN_LEDGE = { x: DEN.x, z: DEN.z - 0.3, halfX: 6.8, halfZ: 5.8, corner: 2.2, rise: 2.5 } as const;

/**
 * The cave over that shelf: a roof of rock reaching out from the top of the cliff, with the creek running over it
 * and falling from its lip as a curtain across the mouth; a wall down each side and a jamb at each side of the mouth,
 * so the mouth is narrower than the cave. All in metres; x is measured from the den, heights from the shelf's top.
 */
export const DEN_CAVE = {
  /** the roof's front edge, where the water leaves it */
  lipZ: DEN_LEDGE.z + DEN_LEDGE.halfZ + 1.3,
  /** the cliff the roof grows out of, and where the creek comes to the cliff's top */
  backZ: VALLEY.fallsZ - 8,
  cliffTopZ: VALLEY.fallsZ - 7,
  /** inner faces of the side walls, and their outer faces */
  innerX: 6.3,
  outerX: 8.6,
  /** the mouth's half width between the jambs */
  mouthX: 5.2,
  /** how far back from the lip the jambs go */
  jambDepth: 2.2,
  /** the roof's underside above the shelf */
  height: 4.7,
} as const;

/** she walks no further up the valley than the foot of the falls: the steep ground above it is the valley's head */
export const HEAD_OF_VALLEY_Z = VALLEY.fallsZ - 2;

/** signed distance (m) from the ledge's edge: negative on top of it, positive outside */
export function denLedgeDistance(x: number, z: number): number {
  const { halfX, halfZ, corner } = DEN_LEDGE;
  const dx = x - DEN_LEDGE.x;
  const dz = z - DEN_LEDGE.z;
  const qx = Math.abs(dx) - (halfX - corner);
  const qz = Math.abs(dz) - (halfZ - corner);
  const box = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - corner;
  // the rock's edge is broken: it wanders a hand or two in and out along its length
  const a = Math.atan2(dz, dx);
  return box - (Math.sin(a * 5 + 0.6) * 0.42 + Math.sin(a * 11 + 2.1) * 0.2 + Math.sin(a * 19 + 0.9) * 0.08);
}

/**
 * The keeper's hoard lies in heaps, not strewn: against the stones at the back of the ledge and close at his sides,
 * clear of where she sits with him. `dx`/`dz` from DEN, `jars` in each; `stone` heaps lean on a boulder behind them.
 */
export const HOARD_HEAPS: readonly { dx: number; dz: number; jars: number; stone: boolean }[] = [
  { dx: -2.5, dz: -3.3, jars: 22, stone: true },
  { dx: 1.1, dz: -4.1, jars: 22, stone: true },
  { dx: 3.1, dz: -2.4, jars: 16, stone: true },
  { dx: -3.3, dz: 0.7, jars: 16, stone: false },
  { dx: -1.3, dz: 1.3, jars: 14, stone: false },
  { dx: 1.7, dz: -0.3, jars: 12, stone: false },
];

/** how far from the ledge's middle its edge lies along `angle` (radians from +x toward +z), found by halving (m) */
export function ledgeRimRadius(angle: number): number {
  let lo = 0;
  let hi = 14;
  for (let i = 0; i < 30; i++) {
    const r = (lo + hi) / 2;
    if (denLedgeDistance(DEN_LEDGE.x + Math.cos(angle) * r, DEN_LEDGE.z + Math.sin(angle) * r) < 0) lo = r;
    else hi = r;
  }
  return lo;
}

/** on the ledge, or within `pad` metres of its edge */
export const onDenLedge = (x: number, z: number, pad = 0) => denLedgeDistance(x, z) < pad;

/** the seven signs of his passing, meadow to den, a little off the trail (yaw: the way he was walking) */
export const CLUES: readonly { x: number; z: number; yaw: number }[] = (() => {
  const path: [number, number][] = [[SITES.meadow.x + 2, SITES.meadow.z - 12], ...TRAIL.slice(11).map(([x, z]) => [x, z] as [number, number]), [DEN.x - 5.5, PLUNGE_POOL.z + 1]];
  const lengths = path.slice(1).map(([x, z], i) => Math.hypot(x - path[i]![0], z - path[i]![1]));
  const total = lengths.reduce((a, b) => a + b, 0);
  return Array.from({ length: 7 }, (_, k) => {
    let d = (total * (k + 0.5)) / 7;
    let i = 0;
    while (i < lengths.length - 1 && d > lengths[i]!) d -= lengths[i++]!;
    const [ax, az] = path[i]!;
    const [bx, bz] = path[i + 1]!;
    const t = d / lengths[i]!;
    const side = k % 2 === 0 ? 1.6 : -1.6;
    const len = lengths[i]!;
    return { x: ax + (bx - ax) * t + (-(bz - az) / len) * side, z: az + (bz - az) * t + ((bx - ax) / len) * side, yaw: Math.atan2(bx - ax, bz - az) };
  });
})();

/** distance from (x, z) to the trail polyline */
export function trailDistance(x: number, z: number): number {
  let best = Infinity;
  for (let i = 0; i < TRAIL.length - 1; i++) {
    const [ax, az] = TRAIL[i]!;
    const [bx, bz] = TRAIL[i + 1]!;
    const dx = bx - ax;
    const dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - (ax + dx * t), z - (az + dz * t)));
  }
  return best;
}

export const creekDistance = (x: number, z: number) => Math.abs(x - creekX(z));

function noise(x: number, z: number): number {
  return Math.sin(x * 0.13 + z * 0.07) * 0.35 + Math.sin(x * 0.041 - z * 0.093 + 2) * 0.6 + Math.sin(x * 0.29 + z * 0.31) * 0.12;
}

/** how deep the creek's bed is cut below its banks along its middle (m), and how wide the cut spreads for its waterline */
const CARVE_DEPTH = 1.15;
const CARVE_SPREAD = 1.5;

export function valleyHeight(x: number, z: number): number {
  const floor = (200 - z) * 0.045 + 9 * smoothstep(VALLEY.fallsZ - 1, VALLEY.fallsZ - 6, z);
  const d = creekDistance(x, z);
  const w = halfWidth(z);
  const wall = Math.pow(smoothstep(w, w + 50, d), 1.3) * 48;
  const bank = Math.min(d, w) * 0.035;
  // the bed is cut so the water (WATER_ABOVE_BED over its middle) meets the bank at waterHalfWidth; under the falls
  // a bowl is cut deeper, so the plunge pool's water lies level with its outflow
  const carve = CARVE_DEPTH * Math.exp(-((d / (waterHalfWidth(z) * CARVE_SPREAD)) ** 2)) + PLUNGE_POOL.depth * inPlunge(z) * Math.exp(-((d / (PLUNGE_POOL.halfWidth * 0.9)) ** 2));
  const trail = Math.exp(-((trailDistance(x, z) / 1.8) ** 2));
  const clearing = Object.values(SITES).reduce((s, site) => (site.clearing ? Math.max(s, 1 - smoothstep(site.radius * 0.6, site.radius * 1.3, Math.hypot(x - site.x, z - site.z))) : s), 0);
  const roughness = noise(x, z) * (1 - trail * 0.8) * (1 - clearing * 0.6) * (1 - Math.exp(-((d / 4) ** 2)) * 0.7);
  return floor + bank + wall - carve + roughness;
}

export function inPlayArea(x: number, z: number): boolean {
  return z > VALLEY.zMin && z < VALLEY.zMax && creekDistance(x, z) < halfWidth(z) + 8;
}

export const SPOTS: Record<string, Spot> = {
  trailhead: { x: TRAIL[0]![0], z: TRAIL[0]![1], yaw: 0 },
  spawn: { x: TRAIL[0]![0], z: TRAIL[0]![1], yaw: 0 },
  'river-bend': { x: SITES.riverBend.x + 3, z: SITES.riverBend.z + 6, yaw: -0.5 },
  'glass-grove': { x: SITES.glassGrove.x - 6, z: SITES.glassGrove.z + 10, yaw: 0.3 },
  meadow: { x: SITES.meadow.x + 8, z: SITES.meadow.z + 10, yaw: 0.6 },
  falls: { x: SITES.falls.x - 4, z: SITES.falls.z + 14, yaw: 0.1 },
  /** below the keeper's ledge, looking up at it (perf and shots) */
  den: { x: DEN.x + 2, z: DEN.z + 13, yaw: 0.1 },
};

export function buildValleyHeightfield(resolution = 281): Heightfield {
  // square grid covering the longer axis; the extra width is wall
  return Heightfield.fromFunction(resolution, VALLEY.sizeZ, valleyHeight);
}

export type PlacementKind =
  | 'poplar' | 'birch' | 'hemlock' | 'rhodo' | 'fern' | 'moss' | 'sorrel' | 'grass' | 'rock' | 'log' | 'stump'
  // the second set (2026-11-18): flowers in drifts, understory variety, and a few set pieces
  | 'dandelion' | 'periwinkle' | 'nettle' | 'seedling' | 'sapling' | 'boulder' | 'brokenLog' | 'rottedStump' | 'branch'
  // the low leaf cover of the forest floor (made in flora.ts, not scanned)
  | 'carpet';
/** girth widens a trunk without making the tree taller (1 = as baked); lift raises it off the ground, onto a ledge (m);
 *  loose: a stone small enough to step over (a creek cobble), drawn but not solid */
export type Placement = { kind: PlacementKind; variant: number; x: number; z: number; rotY: number; scale: number; girth?: number; lift?: number; loose?: boolean };

/** deterministic scatter: every placement rule for the valley in one place */
export function scatterValley(density = 1, seed = 42): Placement[] {
  const rand = mulberry32(seed);
  const out: Placement[] = [];
  const near = (x: number, z: number, site: SiteId, pad = 0) => Math.hypot(x - SITES[site].x, z - SITES[site].z) < SITES[site].radius + pad;
  const blocked = (x: number, z: number, trailPad: number, creekPad: number) =>
    !inPlayArea(x, z) || trailDistance(x, z) < trailPad || creekDistance(x, z) < creekPad || Object.entries(SITES).some(([id, s]) => s.clearing && near(x, z, id as SiteId, 1));
  const pick = <T>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)]!;

  // canopy trees on a jittered grid, also up the lower walls for depth
  const cell = 11 / Math.sqrt(Math.max(0.3, density));
  for (let z = VALLEY.zMin - 10; z < VALLEY.zMax + 30; z += cell) {
    for (let x = -VALLEY.sizeX / 2; x < VALLEY.sizeX / 2; x += cell) {
      const px = x + (rand() - 0.5) * cell * 0.9;
      const pz = z + (rand() - 0.5) * cell * 0.9;
      const d = creekDistance(px, pz);
      if (d > halfWidth(pz) + 34 || pz < VALLEY.fallsZ - 60) continue;
      // inside the play area the trail, creek and clearings stay open; beyond it (the rim above the falls,
      // the valley mouth) only the creek does
      if (inPlayArea(px, pz) ? blocked(px, pz, 3.5, 4.5) : d < 5) continue;
      if (rand() < 0.15) continue;
      const grove = near(px, pz, 'glassGrove', 6);
      const r = rand();
      const kind: PlacementKind = grove ? (r < 0.55 ? 'hemlock' : 'poplar') : d < 12 ? (r < 0.5 ? 'hemlock' : r < 0.75 ? 'birch' : 'poplar') : r < 0.45 ? 'poplar' : r < 0.75 ? 'hemlock' : 'birch';
      out.push({ kind, variant: Math.floor(rand() * 2), x: px, z: pz, rotY: rand() * Math.PI * 2, scale: 0.8 + rand() * 0.45, girth: 0.75 + rand() * rand() * 1.6 });
    }
  }

  // a massive tulip poplar beside every named spot, so each opening frame has a real trunk in it
  for (const spot of Object.values(SPOTS)) {
    const fx = Math.sin(spot.yaw);
    const fz = -Math.cos(spot.yaw);
    for (const side of [-1, 1]) {
      const x = spot.x + fx * 9 + -fz * side * (5 + rand() * 2);
      const z = spot.z + fz * 9 + fx * side * (5 + rand() * 2);
      if (blocked(x, z, 2.5, 3)) continue;
      out.push({ kind: 'poplar', variant: Math.floor(rand() * 2), x, z, rotY: rand() * Math.PI * 2, scale: 1.25, girth: 2.4 });
      break;
    }
  }

  // rhododendron thickets: clusters along the banks and the lower slopes
  const thickets = Math.round(150 * density);
  const alongTrail = (minOff: number, maxOff: number) => {
    const t = Math.floor(rand() * (TRAIL.length - 1));
    const [ax, az] = TRAIL[t]!;
    const [bx, bz] = TRAIL[t + 1]!;
    const u = rand();
    const len = Math.hypot(bx - ax, bz - az);
    const off = (rand() < 0.5 ? -1 : 1) * (minOff + rand() * (maxOff - minOff));
    return [ax + (bx - ax) * u + (-(bz - az) / len) * off, az + (bz - az) * u + ((bx - ax) / len) * off] as const;
  };
  for (let i = 0; i < thickets; i++) {
    const z0 = VALLEY.zMin + rand() * (VALLEY.zMax - VALLEY.zMin);
    const [x, z] = i % 2 === 0 ? alongTrail(4, 15) : [creekX(z0) + (rand() < 0.5 ? -1 : 1) * (5 + rand() * (halfWidth(z0) + 6)), z0];
    const n = 2 + Math.floor(rand() * 4);
    for (let k = 0; k < n; k++) {
      const px = x + (rand() - 0.5) * 7;
      const pz = z + (rand() - 0.5) * 7;
      if (blocked(px, pz, 3, 3.2) || near(px, pz, 'glassGrove', -6)) continue;
      out.push({ kind: 'rhodo', variant: Math.floor(rand() * 3), x: px, z: pz, rotY: rand() * Math.PI * 2, scale: 0.8 + rand() * 0.6 });
    }
  }

  // ground cover: ferns favour the damp banks, moss everywhere off the trail
  const ferns = Math.round(3400 * density);
  for (let i = 0; i < ferns; i++) {
    const z0 = VALLEY.zMin + rand() * (VALLEY.zMax - VALLEY.zMin);
    const spread = rand() < 0.5 ? 3 + rand() * 10 : rand() * (halfWidth(z0) + 4);
    const [x, z] = i % 2 === 0 ? alongTrail(1.5, 10) : [creekX(z0) + (rand() < 0.5 ? -1 : 1) * spread, z0];
    if (blocked(x, z, 1.4, 1.6)) continue;
    out.push({ kind: 'fern', variant: Math.floor(rand() * 4), x, z, rotY: rand() * Math.PI * 2, scale: 0.7 + rand() * 0.8 });
  }
  const moss = Math.round(2600 * density);
  for (let i = 0; i < moss; i++) {
    const z = VALLEY.zMin + rand() * (VALLEY.zMax - VALLEY.zMin);
    const x = creekX(z) + (rand() - 0.5) * 2 * (halfWidth(z) + 4);
    if (blocked(x, z, 1.1, 1.2)) continue;
    out.push({ kind: 'moss', variant: Math.floor(rand() * 12), x, z, rotY: rand() * Math.PI * 2, scale: 0.8 + rand() * 1.2 });
  }

  // wood sorrel carpets: dense low green near the trail edges, where the camera looks
  const sorrel = Math.round(9000 * density);
  for (let i = 0; i < sorrel; i++) {
    const t = Math.floor(rand() * (TRAIL.length - 1));
    const [ax, az] = TRAIL[t]!;
    const [bx, bz] = TRAIL[t + 1]!;
    const u = rand();
    const side = (rand() < 0.5 ? -1 : 1) * (1.4 + rand() * rand() * 9);
    const len = Math.hypot(bx - ax, bz - az);
    const x = ax + (bx - ax) * u + (-(bz - az) / len) * side;
    const z = az + (bz - az) * u + ((bx - ax) / len) * side;
    if (blocked(x, z, 1.3, 1.5)) continue;
    out.push({ kind: 'sorrel', variant: Math.floor(rand() * 11), x, z, rotY: rand() * Math.PI * 2, scale: 0.7 + rand() * 0.7 });
  }

  // grass: the meadow is a meadow, and tufts soften the trail's edges elsewhere
  const meadowTufts = Math.round(5600 * density);
  for (let i = 0; i < meadowTufts; i++) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * (SITES.meadow.radius + 6);
    const x = SITES.meadow.x + Math.cos(a) * r;
    const z = SITES.meadow.z + Math.sin(a) * r;
    if (!inPlayArea(x, z) || trailDistance(x, z) < 1.0 || bankDistance(x, z) < 3) continue;
    out.push({ kind: 'grass', variant: 0, x, z, rotY: rand() * Math.PI * 2, scale: 0.5 + rand() * 0.6 });
  }
  const edgeTufts = Math.round(2200 * density);
  for (let i = 0; i < edgeTufts; i++) {
    const [x, z] = alongTrail(1.1, 6);
    if (blocked(x, z, 1.0, 2.2)) continue;
    out.push({ kind: 'grass', variant: 0, x, z, rotY: rand() * Math.PI * 2, scale: 0.5 + rand() * 0.6 });
  }

  // rocks: small in the creek bed, boulders on the banks, a few on the slopes
  for (let i = 0; i < 420; i++) {
    const z = VALLEY.zMin + rand() * (VALLEY.zMax - VALLEY.zMin);
    const band = rand();
    const d = band < 0.5 ? (rand() - 0.5) * 5 : band < 0.85 ? (rand() < 0.5 ? -1 : 1) * (2.5 + rand() * 8) : (rand() < 0.5 ? -1 : 1) * (8 + rand() * halfWidth(z));
    const x = creekX(z) + d;
    if (!inPlayArea(x, z) || trailDistance(x, z) < 1.6) continue;
    const scale = band < 0.5 ? 0.35 + rand() * 0.5 : band < 0.85 ? 0.8 + rand() * 1.6 : 0.6 + rand() * 1.2;
    out.push({ kind: 'rock', variant: Math.floor(rand() * 7), x, z, rotY: rand() * Math.PI * 2, scale });
  }

  for (let i = 0; i < 26; i++) {
    const z = VALLEY.zMin + rand() * (VALLEY.zMax - VALLEY.zMin);
    const x = creekX(z) + (rand() < 0.5 ? -1 : 1) * (6 + rand() * halfWidth(z));
    if (blocked(x, z, 3, 4)) continue;
    out.push({ kind: pick(['log', 'stump'] as const), variant: 0, x, z, rotY: rand() * Math.PI * 2, scale: 0.8 + rand() * 0.4 });
  }
  // the crowns are all placed: what comes after can ask where the sun reaches the floor
  const canopy = buildCanopy(out);
  scatterSecondSet(out, density, seed, blocked, canopy);
  scatterFloor(out, density, seed, blocked, canopy);
  scatterCreekAndGrove(out, density, seed, { blocked, inMissionStrip, nearStoryPlace });
  // cleared last, so the random streams above are untouched and the rest of the valley stays where it was: nothing
  // hides a word-stone, and nothing grows out of the keeper's ledge
  // where a pool spreads, the bank's small growing things that would now stand in the water are not grown
  const kept = out.filter((p) => !hidesWordStone(p) && !onDenLedge(p.x, p.z, 0.6) && !inWater(p) && !crowdsAnAnimal(p) && !crowdsAHide(p));
  // the hunt's props are stood last and use no random numbers, so nothing placed before them moves
  kept.push({ kind: 'rhodo', variant: 0, ...FORD_LAUREL, rotY: 1.1, scale: 1.05 });
  for (const hide of Object.values<Hide>(GROVE_HIDES)) {
    const prop = HIDE_PROP[hide.beside];
    if (!prop || hide.stood) continue;
    // beside the chosen spot, not on it: the thing lies on the spot's side of its prop. The first place clear of trunks and thickets.
    const place = [1.6, 3.2, 4.8, 6.4].flatMap((r) => [0, 1, 2, 3, 4, 5, 6, 7].map((turn) => ({ x: hide.x + Math.cos((turn * Math.PI) / 4) * r, z: hide.z + Math.sin((turn * Math.PI) / 4) * r }))).find((at) => !kept.some((p) => SOLID_ON_THE_WAY.has(p.kind) && Math.hypot(p.x - at.x, p.z - at.z) < prop.clear));
    if (place) kept.push({ kind: prop.kind, variant: 0, ...place, rotY: (hide.x * 7 + hide.z * 3) % (Math.PI * 2), scale: prop.scale });
  }
  return kept;
}

/** how far each kind keeps from a word-stone: solid or concealing things far enough to leave it on open bank */
const WORD_STONE_CLEARANCE: Partial<Record<PlacementKind, number>> = {
  rhodo: 3.6, poplar: 2.6, birch: 2.6, hemlock: 3, rock: 1.6, boulder: 2.4, log: 2.6, brokenLog: 2.8, stump: 1.6, rottedStump: 1.8,
  sapling: 1.6, nettle: 1.2, fern: 0.9, seedling: 0.8, branch: 1.2,
};
/** what she would have to walk round on her way from the stepping stones to a stone: kept off the straight way */
const SOLID_ON_THE_WAY = new Set<PlacementKind>(['rock', 'boulder', 'log', 'brokenLog', 'stump', 'rottedStump', 'rhodo', 'poplar', 'birch', 'hemlock', 'sapling']);
const fromStand = (p: Placement, s: { x: number; z: number }) => {
  const dx = s.x - WORD_STONE_STAND.x;
  const dz = s.z - WORD_STONE_STAND.z;
  const k = Math.max(0, Math.min(1, ((p.x - WORD_STONE_STAND.x) * dx + (p.z - WORD_STONE_STAND.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(WORD_STONE_STAND.x + dx * k - p.x, WORD_STONE_STAND.z + dz * k - p.z);
};
const hidesWordStone = (p: Placement) => {
  const reach = WORD_STONE_CLEARANCE[p.kind];
  if (reach !== undefined && WORD_STONE_SPOTS.some((s) => Math.hypot(p.x - s.x, p.z - s.z) < reach * Math.max(1, p.scale))) return true;
  // pebbles in the creek bed stay; anything she would bump into does not
  return SOLID_ON_THE_WAY.has(p.kind) && !(p.kind === 'rock' && p.scale < 0.6) && WORD_STONE_SPOTS.some((s) => fromStand(p, s) < 0.9 + 0.6 * p.scale);
};

/** nothing solid stands on an animal or close round it, at home or where it wandered (the raven's rock is authored, not scattered) */
const ANIMAL_GROUNDS = [...Object.values(ANIMALS_AT_HOME), ...Object.values(ANIMALS_WANDERED)];
const crowdsAnAnimal = (p: Placement) =>
  SOLID_ON_THE_WAY.has(p.kind) && !(p.kind === 'rock' && p.scale < 0.9) && ANIMAL_GROUNDS.some((a) => Math.hypot(p.x - a.x, p.z - a.z) < 2.4 * Math.max(1, p.scale));

/** where a hidden thing will rest, near enough: the wet bank for the river's, the chosen spot for the rest. The laurel's is left alone: its thicket is the hiding place */
const HIDE_GROUNDS = Object.values<Hide>(GROVE_HIDES)
  .filter((hide) => hide.beside !== 'thicket')
  .map((hide) => (hide.beside === 'water' ? { x: creekX(hide.z) + (hide.x >= creekX(hide.z) ? 1 : -1) * (waterHalfWidth(hide.z) + 0.8), z: hide.z } : hide));
/** a hiding place is found by looking, not by pushing through a thicket or round a trunk: the same clearances as a word-stone's */
const crowdsAHide = (p: Placement) => {
  const reach = WORD_STONE_CLEARANCE[p.kind];
  return reach !== undefined && SOLID_ON_THE_WAY.has(p.kind) && HIDE_GROUNDS.some((s) => Math.hypot(p.x - s.x, p.z - s.z) < reach * Math.max(1, p.scale));
};

/** stones stand in the creek; plants and logs do not */
const inWater = (p: Placement) => p.kind !== 'rock' && p.kind !== 'boulder' && creekDistance(p.x, p.z) < waterHalfWidth(p.z) + 0.3;

/** canopy cover below which a patch of floor counts as sunny: flowers gather there */
const SUNNY = 0.5;

/** the strip of bank on the trail's side of the creek, from below the river bend to the trailhead: the missions'
 *  stones lie there, so nothing large or concealing is placed in it */
const inMissionStrip = (x: number, z: number) => z > SITES.riverBend.z - 30 && x - creekX(z) > -2 && x - creekX(z) < 26;

/** true within `pad` metres of anything the story needs her to reach or see */
function nearStoryPlace(x: number, z: number, pad: number): boolean {
  const places: { x: number; z: number }[] = [...NOTE_PAGE_SPOTS, ...Object.values(MEADOW_ANIMALS), ...CLUES, ...Object.values(SPOTS), DEN];
  return places.some((p) => Math.hypot(x - p.x, z - p.z) < pad);
}

/**
 * Flowers in drifts, understory variety and a few set pieces. It draws from its own random stream and only appends,
 * so nothing placed before it moves.
 */
function scatterSecondSet(out: Placement[], density: number, seed: number, blocked: Blocked, canopy: Canopy) {
  const rand = mulberry32(seed + 9001);
  // the main stream is drawn from exactly as the first look pass drew, so the solid set pieces stay where they were;
  // what this pass adds draws from a stream of its own
  const more = mulberry32(seed + 9002);
  const turn = () => rand() * Math.PI * 2;
  const side = () => (rand() < 0.5 ? -1 : 1);
  const beside = (minOff: number, maxOff: number): [number, number] => {
    const t = Math.floor(rand() * (TRAIL.length - 1));
    const [ax, az] = TRAIL[t]!;
    const [bx, bz] = TRAIL[t + 1]!;
    const u = rand();
    const len = Math.hypot(bx - ax, bz - az);
    const off = side() * (minOff + rand() * (maxOff - minOff));
    return [ax + (bx - ax) * u + (-(bz - az) / len) * off, az + (bz - az) * u + ((bx - ax) / len) * off];
  };
  const onBank = (minOff: number, maxOff: number): [number, number] => {
    const z = VALLEY.zMin + rand() * (VALLEY.zMax - VALLEY.zMin);
    return [creekX(z) + side() * (minOff + rand() * (maxOff - minOff)), z];
  };
  const inMeadow = (reach: number): [number, number] => {
    const a = turn();
    const r = Math.sqrt(rand()) * SITES.meadow.radius * reach;
    return [SITES.meadow.x + Math.cos(a) * r, SITES.meadow.z + Math.sin(a) * r];
  };

  // each kind uses only its first few variants: every variant is a draw call, and the low tier has 200 in all
  // flowers: drifts in the meadow, on the trail's sunny edges and along the creek bank, never an even sprinkle
  // the plants are smaller than the first pass grew them, so a drift holds more of them, closer together
  const open = (x: number, z: number) => inPlayArea(x, z) && trailDistance(x, z) >= 1.0 && bankDistance(x, z) >= 3.3 && !inMissionStrip(x, z);
  const drift = (kind: 'dandelion' | 'periwinkle', variants: number, [cx, cz]: [number, number], spread: number, anywhere = false) => {
    const members = 7 + Math.floor(rand() * 8);
    // away from the meadow a drift keeps to where the sun reaches the floor
    const lit = anywhere || canopy.coverAt(cx, cz) < SUNNY;
    for (let k = 0; k < members; k++) {
      const x = cx + (rand() + rand() - 1) * spread * 0.8;
      const z = cz + (rand() + rand() - 1) * spread * 0.8;
      const placement: Placement = { kind, variant: Math.floor(rand() * variants), x, z, rotY: turn(), scale: 0.75 + rand() * 0.55 };
      if (lit && open(x, z)) out.push(placement);
    }
    if (!lit) return;
    for (let k = 0; k < members; k++) {
      const a = more() * Math.PI * 2;
      const r = Math.sqrt(more()) * spread * 1.1;
      const [x, z] = [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
      const placement: Placement = { kind, variant: Math.floor(more() * variants), x, z, rotY: more() * Math.PI * 2, scale: 0.6 + more() * 0.7 };
      if (open(x, z)) out.push(placement);
    }
  };
  const drifts = (n: number) => Math.round(n * density);
  for (let i = 0; i < drifts(10); i++) drift('dandelion', 4, inMeadow(0.95), 1.7, true);
  for (let i = 0; i < drifts(18); i++) drift('dandelion', 4, beside(1.6, 4), 1.5);
  for (let i = 0; i < drifts(8); i++) drift('dandelion', 4, onBank(4, 7), 1.5);
  for (let i = 0; i < drifts(7); i++) drift('periwinkle', 4, inMeadow(1.15), 1.6, true);
  for (let i = 0; i < drifts(16); i++) drift('periwinkle', 4, beside(1.8, 5), 1.6);
  for (let i = 0; i < drifts(12); i++) drift('periwinkle', 4, onBank(4, 8), 1.7);

  // understory under the trees: nettle beds, seedlings, and now and then a stand of saplings
  const understory = (kind: 'nettle' | 'seedling' | 'sapling', variants: number, count: number, trailPad: number, clump: number) => {
    for (let i = 0; i < Math.round(count * density); i++) {
      const z0 = VALLEY.zMin + rand() * (VALLEY.zMax - VALLEY.zMin);
      const [cx, cz] = rand() < 0.6 ? beside(trailPad, 14) : [creekX(z0) + side() * (4 + rand() * halfWidth(z0)), z0];
      for (let k = 0; k < clump; k++) {
        const x = cx + (rand() - 0.5) * clump * 0.9;
        const z = cz + (rand() - 0.5) * clump * 0.9;
        const placement: Placement = { kind, variant: Math.floor(rand() * variants), x, z, rotY: turn(), scale: 0.75 + rand() * 0.6 };
        if (blocked(x, z, trailPad, 3.2)) continue;
        out.push(placement);
        if (kind !== 'sapling') continue;
        // a sapling is one small shrub now (the scan's row of four is cut apart): two or three more of different
        // sizes stand round it, at no set spacing, and never in a line
        const stand = Math.floor(more() * 3.4);
        for (let n = 0; n < stand; n++) {
          const a = more() * Math.PI * 2;
          const r = 0.35 + more() * more() * 1.9;
          const near: Placement = { kind, variant: Math.floor(more() * 4), x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, rotY: more() * Math.PI * 2, scale: 0.45 + more() * more() * 1.1 };
          if (!blocked(near.x, near.z, trailPad, 3.2)) out.push(near);
        }
      }
    }
  };
  understory('nettle', 3, 70, 1.8, 5);
  understory('seedling', 3, 90, 1.5, 4);
  understory('sapling', 1, 60, 2.6, 1);

  // set pieces: a broken log, a rotted stump, a mossy boulder, near the trail or the bank but never on them, and
  // clear of every place the story uses. They are solid, so each also keeps its distance from trunks and each other.
  const solid: { x: number; z: number; r: number }[] = out
    .filter((p) => p.kind === 'poplar' || p.kind === 'birch' || p.kind === 'hemlock' || p.kind === 'rhodo' || p.kind === 'log' || p.kind === 'stump' || (p.kind === 'rock' && p.scale > 0.9))
    .map((p) => ({ x: p.x, z: p.z, r: p.kind === 'rhodo' || p.kind === 'log' ? 2.2 : 1.2 }));
  const setPiece = (kind: 'boulder' | 'brokenLog' | 'rottedStump', variants: number, count: number, reach: number, creekPad: number, scale: () => number) => {
    let placed = 0;
    for (let tries = 0; tries < count * 40 && placed < count; tries++) {
      const [x, z] = rand() < 0.7 ? beside(4.5, 10) : onBank(creekPad + 1, creekPad + 6);
      const placement: Placement = { kind, variant: Math.floor(rand() * variants), x, z, rotY: turn(), scale: scale() };
      if (blocked(x, z, 4 + reach * 0.4, creekPad) || inMissionStrip(x, z) || nearStoryPlace(x, z, 3 + reach)) continue;
      // the grove's pages are found by walking between its trees: leave that floor open
      if (Math.hypot(x - SITES.glassGrove.x, z - SITES.glassGrove.z) < SITES.glassGrove.radius + 4) continue;
      if (solid.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + reach + 1)) continue;
      out.push(placement);
      solid.push({ x, z, r: reach + 3 });
      placed++;
    }
  };
  setPiece('brokenLog', 1, 7, 2.2, 4.5, () => 0.85 + rand() * 0.3);
  setPiece('rottedStump', 1, 7, 1, 4.5, () => 0.8 + rand() * 0.4);
  // the second boulder set is tan where the creek's stones are grey: few of them, and away from the water
  setPiece('boulder', 3, 9, 1.6, 9, () => 0.55 + rand() * 0.3);

  // fallen branches on the forest floor (thin enough to step over, so they are not solid)
  for (let i = 0; i < Math.round(70 * density); i++) {
    const z0 = VALLEY.zMin + rand() * (VALLEY.zMax - VALLEY.zMin);
    const [x, z] = rand() < 0.5 ? beside(1.8, 9) : [creekX(z0) + side() * (4 + rand() * halfWidth(z0)), z0];
    const placement: Placement = { kind: 'branch', variant: Math.floor(rand() * 3), x, z, rotY: turn(), scale: 0.9 + rand() * 0.6 };
    if (blocked(x, z, 1.6, 3.4)) continue;
    out.push(placement);
  }
}

export type Blocked = (x: number, z: number, trailPad: number, creekPad: number) => boolean;

/** the arrival: the trail from the trailhead down to the river bend, the first thing she sees (DESIGN_SYSTEM §7: the
 *  ground is never bare in view) */
const ARRIVAL_SEGMENTS = 3;

/**
 * The floor itself: low leaf cover along the whole trail, and a lush first stretch from the trailhead to the bend:
 * fern beds, wood sorrel, grass at the path's edge and flowers where the sun gets in. Its own random stream, appended
 * last, so nothing placed before it moves. The trail's own width is left as bare dirt, so the path still reads.
 */
function scatterFloor(out: Placement[], density: number, seed: number, blocked: Blocked, canopy: Canopy) {
  const rand = mulberry32(seed + 4242);
  const turn = () => rand() * Math.PI * 2;
  /** a point beside trail segments [0, segments), `minOff` to `maxOff` metres out, nearer the trail more often */
  const beside = (segments: number, minOff: number, maxOff: number): [number, number] => {
    const t = Math.floor(rand() * segments);
    const [ax, az] = TRAIL[t]!;
    const [bx, bz] = TRAIL[t + 1]!;
    const u = rand();
    const len = Math.hypot(bx - ax, bz - az);
    const off = (rand() < 0.5 ? -1 : 1) * (minOff + rand() * rand() * (maxOff - minOff));
    return [ax + (bx - ax) * u + (-(bz - az) / len) * off, az + (bz - az) * u + ((bx - ax) / len) * off];
  };
  const count = (n: number) => Math.round(n * density);
  const all = TRAIL.length - 1;

  // low leaf cover in beds with moss and litter between them: more of the floor through the arrival, less beyond
  const bed = (x: number, z: number) => Math.sin(x * 0.37 + 1.3) * Math.sin(z * 0.33 + 0.7) + 0.55 * Math.sin(x * 0.93 + z * 0.71);
  const carpet = (segments: number, n: number, reach: number, bare: number) => {
    for (let i = 0; i < count(n); i++) {
      const [x, z] = beside(segments, 1.1, reach);
      const scale = 0.75 + rand() * 0.6;
      // the meadow is grass to its edge
      if (!inPlayArea(x, z) || trailDistance(x, z) < 1.1 || bankDistance(x, z) < 1.7 || bed(x, z) < bare || Math.hypot(x - SITES.meadow.x, z - SITES.meadow.z) < SITES.meadow.radius * 1.35) continue;
      out.push({ kind: 'carpet', variant: 0, x, z, rotY: turn(), scale });
    }
  };
  carpet(ARRIVAL_SEGMENTS, 11000, 15, -0.45);
  carpet(all, 16000, 11, -0.05);

  // fern beds: a dozen fronds together, the big ones in the middle
  for (let i = 0; i < count(34); i++) {
    const [cx, cz] = beside(ARRIVAL_SEGMENTS, 2.4, 13);
    const fronds = 5 + Math.floor(rand() * 7);
    for (let k = 0; k < fronds; k++) {
      const a = turn();
      const r = Math.sqrt(rand()) * 2.1;
      const [x, z] = [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
      const placement: Placement = { kind: 'fern', variant: Math.floor(rand() * 4), x, z, rotY: turn(), scale: 1.35 - r * 0.3 + rand() * 0.3 };
      if (!blocked(x, z, 1.5, 1.6) && !inMissionStrip(x, z)) out.push(placement);
    }
  }
  for (let i = 0; i < count(2600); i++) {
    const [x, z] = beside(ARRIVAL_SEGMENTS, 1.25, 9);
    const placement: Placement = { kind: 'sorrel', variant: Math.floor(rand() * 11), x, z, rotY: turn(), scale: 0.7 + rand() * 0.8 };
    if (!blocked(x, z, 1.25, 1.5)) out.push(placement);
  }
  // grass and flowers want light: they take the gaps between the crowns
  for (let i = 0; i < count(2600); i++) {
    const [x, z] = beside(ARRIVAL_SEGMENTS, 1.0, 7);
    const placement: Placement = { kind: 'grass', variant: 0, x, z, rotY: turn(), scale: 0.45 + rand() * 0.55 };
    if (blocked(x, z, 1.0, 2.2) || inMissionStrip(x, z) || canopy.coverAt(x, z) > SUNNY + 0.2) continue;
    out.push(placement);
  }
  const flowers = (kind: 'dandelion' | 'periwinkle', drifts: number, spread: number) => {
    let placed = 0;
    for (let tries = 0; tries < drifts * 30 && placed < count(drifts); tries++) {
      const [cx, cz] = beside(ARRIVAL_SEGMENTS, 1.6, 7);
      if (canopy.coverAt(cx, cz) > SUNNY - 0.1) continue;
      placed++;
      const members = 12 + Math.floor(rand() * 14);
      for (let k = 0; k < members; k++) {
        const a = turn();
        const r = Math.sqrt(rand()) * spread;
        const [x, z] = [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
        const placement: Placement = { kind, variant: Math.floor(rand() * 4), x, z, rotY: turn(), scale: 0.6 + rand() * 0.7 };
        if (!blocked(x, z, 1.1, 3.3) && !inMissionStrip(x, z)) out.push(placement);
      }
    }
  };
  flowers('dandelion', 12, 1.5);
  flowers('periwinkle', 9, 1.3);
}
