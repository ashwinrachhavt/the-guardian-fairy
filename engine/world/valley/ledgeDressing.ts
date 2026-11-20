/**
 * What grows on and around the keeper's ledge, so it sits in the valley like rock that was always there: a few mossy
 * boulders fallen at its foot, ferns along its base, ferns and moss along the top of its edge, and the stones at the
 * back of the top that the keeper's jars are heaped against. Laid with the
 * valley's own scatter (the same models, no new draw calls), the same on every tier. Pure: no three.js.
 *
 * The boulders keep away from the side she comes up from (the trail's end, toward the creek and the front), so
 * nothing stands between her and the face where she rises; and they are low enough that no hop from one reaches the top.
 */
import { mulberry32 } from '../../core/random';
import { CLUES, DEN, DEN_LEDGE, HOARD_HEAPS, ledgeRimRadius, trailDistance, valleyHeight, waterHalfWidth, creekDistance, type Placement } from './layout';

/** the largest a boulder at the foot may be (rock_moss_set_01 scale): a hop from its top still falls well short of the ledge */
export const FOOT_BOULDER_MAX_SCALE = 0.85;

/** a point `out` metres outside the ledge's edge (negative: inside, on top) along `angle` */
const fromEdge = (angle: number, out: number) => {
  const r = ledgeRimRadius(angle) + out;
  return { x: DEN_LEDGE.x + Math.cos(angle) * r, z: DEN_LEDGE.z + Math.sin(angle) * r };
};

/** the side she comes from and rises on: the front, and the creek side's front half */
const onApproach = (x: number, z: number) => z > DEN_LEDGE.z - 1 && x > DEN_LEDGE.x - 3.5;
/** against the foot of the falls: nobody sees it from there */
const behind = (z: number) => z < DEN_LEDGE.z - DEN_LEDGE.halfZ + 2;
const nearClue = (x: number, z: number) => CLUES.some((c) => Math.hypot(c.x - x, c.z - z) < 2.5);

export function ledgeDressing(seed = 77): Placement[] {
  const rand = mulberry32(seed);
  const out: Placement[] = [];
  const top = valleyHeight(DEN.x, DEN.z) + DEN_LEDGE.rise;
  const around = (n: number, place: (angle: number) => void) => {
    for (let i = 0; i < n; i++) place(((i + rand() * 0.8) / n) * Math.PI * 2);
  };
  // fallen boulders and smaller rocks at the foot
  around(14, (angle) => {
    const big = rand() < 0.5;
    const p = fromEdge(angle, big ? 0.8 + rand() * 0.6 : 0.4 + rand() * 0.6);
    if (onApproach(p.x, p.z) || behind(p.z) || nearClue(p.x, p.z) || trailDistance(p.x, p.z) < 1.5) return;
    out.push(
      big
        ? { kind: 'boulder', variant: Math.floor(rand() * 4), x: p.x, z: p.z, rotY: rand() * Math.PI * 2, scale: 0.5 + rand() * (FOOT_BOULDER_MAX_SCALE - 0.5) }
        : { kind: 'rock', variant: Math.floor(rand() * 4), x: p.x, z: p.z, rotY: rand() * Math.PI * 2, scale: 0.8 + rand() * 0.6 },
    );
  });
  // ferns along the base, all the way round but the back
  around(30, (angle) => {
    const p = fromEdge(angle, 0.25 + rand() * 1.4);
    // the plunge pool's water reaches toward the ledge's creek side: no fern stands in it
    if (behind(p.z) || nearClue(p.x, p.z) || creekDistance(p.x, p.z) < waterHalfWidth(p.z) + 0.3) return;
    out.push({ kind: 'fern', variant: Math.floor(rand() * 8), x: p.x, z: p.z, rotY: rand() * Math.PI * 2, scale: 0.8 + rand() * 0.5 });
  });
  // ferns and moss along the top of the edge, leaving the den's ground clear
  around(26, (angle) => {
    const fern = rand() < 0.55;
    const p = fromEdge(angle, -(fern ? 0.45 + rand() * 0.5 : 0.25 + rand() * 0.7));
    const scale = fern ? 1.0 + rand() * 0.6 : 0.7 + rand() * 0.6;
    out.push({ kind: fern ? 'fern' : 'moss', variant: Math.floor(rand() * 8), x: p.x, z: p.z, rotY: rand() * Math.PI * 2, scale, lift: top - valleyHeight(p.x, p.z) });
  });
  // a few stones on the rim away from where she rises, so its top edge is never one straight line
  around(9, (angle) => {
    const p = fromEdge(angle, -(0.5 + rand() * 0.4));
    if (onApproach(p.x, p.z + 3) || rand() < 0.35) return;
    out.push({ kind: 'boulder', variant: Math.floor(rand() * 4), x: p.x, z: p.z, rotY: rand() * Math.PI * 2, scale: 0.45 + rand() * 0.3, lift: top - valleyHeight(p.x, p.z) });
  });
  // the stones the keeper's heaps lean on, at the back of the top
  HOARD_HEAPS.forEach((heap, i) => {
    if (!heap.stone) return;
    const x = DEN.x + heap.dx;
    const z = DEN.z + heap.dz - 0.45;
    out.push({ kind: 'boulder', variant: i % 4, x, z, rotY: i * 1.9, scale: 0.42 + (i % 2) * 0.08, lift: top - valleyHeight(x, z) });
  });
  return out;
}
