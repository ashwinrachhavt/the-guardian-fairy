/**
 * The arrival (DECISIONS E18): the beautiful forest between the trailhead and the creek, before anything turns grey.
 * In the bookstore's manner there is one line at the top and small things to do on the way: the chickadee hops ahead
 * toward the water, a rhododendron by the trail has a bloom to pick, and a tall poplar is worth looking up into. None
 * is required: the Hollow is revealed when she reaches the water's edge at the bend, whatever she did on the way.
 */
import { OBJECTIVES } from '@/content/objectives';
import { creekX, SITES, TRAIL } from '@/engine/world/valley/layout';
import type { EngineApi, Zone } from './EngineApi';
import { ARRIVAL_JOYS, type ArrivalJoy, type StoryEvent, type StoryState } from './story/state';

const BEND_Z = SITES.riverBend.z;
/** the trail's x at a z between the trailhead and the bend */
function trailX(z: number): number {
  for (let i = 0; i < TRAIL.length - 1; i++) {
    const [ax, az] = TRAIL[i]!;
    const [bx, bz] = TRAIL[i + 1]!;
    if (z <= az && z >= bz) return ax + ((bx - ax) * (az - z)) / (az - bz);
  }
  return TRAIL[0]![0];
}
const onTrail = (z: number) => ({ x: trailX(z), z });

/**
 * Where each joy is looked for: a point on the trail, the side of it the plant should stand on (+1 = away from the
 * creek), and how far from that point a plant may be. The valley's plants fall differently on each quality tier, so
 * the engine answers with the real bush or trunk nearest the spot.
 */
const JOY_SPOTS: Record<ArrivalJoy, { trail: { x: number; z: number }; side: number; plant: 'rhodo' | 'poplar'; reach: number; prompt: string }> = {
  bloom: { trail: onTrail(164), side: 1, plant: 'rhodo', reach: 11, prompt: OBJECTIVES.pickBloom },
  canopy: { trail: onTrail(139), side: 1, plant: 'poplar', reach: 11, prompt: OBJECTIVES.lookUp },
};
/** where the engine is asked to look for a joy's plant: a little to the chosen side of the trail, so it is beside it and not across it */
export const joySearch = (joy: ArrivalJoy) => ({ plant: JOY_SPOTS[joy].plant, spot: { x: JOY_SPOTS[joy].trail.x + JOY_SPOTS[joy].side * 5, z: JOY_SPOTS[joy].trail.z }, reach: JOY_SPOTS[joy].reach });
/** where she stands for a joy: on the trail's side of its plant, clear of the branches */
export function joyStand(joy: ArrivalJoy, plant: { x: number; z: number; radius: number }): { x: number; z: number } {
  const { trail } = JOY_SPOTS[joy];
  const dx = trail.x - plant.x;
  const dz = trail.z - plant.z;
  const d = Math.max(Math.hypot(dx, dz), 0.01);
  // a thicket's leaves and blooms reach well past the stems she cannot walk through; a trunk is only itself
  const out = Math.min(d, joy === 'bloom' ? plant.radius * 1.75 + 1 : plant.radius + 1.6);
  return { x: plant.x + (dx / d) * out, z: plant.z + (dz / d) * out };
}
/** how close to a joy she stands for its prompt */
const JOY_RADIUS = 2.3;
/** once she is this far down the trail past a joy, the chickadee stops waiting at it */
const PASSED_METRES = 7;
/** how long the camera looks up into the tree */
const CANOPY_SECONDS = 5;
const CANOPY_HEIGHT = 15;

/** the water's edge at the bend, on the trail's bank: where the waypoint points and the chickadee ends up */
export const WATERS_EDGE = { x: creekX(BEND_Z + 6) + 3.1, z: BEND_Z + 6 };
const EDGE_ID = 'waters-edge';
/**
 * Reaching the water anywhere along the bend counts, from either bank: circles down the middle of the creek, wide
 * enough to take in the wet stones at its edge and no more, so she is at the water and facing it when it happens.
 */
