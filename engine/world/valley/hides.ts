/**
 * Where a small thing can be hidden in the valley so that it is found by thinking: at the water's edge, or beside a
 * real stump, boulder, fallen log or thicket near a chosen spot. The scatter differs by quality tier, so the prop is
 * looked up in the valley as it was grown, and the chosen spot itself is the answer when no such prop stands near.
 * Pure, so every tier's hiding places can be tested.
 */
import { creekX, waterHalfWidth, type Hide, type HideKind, type Placement, type PlacementKind } from './layout';

/** what counts as each kind of prop, and how far from its middle a thing lies so it shows beside it and not under it */
const PROPS: Readonly<Record<Exclude<HideKind, 'water'>, { kinds: readonly PlacementKind[]; standOff: number }>> = {
  stump: { kinds: ['stump', 'rottedStump'], standOff: 1.1 },
  boulder: { kinds: ['boulder', 'rock'], standOff: 1.7 },
  log: { kinds: ['log', 'brokenLog'], standOff: 1.5 },
  thicket: { kinds: ['rhodo'], standOff: 2.7 },
};
/** a prop further than this from the chosen spot is somewhere else in the valley (m) */
export const HIDE_SEARCH_RADIUS = 10;
/** how far past the waterline a thing lies on the wet bank (m) */
const BANK_STEP = 0.8;
/** a rock smaller than this is a cobble, not a landmark */
const LANDMARK_ROCK_SCALE = 0.9;

/**
 * The spot for `hide` among `placements`: on the bank on the hide's side of the creek, or a step out from the nearest
 * fitting prop, on the side facing the chosen spot. Props south of `southLimit` (behind the mist) are not used.
 */
export function hidingSpot(hide: Hide, placements: readonly Placement[], southLimit: number): { x: number; z: number } {
  if (hide.beside === 'water') {
    const side = hide.x >= creekX(hide.z) ? 1 : -1;
    const bank = (z: number) => ({ x: creekX(z) + side * (waterHalfWidth(z) + BANK_STEP), z });
    const underStone = (at: { x: number; z: number }) => placements.some((p) => (p.kind === 'rock' || p.kind === 'boulder') && Math.hypot(p.x - at.x, p.z - at.z) < 1.3 * Math.max(1, p.scale));
    // along the bank to the first place no creek stone sits on
    const steps = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5].map((n) => bank(hide.z + n * 1.2));
    return steps.find((at) => !underStone(at)) ?? steps[0]!;
  }
  const { kinds, standOff } = PROPS[hide.beside];
  let best: Placement | null = null;
  let bestDistance = HIDE_SEARCH_RADIUS;
  for (const p of placements) {
    if (!kinds.includes(p.kind) || p.z < southLimit || (p.kind === 'rock' && p.scale < LANDMARK_ROCK_SCALE)) continue;
    const d = Math.hypot(p.x - hide.x, p.z - hide.z);
    if (d < bestDistance) [best, bestDistance] = [p, d];
  }
  if (!best) return { x: hide.x, z: hide.z };
  const out = standOff * Math.max(1, best.scale);
  // on the side she comes from; a prop standing exactly on the chosen spot has no such side
  const [dx, dz] = bestDistance > 1e-3 ? [(hide.x - best.x) / bestDistance, (hide.z - best.z) / bestDistance] : [1, 0];
  return { x: best.x + dx * out, z: best.z + dz * out };
}
