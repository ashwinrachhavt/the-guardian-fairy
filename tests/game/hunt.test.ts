import { describe, expect, it } from 'vitest';
import { MEADOW_HUNT } from '@/content/meadow';
import { OBJECTIVES } from '@/content/objectives';
import { GROVE_RIDDLES } from '@/content/trials';
import { GROVE_OBJECT_KINDS } from '@/engine/fx/GroveObjects';
import { hidingSpot } from '@/engine/world/valley/hides';
import { ANIMALS_AT_HOME, ANIMALS_WANDERED, creekDistance, GROVE_HIDES, GROVE_HIDE_SOUTH_LIMIT, inPlayArea, MEADOW_ANIMALS, NOTE_PAGE_SPOTS, scatterValley, SITES, waterHalfWidth, type Placement } from '@/engine/world/valley/layout';
import { mistFrontFor } from '@/game/Director';
import type { EngineApi, OrbHit, Zone } from '@/game/EngineApi';
import { GROVE_ANSWERS, OBJECT_NAMES, RIDDLE_HINT_SECONDS, WHERE_HINT_SECONDS } from '@/game/groveObjects';
import { animalsMet, MEADOW_GATHER_RADIUS, meadowWaypoint, MeadowVoices } from '@/game/meadowVoices';
import { ANIMALS, initialVoices, interact, type Animal } from '@/game/puzzle/voices';
import { reduce } from '@/game/story/reducer';
import { initialState, type StoryEvent, type StoryState } from '@/game/story/state';
import { animalMarks } from '@/game/valleyMap';
import { perchRocks } from '@/game/wanderFinds';

type Point = { x: number; z: number };
const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const DENSITIES = [1, 0.7, 0.45];
const TRUNKS = ['poplar', 'birch', 'hemlock'];
const WALK_SPEED = 2.4;
const nearest = (placed: readonly Placement[], kinds: readonly string[], at: Point) => Math.min(...placed.filter((p) => kinds.includes(p.kind)).map((p) => apart(p, at)));
/** the valley as the engine grows it: the scatter, and the authored rocks laid over it */
const valley = (density: number) => [...scatterValley(density), ...perchRocks()];
const inChapter = (chapter: 'grove' | 'meadow') => mistFrontFor({ ...initialState('forest'), chapter })!;
/** the biggest set of places that are all at least `metres` from one another */
function spreadSet(places: readonly Point[], metres: number): number {
  let best = 0;
  for (let mask = 0; mask < 1 << places.length; mask++) {
    const chosen = places.filter((_, i) => mask & (1 << i));
    if (chosen.length > best && chosen.every((a, i) => chosen.slice(i + 1).every((b) => apart(a, b) >= metres))) best = chosen.length;
  }
  return best;
}

