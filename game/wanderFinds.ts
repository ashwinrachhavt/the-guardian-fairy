/**
 * Where free roam hides its twenty mushrooms and twenty stones (DECISIONS E23), placed by hand across the whole
 * valley, and the two places that answer when every one is found: the fairy ring at the sitting rock and the cairn at
 * the skipping pool. Pure data from the valley layout, so it is the same on every quality tier and testable.
 *
 * About a third of the stones lie on top of high rocks that only levitation reaches. Those rocks are part of the
 * valley from the start (they are just big mossy boulders until then), laid over the scatter by `perchRocks`.
 */
import { creekX, DEN, MEADOW_ANIMALS, NOTE_PAGE_SPOTS, PLUNGE_POOL, SITES, VALLEY, type Placement } from '@/engine/world/valley/layout';
import { FIND_COUNT, type FindKind } from './story/state';

type Point = { x: number; z: number };
/** a point `fromCreek` metres across the creek at `z` (+x is the trailhead's side of the water up to the ford) */
const bank = (z: number, fromCreek: number): Point => ({ x: creekX(z) + fromCreek, z });
const off = (p: Point, dx: number, dz: number): Point => ({ x: p.x + dx, z: p.z + dz });

/** a nook: where it hides, in words, for whoever moves it */
export type MushroomSpot = Point & { nook: string };
/**
 * `perch`: the stone lies on a high rock grown for it, whose top stands about this far above the ground (m); null
 * lies on the ground. `rock` is the boulder's variant and scale (rock_moss_set_01), chosen for that height.
 */
export type StoneSpot = Point & { nook: string; perch: { height: number; variant: number; scale: number; turn: number } | null };

export const MUSHROOMS: readonly MushroomSpot[] = [
  { ...bank(176, 20), nook: 'among the first big trunks past the trailhead, on the far side from the path' },
  { ...bank(160, -6), nook: 'across the water from the trail, under the bank ferns' },
  { ...bank(140, 22), nook: 'up the slope behind the trail, at the foot of a trunk' },
  { ...bank(104, -5.5), nook: 'the river bend, on the far bank' },
  { ...bank(118, 27), nook: 'behind the rhododendron above the bend' },
  { ...bank(72, 4), nook: 'on the open bank between the bend and the grove, against a root' },
  { ...bank(86, -14), nook: 'the quiet west slope opposite the bend' },
  { ...off(NOTE_PAGE_SPOTS[0]!, 1.4, -1.1), nook: 'the grove, beside where the first page lay' },
  { ...off(NOTE_PAGE_SPOTS[3]!, -1.3, 1.5), nook: 'the grove, beside where the fourth page lay' },
  { x: SITES.glassGrove.x + 21, z: SITES.glassGrove.z + 4, nook: 'the upper edge of the grove' },
  { ...bank(4, -9), nook: 'the west bank below the ford, under ferns' },
  { ...bank(-19, 4.5), nook: 'just downstream of the ford, on the east bank' },
  { ...off(MEADOW_ANIMALS.deer, -9, -4), nook: 'at the meadow’s edge, behind where the deer stood' },
  { x: SITES.meadow.x - 4, z: SITES.meadow.z + 19, nook: 'where the meadow gives way to trees, on its downstream side' },
  { ...bank(-70, 10), nook: 'across the creek from the meadow trail, among the trunks' },
  { ...bank(-92, -22), nook: 'up the west slope above the trail' },
  { ...bank(-125, 12), nook: 'the east side below the falls' },
  { ...off(DEN, 4.4, -0.5), nook: 'behind the falling water, on the floor of the keeper’s cave' },
  { ...off(DEN, -4.6, 1.5), nook: 'in the keeper’s cave, by its west wall' },
  { ...bank(40, -18), nook: 'the west side opposite the grove, where no path goes' },
];