const EDGE_ZONES: readonly Zone[] = Array.from({ length: 9 }, (_, i) => {
  const z = BEND_Z - 12 + i * 4;
  return { id: `${EDGE_ID}-${i}`, x: creekX(z), z, radius: 4.3 };
});
export const atWatersEdge = (zoneId: string) => zoneId.startsWith(EDGE_ID);
const joyZoneId = (joy: ArrivalJoy) => `joy-${joy}`;

export type ArrivalWalk = {
  api: EngineApi;
  state(): StoryState;
  dispatch(event: StoryEvent): boolean;
};

export class Arrival {
  /** where she stands for each joy the valley has room for, and the plant it belongs to */
  private readonly found = new Map<ArrivalJoy, { stand: { x: number; z: number }; plant: { x: number; z: number } }>();
  /** each start of the arrival ends the lead-in loop of the one before */
  private walk = 0;

  constructor(private readonly arrival: ArrivalWalk) {}

  private get arriving(): boolean {
    const state = this.arrival.state();
    return state.chapter === 'river' && state.riverBeat === 'arriving';
  }

  /** the joys still on offer */
  private left(): ArrivalJoy[] {
    return ARRIVAL_JOYS.filter((joy) => this.found.has(joy) && !this.arrival.state().joys.includes(joy));
  }

  /** set the beautiful forest out as the story has it: the joys not yet found, the water's edge, the bird leading */
  begin() {
    const { api } = this.arrival;
    this.found.clear();
    for (const joy of ARRIVAL_JOYS) {
      const search = joySearch(joy);
      const plant = api.plantNear(search.plant, search.spot, search.reach);
      if (plant) this.found.set(joy, { stand: joyStand(joy, plant), plant });
    }
    api.wearBloom(this.arrival.state().joys.includes('bloom'));
    this.offer();
    void this.lead();
  }

  private offer() {
    const { api } = this.arrival;
    const left = this.left();
    api.setZones([...left.map((joy) => ({ id: joyZoneId(joy), ...this.found.get(joy)!.stand, radius: JOY_RADIUS, prompt: JOY_SPOTS[joy].prompt })), ...EDGE_ZONES]);
    api.setSparkles(left.map((joy) => ({ ...this.found.get(joy)!.plant, height: joy === 'bloom' ? 1.3 : 0.4, color: joy === 'bloom' ? ('rhodo' as const) : ('ember' as const) })));
  }

  /** the chickadee goes ahead to the next joy she has not walked past, then to the water; it never waits behind her */
  private async lead() {
    const { api } = this.arrival;
    const walk = ++this.walk;
    while (walk === this.walk && this.arriving) {
      const sage = api.whereIsSage();
      const next = this.left().find((joy) => !sage || this.found.get(joy)!.stand.z < sage.z + PASSED_METRES);
      api.setGuide(next ? this.found.get(next)!.stand : WATERS_EDGE, true);
      await api.wait(0.6);
    }
  }

  /** E at a joy. True when the zone was one of the arrival's. */
  async interact(zoneId: string): Promise<boolean> {
    const joy = ARRIVAL_JOYS.find((j) => joyZoneId(j) === zoneId);
    if (!joy) return false;
    const { api, dispatch } = this.arrival;
    const at = this.found.get(joy);
    if (!at || !dispatch({ type: 'JOY_FOUND', joy })) return true;
    this.offer();
    if (joy === 'bloom') {
      // the bloom goes into her hair, and a few petals come away with it
      api.wearBloom(true);
      api.petalSwirl(2.4);
    } else {
      await api.regard({ ...at.plant, height: CANOPY_HEIGHT }, CANOPY_SECONDS);
    }
    return true;
  }

  /** the beauty is over: nothing of the arrival is left to do, and the bird is gone from a forest with nothing moving */
  end() {
    const { api } = this.arrival;
    this.walk++;
    api.setSparkles([]);
    api.dismissGuide();
  }
}