describe('the grove as a hunt across the valley', () => {
  for (const density of DENSITIES) {
    const placed = valley(density);
    const spots = GROVE_ANSWERS.map((kind) => hidingSpot(GROVE_HIDES[kind], placed, GROVE_HIDE_SOUTH_LIMIT));

    it(`hides four answers a long walk from their trees and one near, at density ${density}`, () => {
      const walks = spots.map((spot, page) => apart(spot, NOTE_PAGE_SPOTS[page]!));
      expect(walks.filter((w) => w >= 60 && w <= 150)).toHaveLength(4);
      // the bloom is the near one: the first answer comes quickly and teaches the rest
      expect(walks[GROVE_ANSWERS.indexOf('bloom')]!).toBeLessThan(40);
      // none within earshot of any tree's riddle, so none is found by standing in the grove
      for (const spot of spots) for (const tree of NOTE_PAGE_SPOTS) expect(apart(spot, tree)).toBeGreaterThan(8);
    });

    it(`spreads them: four at least 60 m from one another, none beside another, at density ${density}`, () => {
      expect(spreadSet(spots, 60)).toBeGreaterThanOrEqual(4);
      for (const [i, a] of spots.entries()) for (const b of spots.slice(i + 1)) expect(apart(a, b)).toBeGreaterThan(20);
    });

    it(`keeps every hiding place where she can go in the grove chapter and can see into, at density ${density}`, () => {
      for (const [i, spot] of spots.entries()) {
        const kind = GROVE_ANSWERS[i]!;
        expect(inPlayArea(spot.x, spot.z), kind).toBe(true);
        // short of the mist that closes the grove
        expect(spot.z, kind).toBeGreaterThan(inChapter('grove') + 6);
        // out of the water
        expect(creekDistance(spot.x, spot.z), kind).toBeGreaterThan(waterHalfWidth(spot.z) + 0.5);
        // no trunk on it; no thicket over it, but for the bloom, which lies at the laurel's edge
        expect(nearest(placed, TRUNKS, spot), kind).toBeGreaterThan(2);
        expect(nearest(placed, ['rhodo'], spot), kind).toBeGreaterThan(kind === 'bloom' ? 2.4 : 3.5);
      }
    });

    it(`stands each answer beside the landmark its tree speaks of, at density ${density}`, () => {
      const landmark: Record<string, readonly string[]> = { stump: ['stump', 'rottedStump'], boulder: ['boulder'], log: ['log', 'brokenLog'], thicket: ['rhodo'] };
      for (const [i, spot] of spots.entries()) {
        const hide = GROVE_HIDES[GROVE_ANSWERS[i]!];
        if (hide.beside === 'water') expect(creekDistance(spot.x, spot.z) - waterHalfWidth(spot.z)).toBeCloseTo(0.8, 5);
        else expect(nearest(placed, landmark[hide.beside]!, spot), hide.beside).toBeLessThan(4);
      }
    });
  }

  it('says where to look soon, and shows the answer only after there was time to walk there and search', () => {
    const placed = valley(1);
    const farthest = Math.max(...GROVE_ANSWERS.map((kind, page) => apart(hidingSpot(GROVE_HIDES[kind], placed, GROVE_HIDE_SOUTH_LIMIT), NOTE_PAGE_SPOTS[page]!)));
    expect(WHERE_HINT_SECONDS).toBeLessThanOrEqual(30);
    expect(RIDDLE_HINT_SECONDS - WHERE_HINT_SECONDS).toBeGreaterThan((farthest / WALK_SPEED) * 2);
  });

  it('has a place for every answer, and never names the thing in saying where it lies', () => {
    expect(Object.keys(GROVE_HIDES).sort()).toEqual([...GROVE_OBJECT_KINDS].sort());
    for (const [page, riddle] of GROVE_RIDDLES.entries()) {
      for (const word of OBJECT_NAMES[GROVE_ANSWERS[page]!].split(' ')) expect(riddle.where.toLowerCase()).not.toContain(word);
    }
  });
});

