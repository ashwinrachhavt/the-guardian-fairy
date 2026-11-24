/**
 * The valley as a map: what is drawn, what the story has reached, and where the forest is alive. Pure functions of
 * the layout and the story state, so the map can never disagree with the world.
 */
import type { PlaceId } from '@/content/places';
import { ANIMALS_WANDERED, creekX, DEN, halfWidth, NOTE_PAGE_SPOTS, scatterValley, SITES, SPOTS, TRAIL, VALLEY } from '@/engine/world/valley/layout';
import { GROVE_HEAL_RADIUS, MEADOW_HEAL_RADIUS, PAGE_HEAL_RADIUS, RIVER_HEAL_RADIUS } from './healing';
import { animalsMet } from './meadowVoices';
import type { Animal } from './puzzle/voices';
import type { Chapter, StoryState } from './story/state';

export type MapPlace = {
  id: PlaceId;
  x: number;
  z: number;
  /** how close counts as being there (m) */
  radius: number;
  /** 1..4 for the chapter that happens here */
  chapter: number | null;
  /** the named spot she arrives at when she travels here by the map; the ford and the den are walked to */
  spot: string | null;
};

const FORD_Z = -24;
export const MAP_PLACES: readonly MapPlace[] = [
  { id: 'trailhead', x: SPOTS.trailhead!.x, z: SPOTS.trailhead!.z, radius: 10, chapter: null, spot: 'trailhead' },
  { id: 'riverBend', x: SITES.riverBend.x, z: SITES.riverBend.z, radius: 16, chapter: 1, spot: 'river-bend' },
  { id: 'glassGrove', x: SITES.glassGrove.x, z: SITES.glassGrove.z, radius: SITES.glassGrove.radius, chapter: 2, spot: 'glass-grove' },
  { id: 'ford', x: creekX(FORD_Z), z: FORD_Z, radius: 7, chapter: null, spot: null },
  { id: 'meadow', x: SITES.meadow.x, z: SITES.meadow.z, radius: SITES.meadow.radius, chapter: 3, spot: 'meadow' },
  { id: 'falls', x: SITES.falls.x, z: SITES.falls.z + 8, radius: 12, chapter: 4, spot: 'falls' },
  { id: 'den', x: DEN.x, z: DEN.z, radius: 6, chapter: 4, spot: null },
];

const ORDER: readonly Chapter[] = ['bookstore', 'river', 'grove', 'meadow', 'keeper', 'dawn', 'end'];
const reached = (state: StoryState, chapter: Chapter) => ORDER.indexOf(state.chapter) >= ORDER.indexOf(chapter);

/** the places the story has shown her so far; the rest of the map stays under mist */
export function knownPlaces(state: StoryState): Set<PlaceId> {
  const known = new Set<PlaceId>(['trailhead', 'riverBend']);
  if (reached(state, 'grove')) known.add('glassGrove');
  if (reached(state, 'meadow')) known.add('ford').add('meadow');
  if (reached(state, 'keeper')) known.add('falls');
  if (reached(state, 'dawn') || (state.chapter === 'keeper' && state.keeperBeat !== 'tracking')) known.add('den');
  return known;
}

/** 0-based index of the chapter being played (0 = the river … 4 = dawn), for the legend */
export const chapterIndex = (state: StoryState) => Math.max(0, Math.min(4, ORDER.indexOf(state.chapter) - 1));

export type Ring = { x: number; z: number; r: number };
/** how the valley looks on the map: all alive (the illusion, or after the release), or hollow with healed rings */
export type ValleyLook = { hollow: boolean; rings: Ring[]; flowing: boolean; glass: boolean };

export function valleyLook(state: StoryState): ValleyLook {
  const before = state.chapter === 'bookstore' || (state.chapter === 'river' && state.riverBeat === 'arriving');
  if (before || reached(state, 'dawn')) return { hollow: false, rings: [], flowing: true, glass: false };
  const rings: Ring[] = [];
  const riverHealed = reached(state, 'grove') || state.riverBeat === 'transformed';
  if (riverHealed) rings.push({ x: SITES.riverBend.x, z: SITES.riverBend.z, r: RIVER_HEAL_RADIUS });
  for (const page of state.pagesFound) rings.push({ ...NOTE_PAGE_SPOTS[page]!, r: PAGE_HEAL_RADIUS });
  if (reached(state, 'meadow')) rings.push({ x: SITES.glassGrove.x, z: SITES.glassGrove.z, r: GROVE_HEAL_RADIUS });
  if (reached(state, 'keeper')) rings.push({ x: SITES.meadow.x, z: SITES.meadow.z, r: MEADOW_HEAL_RADIUS });
  return { hollow: true, rings, flowing: riverHealed, glass: !reached(state, 'meadow') };
}

/** the hunt for the animals: each one she has been to, where it wandered. One not yet found is never shown */
export function animalMarks(state: StoryState): { animal: Animal; x: number; z: number }[] {
  if (state.chapter !== 'meadow' || !state.voices) return [];
  return animalsMet(state.voices).map((animal) => ({ animal, x: ANIMALS_WANDERED[animal].x, z: ANIMALS_WANDERED[animal].z }));
}

export const aliveAt =(look: ValleyLook, x: number, z: number) => !look.hollow || look.rings.some((ring) => Math.hypot(x - ring.x, z - ring.z) < ring.r);

/** the named place she is standing in, if any (nearest centre wins) */
export function placeAt(x: number, z: number): MapPlace | null {
  let best: MapPlace | null = null;
  let bestD = Infinity;
  for (const place of MAP_PLACES) {
    const d = Math.hypot(x - place.x, z - place.z);
    if (d < place.radius && d < bestD) {
      best = place;
      bestD = d;
    }
  }
  return best;
}

export type MapTree = { x: number; z: number; r: number; kind: 'poplar' | 'birch' | 'hemlock' | 'rhodo'; inGrove: boolean };
export type ValleyDrawing = {
  /** [x, z] polylines, trailhead end first */
  creek: [number, number][];
  trail: [number, number][];
  /** the edges of the walkable floor, either side of the creek */
  rimLeft: [number, number][];
  rimRight: [number, number][];
  trees: MapTree[];
  fallsZ: number;
};

let drawing: ValleyDrawing | null = null;
/** the fixed geometry of the map, built once from the same layout the world is built from */
export function valleyDrawing(): ValleyDrawing {
  if (drawing) return drawing;
  const zs: number[] = [];
  for (let z = VALLEY.zMax + 12; z >= VALLEY.fallsZ - 22; z -= 3) zs.push(z);
  const rim = (side: 1 | -1) => zs.filter((z) => z <= VALLEY.zMax && z >= VALLEY.fallsZ).map((z) => [creekX(z) + side * (halfWidth(z) + 8), z] as [number, number]);
  const trees = scatterValley(1)
    .filter((p): p is typeof p & { kind: MapTree['kind'] } => p.kind === 'poplar' || p.kind === 'birch' || p.kind === 'hemlock' || p.kind === 'rhodo')
    .map((p) => ({
      x: p.x,
      z: p.z,
      r: (p.kind === 'rhodo' ? 1.0 : p.kind === 'hemlock' ? 1.9 : 2.2) * p.scale,
      kind: p.kind,
      inGrove: Math.hypot(p.x - SITES.glassGrove.x, p.z - SITES.glassGrove.z) < SITES.glassGrove.radius + 8,
    }));
  drawing = { creek: zs.map((z) => [creekX(z), z]), trail: TRAIL.map(([x, z]) => [x, z]), rimLeft: rim(-1), rimRight: rim(1), trees, fallsZ: VALLEY.fallsZ };
  return drawing;
}
