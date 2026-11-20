/**
 * The creek's own ground and the glass grove's floor and slope (critic, 2026-11-21). Grey cobbles gather along the
 * waterline in drifts, boulders stand up in the current where it breaks white, ferns crowd the damp banks; the grove's
 * floor gets leaf cover and fern beds between its trees, and the wall behind it outcrops of rock and rhododendron.
 * Its own random stream, appended after every other pass, so nothing placed before it moves.
 */
import { mulberry32 } from '../../core/random';
import { bankDistance, creekX, halfWidth, inPlayArea, NOTE_PAGE_SPOTS, PLUNGE_POOL, RIFFLES, SITES, trailDistance, VALLEY, waterHalfWidth, type Blocked, type Placement } from './layout';

/** the layout's own rules for where nothing may be put */
export type KeepOut = {
  blocked: Blocked;
  /** the strip of bank where the river trial's stones lie */
  inMissionStrip: (x: number, z: number) => boolean;
  /** within `pad` metres of anything the story needs her to reach or see */
  nearStoryPlace: (x: number, z: number, pad: number) => boolean;
};

export function scatterCreekAndGrove(out: Placement[], density: number, seed: number, keep: KeepOut) {
  const rand = mulberry32(seed + 7331);
  const turn = () => rand() * Math.PI * 2;
  const side = () => (rand() < 0.5 ? -1 : 1);
  // the low tier keeps a smaller share of this pass than of the rest: it already sits near its triangle budget
  const count = (n: number) => Math.round(n * density ** 1.6);
  const alongCreek = () => VALLEY.zMin + 2 + rand() * (VALLEY.zMax - VALLEY.zMin - 4);
  /** the stepping stones' stretch of water at the bend stays as the river trial lays it */
  const atTheBend = (z: number) => Math.abs(z - SITES.riverBend.z) < 9;
  /** the plunge pool and the water below it stay open: Granny rises beside it at dawn, and the camera looks across it */
  const belowTheFalls = (z: number) => z < PLUNGE_POOL.z + PLUNGE_POOL.halfLength + 8;

  // cobbles in drifts at the waterline, half in the water and half on the wet bank
  // the low tier keeps the creek's water and banks but not its stones and bank ferns: in free roam at the meadow it
  // has no triangles to spare for them
  const creekSide = (n: number) => (density < 0.6 ? 0 : count(n));
  const cobbleDrifts = creekSide(180);
  for (let i = 0; i < cobbleDrifts; i++) {
    const z0 = alongCreek();
    const s0 = side();
    const stones = 3 + Math.floor(rand() * 5);
    for (let k = 0; k < stones; k++) {
      const z = z0 + (rand() - 0.5) * 2.4;
      const x = creekX(z) + s0 * (waterHalfWidth(z) + (rand() - 0.62) * 1.5);
      const placement: Placement = { kind: 'rock', variant: Math.floor(rand() * 7), x, z, rotY: turn(), scale: 0.16 + rand() * rand() * 0.38, loose: true };
      if (trailDistance(x, z) < 1.4 || keep.nearStoryPlace(x, z, 1.2) || belowTheFalls(z)) continue;
      out.push(placement);
    }
  }
  // boulders in the current: most where a riffle breaks, a few in the runs
  for (let i = 0; i < creekSide(90); i++) {
    const z = rand() < 0.65 ? RIFFLES[Math.floor(rand() * RIFFLES.length)]![0] + (rand() - 0.5) * 7 : alongCreek();
    const x = creekX(z) + (rand() - 0.5) * 2 * waterHalfWidth(z) * 0.85;
    const placement: Placement = { kind: 'rock', variant: Math.floor(rand() * 7), x, z, rotY: turn(), scale: 0.55 + rand() * 0.8 };
    if (atTheBend(z) || trailDistance(x, z) < 2.6 || keep.nearStoryPlace(x, z, 2.5) || belowTheFalls(z)) continue;
    out.push(placement);
  }
  // ferns on the damp banks, in beds, leaning out over the water
  for (let i = 0; i < creekSide(150); i++) {
    const z0 = alongCreek();
    const s0 = side();
    const fronds = 3 + Math.floor(rand() * 6);
    for (let k = 0; k < fronds; k++) {
      const z = z0 + (rand() - 0.5) * 3;
      const x = creekX(z) + s0 * (waterHalfWidth(z) + 0.35 + rand() * 2.6);
      const placement: Placement = { kind: 'fern', variant: Math.floor(rand() * 4), x, z, rotY: turn(), scale: 0.7 + rand() * 0.7 };
      if (!inPlayArea(x, z) || trailDistance(x, z) < 1.4 || keep.inMissionStrip(x, z) || keep.nearStoryPlace(x, z, 1.4) || atTheBend(z) || belowTheFalls(z)) continue;
      out.push(placement);
    }
  }

  // the grove's floor: leaf cover in beds and ferns between the trees, kept off the feet of the asking trees
  const grove = SITES.glassGrove;
  const inGrove = (reach: number): [number, number] => {
    const a = turn();
    const r = Math.sqrt(rand()) * reach;
    return [grove.x + Math.cos(a) * r, grove.z + Math.sin(a) * r];
  };
  const bed = (x: number, z: number) => Math.sin(x * 0.41 + 0.3) * Math.sin(z * 0.37 + 1.9) + 0.5 * Math.sin(x * 0.87 - z * 0.66);
  const nearPage = (x: number, z: number, pad: number) => NOTE_PAGE_SPOTS.some((p) => Math.hypot(x - p.x, z - p.z) < pad);
  for (let i = 0; i < count(2400); i++) {
    const [x, z] = inGrove(grove.radius + 8);
    const placement: Placement = { kind: 'carpet', variant: 0, x, z, rotY: turn(), scale: 0.75 + rand() * 0.6 };
    if (bed(x, z) < -0.2 || !inPlayArea(x, z) || trailDistance(x, z) < 1.2 || bankDistance(x, z) < 2 || nearPage(x, z, 1.3)) continue;
    out.push(placement);
  }
  for (let i = 0; i < count(26); i++) {
    const [cx, cz] = inGrove(grove.radius + 6);
    const fronds = 4 + Math.floor(rand() * 6);
    for (let k = 0; k < fronds; k++) {
      const a = turn();
      const r = Math.sqrt(rand()) * 1.8;
      const [x, z] = [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
      const placement: Placement = { kind: 'fern', variant: Math.floor(rand() * 4), x, z, rotY: turn(), scale: 1.25 - r * 0.25 + rand() * 0.3 };
      if (keep.blocked(x, z, 1.6, 2) || nearPage(x, z, 1.8)) continue;
      out.push(placement);
    }
  }
  // the wall behind the grove: rock breaking out of it, and rhododendron in the clefts
  const wallSide = Math.sign(grove.x - creekX(grove.z));
  const onWall = (from: number, to: number): [number, number] => {
    const z = grove.z + (rand() - 0.5) * 90;
    return [creekX(z) + wallSide * (halfWidth(z) + from + rand() * (to - from)), z];
  };
  // big far stones are what the low tier cannot spare: in free roam at the meadow they are still in view
  for (let i = 0; i < (density < 0.6 ? 0 : count(24)); i++) {
    const [x, z] = onWall(3, 20);
    const placement: Placement = { kind: 'rock', variant: Math.floor(rand() * 7), x, z, rotY: turn(), scale: 1.6 + rand() * 1.8 };
    if (trailDistance(x, z) < 4 || keep.nearStoryPlace(x, z, 4)) continue;
    out.push(placement);
  }
  for (let i = 0; i < count(16); i++) {
    const [x0, z0] = onWall(3, 16);
    const bushes = 2 + Math.floor(rand() * 3);
    for (let k = 0; k < bushes; k++) {
      const [x, z] = [x0 + (rand() - 0.5) * 5, z0 + (rand() - 0.5) * 6];
      const placement: Placement = { kind: 'rhodo', variant: Math.floor(rand() * 3), x, z, rotY: turn(), scale: 0.8 + rand() * 0.5 };
      if (trailDistance(x, z) < 4 || keep.nearStoryPlace(x, z, 4)) continue;
      out.push(placement);
    }
  }
}