describe('the animals wandered', () => {
  const places = ANIMALS.map((a) => ANIMALS_WANDERED[a]);

  it('leaves only the deer in the meadow', () => {
    expect(ANIMALS_WANDERED.deer).toMatchObject(MEADOW_ANIMALS.deer);
    for (const a of ANIMALS.filter((x) => x !== 'deer')) expect(apart(ANIMALS_WANDERED[a], SITES.meadow)).toBeGreaterThan(SITES.meadow.radius + 20);
    for (const a of ANIMALS) expect(apart(ANIMALS_AT_HOME[a], SITES.meadow)).toBeLessThan(SITES.meadow.radius);
  });

  it('makes each voice a walk of 60 to 150 m from the one who held it, and no two animals neighbours', () => {
    // the voices go round: the deer holds the frog's, the frog the raven's, the raven the hummingbird's, the hummingbird the deer's
    const start = initialVoices().holding;
    for (const holder of ANIMALS) {
      const leg = apart(ANIMALS_WANDERED[holder], ANIMALS_WANDERED[start[holder]!]);
      expect(leg, `${holder} to ${start[holder]}`).toBeGreaterThanOrEqual(60);
      expect(leg, `${holder} to ${start[holder]}`).toBeLessThanOrEqual(150);
    }
    for (const [i, a] of places.entries()) for (const b of places.slice(i + 1)) expect(apart(a, b)).toBeGreaterThan(40);
  });

  for (const density of DENSITIES) {
    it(`puts each where she can go in the meadow chapter, on open ground out of the water, at density ${density}`, () => {
      const placed = valley(density);
      for (const a of ANIMALS) {
        const at = ANIMALS_WANDERED[a];
        expect(inPlayArea(at.x, at.z), a).toBe(true);
        expect(at.z, a).toBeGreaterThan(inChapter('meadow') + 6);
        expect(creekDistance(at.x, at.z), a).toBeGreaterThan(waterHalfWidth(at.z) + 0.5);
        expect(nearest(placed, TRUNKS, at), a).toBeGreaterThan(2.4);
        expect(nearest(placed, ['rhodo', 'log', 'brokenLog', 'stump', 'rottedStump'], at), a).toBeGreaterThan(2.4);
        // the raven sits on her sitting rock; nothing else has a boulder under it
        if (a === 'raven') expect(nearest(placed, ['boulder'], at)).toBeLessThan(0.1);
        else expect(nearest(placed, ['boulder'], at), a).toBeGreaterThan(2.4);
      }
      // the hummingbird has its laurel on every tier
      expect(nearest(placed, ['rhodo'], ANIMALS_WANDERED.hummingbird)).toBeLessThan(3.5);
    });
  }

  it('tells her where each owner went, by a place the map names', () => {
    expect(MEADOW_HUNT.where.frog).toContain('Glass Grove');
    expect(MEADOW_HUNT.where.raven).toContain('River Bend');
    expect(MEADOW_HUNT.where.hummingbird).toContain('Ford');
    expect(MEADOW_HUNT.where.deer).toContain('meadow');
  });

  it('marks on the map only the animals she has been to', () => {
    const meadow: StoryState = { ...initialState('forest'), chapter: 'meadow', voices: initialVoices() };
    expect(animalMarks(meadow)).toEqual([]);
    const caught = reduce(meadow, { type: 'ANIMAL_MET', animal: 'deer' });
    expect(animalMarks(caught).map((m) => m.animal)).toEqual(['deer']);
    const sent = reduce(caught, { type: 'ANIMAL_MET', animal: 'frog' });
    expect(animalMarks(sent)).toEqual([expect.objectContaining({ animal: 'deer' }), { animal: 'frog', x: ANIMALS_WANDERED.frog.x, z: ANIMALS_WANDERED.frog.z }]);
    expect(animalsMet(initialVoices())).toEqual([]);
    expect(animalMarks({ ...sent, chapter: 'keeper' })).toEqual([]);
  });

  it('points the compass at the deer while her hands are empty, and nowhere while she works out where a voice belongs', () => {
    expect(meadowWaypoint(initialVoices())).toBe(ANIMALS_WANDERED.deer);
    expect(meadowWaypoint(interact(initialVoices(), 'deer').puzzle)).toBeNull();
  });
});

/** the meadow mission against a story and an engine that only records what it was asked */
function mission(sage: Point) {
  let state: StoryState = { ...initialState('forest'), chapter: 'meadow', voices: initialVoices() };
  let zones: Zone[] = [];
  let hit: (h: OrbHit) => void = () => {};
  const said: string[] = [];
  const asked: [string, ...unknown[]][] = [];
  let healed = 0;
  const at = { ...sage };
  const answers: Record<string, unknown> = {
    orbs: { onHit: (handler: (h: OrbHit) => void) => void (hit = handler) },
    // the hint loop ticks once a second and never needs to turn in these tests; every other wait is over at once
    wait: (seconds: number) => (seconds === 1 ? new Promise<void>(() => {}) : Promise.resolve()),
    whereIsSage: () => ({ ...at, heading: 0 }),
    setZones: (next: Zone[]) => void (zones = next),
  };
  const api = new Proxy({} as EngineApi, { get: (_, key: string) => answers[key] ?? ((...args: unknown[]) => void asked.push([key, ...args])) });
  const voices = new MeadowVoices({
    api,
    state: () => state,
    dispatch: (event: StoryEvent) => {
      const next = reduce(state, event);
      const changed = next !== state;
      state = next;
      return changed;
    },
    say: (text) => void said.push(text),
    setObjective: () => {},
    setCarried: () => {},
    healed: async () => void healed++,
  });
  const settled = () => new Promise((resolve) => setTimeout(resolve, 0));
  return {
    voices,
    said,
    asked,
    zones: () => zones,
    state: () => state,
    dispatch: (event: StoryEvent) => void (state = reduce(state, event)),
    healed: () => healed,
    moveTo: (to: Point) => Object.assign(at, to),
    async send(animal: Animal) {
      hit({ point: { ...ANIMALS_WANDERED[animal], y: 0 }, target: 'animal', id: animal });
      await settled();
    },
    settled,
  };
}