export const STONES: readonly StoneSpot[] = [
  { ...bank(170, 3), nook: 'the creek’s edge near the trailhead', perch: null },
  { ...bank(150, -3.2), nook: 'the far bank, among the creek rocks', perch: null },
  { ...bank(128, 3.5), nook: 'the trail-side bank above the bend', perch: null },
  { ...bank(98, -3.2), nook: 'the far bank below the bend', perch: null },
  { ...bank(62, 3.2), nook: 'the trail-side bank between the bend and the grove', perch: null },
  { ...bank(48, -3.5), nook: 'the west bank opposite the grove path', perch: null },
  { ...bank(12, 3.4), nook: 'the bank below the grove', perch: null },
  { ...bank(-36, 3.2), nook: 'the bank above the ford', perch: null },
  { ...bank(-58, 18), nook: 'the east side across from the meadow', perch: null },
  { ...bank(-80, -3.2), nook: 'the meadow-side bank', perch: null },
  { ...bank(-104, -3.4), nook: 'the skipping pool’s gravel', perch: null },
  { ...bank(-128, 3.2), nook: 'the east bank below the falls', perch: null },
  { ...bank(-141, -6.5), nook: 'beside the plunge pool', perch: null },
  { ...bank(158, 25), nook: 'on top of a high rock above the trailhead slope', perch: { height: 3.4, variant: 0, scale: 3.1, turn: 0.6 } },
  { ...bank(124, -13), nook: 'on top of a high rock across from the bend', perch: { height: 3.4, variant: 1, scale: 3.6, turn: 2.1 } },
  { ...bank(80, 22), nook: 'on top of a high rock above the trail', perch: { height: 3.4, variant: 0, scale: 3.1, turn: 4.0 } },
  { x: SITES.glassGrove.x + 4, z: SITES.glassGrove.z - 21, nook: 'on top of a high rock below the grove', perch: { height: 3.4, variant: 0, scale: 3.1, turn: 1.3 } },
  { ...bank(-8, -16), nook: 'on top of a high rock on the west side', perch: { height: 3.4, variant: 1, scale: 3.6, turn: 5.2 } },
  { x: SITES.meadow.x - 8, z: SITES.meadow.z - 20, nook: 'on top of a high rock above the meadow', perch: { height: 3.4, variant: 0, scale: 3.1, turn: 3.0 } },
  { ...bank(-136, 14), nook: 'on top of a high rock beside the falls', perch: { height: 3.4, variant: 0, scale: 3.1, turn: 0.2 } },
];

/**
 * Her sitting rock: a low boulder in the river bend's clearing, looking over the water where she gave the river her
 * memory. The clearing has no trees on any tier, so the fairy ring that opens around the rock is never cut by a trunk.
 */
export const SITTING_ROCK = { x: SITES.riverBend.x - 1.3, z: SITES.riverBend.z + 3, variant: 1, scale: 1.05, turn: 0.9 };
export const FAIRY_RING_RADIUS = 2.5;
/**
 * The skipping pool: the calm tail of the plunge pool below the falls. The cairn builds itself on its east bank, in
 * the falls' clearing, where no tree or thicket grows on any tier to hide it.
 */
export const SKIPPING_POOL = bank(PLUNGE_POOL.z, 0);
export const CAIRN = bank(PLUNGE_POOL.z + 2.5, 5.2);

export const findId = (kind: FindKind, index: number) => `${kind}-${index}`;
export function parseFindId(id: string): { kind: FindKind; index: number } | null {
  const match = /^(mushroom|stone)-(\d+)$/.exec(id);
  if (!match) return null;
  const index = Number(match[2]);
  return index < FIND_COUNT ? { kind: match[1] as FindKind, index } : null;
}

/** the valley's authored boulders for free roam: one under each high stone, and her sitting rock */
export function perchRocks(): Placement[] {
  const rocks: Placement[] = STONES.flatMap((s) => (s.perch ? [{ kind: 'boulder' as const, variant: s.perch.variant, x: s.x, z: s.z, rotY: s.perch.turn, scale: s.perch.scale }] : []));
  rocks.push({ kind: 'boulder', variant: SITTING_ROCK.variant, x: SITTING_ROCK.x, z: SITTING_ROCK.z, rotY: SITTING_ROCK.turn, scale: SITTING_ROCK.scale });
  return rocks;
}

/** the valley's ends, for the placement test */
export const VALLEY_ENDS = { zMin: VALLEY.zMin, zMax: VALLEY.zMax };