describe('the meadow mission across the valley', () => {
  it('sends the animals out when the chapter begins, with a place to catch from and earshot round each', () => {
    const m = mission(SITES.meadow);
    m.voices.enter();
    expect(m.asked).toContainEqual(['setAnimalsWandered', true]);
    for (const a of ANIMALS) {
      expect(m.zones().find((z) => z.id === `animal-${a}`)).toMatchObject({ x: ANIMALS_WANDERED[a].x, z: ANIMALS_WANDERED[a].z });
      expect(m.zones().find((z) => z.id === `animal-near-${a}`)!.radius).toBeGreaterThan(10);
    }
  });

  it('lets her hear an animal as she comes into earshot of it', () => {
    const m = mission(SITES.meadow);
    m.voices.enter();
    expect(m.voices.entered('animal-near-frog')).toBe(true);
    // the frog caws
    expect(m.asked).toContainEqual(['playVoice', 'raven']);
    expect(m.asked).toContainEqual(['animalReact', 'frog', 'call']);
    expect(m.voices.entered('page-0')).toBe(false);
  });

  it('says where each owner went as its voice comes into her hands, by catching and by the chain', async () => {
    const m = mission(SITES.meadow);
    m.voices.enter();
    m.voices.interact('animal-deer');
    expect(m.said.at(-1)).toBe(MEADOW_HUNT.where.frog);
    expect(m.voices.objective()).toBe(OBJECTIVES.carrying('frog'));
    expect(m.voices.waypoint()).toBeNull();
    await m.send('frog');
    expect(m.state().voices).toMatchObject({ carried: 'raven' });
    expect(m.said.at(-1)).toBe(MEADOW_HUNT.where.raven);
  });

  it('keeps the wrong-voice comedy and the two-miss help at a distance: the owner glows where it wandered', async () => {
    const m = mission(SITES.meadow);
    m.voices.enter();
    m.voices.interact('animal-deer');
    await m.send('raven');
    expect(m.asked).toContainEqual(['animalReact', 'raven', 'confused']);
    expect(m.voices.waypoint()).toBeNull();
    await m.send('hummingbird');
    expect(m.voices.waypoint()).toBe(ANIMALS_WANDERED.frog);
    expect(m.asked).toContainEqual(['setGuide', ANIMALS_WANDERED.frog, true]);
    expect(m.state().voices).toMatchObject({ carried: 'frog' });
  });

  it('asks her back to the meadow when the last voice goes home far from it, and heals only when she is there', async () => {
    const m = mission(SITES.meadow);
    m.voices.enter();
    // she begins at the frog by the grove, so the frog's own voice is the last to go home
    m.voices.interact('animal-frog');
    m.moveTo(ANIMALS_WANDERED.frog);
    for (const a of ['raven', 'hummingbird', 'deer', 'frog'] as const) await m.send(a);
    expect(m.healed()).toBe(0);
    expect(m.said.at(-1)).toBe(MEADOW_HUNT.home);
    expect(m.voices.objective()).toBe(OBJECTIVES.meadowHome);
    expect(m.voices.waypoint()).toBe(SITES.meadow);
    expect(m.zones()).toEqual([{ id: 'meadow-home', x: SITES.meadow.x, z: SITES.meadow.z, radius: MEADOW_GATHER_RADIUS }]);
    expect(m.asked).not.toContainEqual(['setAnimalsWandered', false]);
    m.voices.entered('meadow-home');
    await m.settled();
    expect(m.asked).toContainEqual(['setAnimalsWandered', false]);
    expect(m.healed()).toBe(1);
    // walking out and in again does not heal it twice
    m.voices.entered('meadow-home');
    await m.settled();
    expect(m.healed()).toBe(1);
  });

  it('says nothing more when the last voice goes home with her in the meadow: the zone she stands in heals it', async () => {
    const m = mission(SITES.meadow);
    m.voices.enter();
    m.voices.interact('animal-deer');
    for (const a of ['frog', 'raven', 'hummingbird', 'deer'] as const) await m.send(a);
    expect(m.said).not.toContain(MEADOW_HUNT.home);
    expect(m.zones().map((z) => z.id)).toEqual(['meadow-home']);
  });

  it('comes back from a save taken after the last voice went home: the animals at home, the meadow waiting for her', () => {
    const m = mission(ANIMALS_WANDERED.raven);
    for (const a of ['deer', 'frog', 'raven', 'hummingbird', 'deer'] as const) m.dispatch({ type: 'ANIMAL_MET', animal: a });
    m.voices.enter();
    expect(m.asked).toContainEqual(['setAnimalsWandered', false]);
    expect(m.zones().map((z) => z.id)).toEqual(['meadow-home']);
  });
});
