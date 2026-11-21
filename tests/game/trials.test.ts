import { describe, expect, it } from 'vitest';
import { GROVE_RIDDLES, RIVER_VERSE } from '@/content/trials';
import { initialState, NOTE_PAGE_COUNT, WORD_STONE_COUNT } from '@/game/story/state';
import { trialsPassed } from '@/game/trials';
import { creekX, GROVE_HIDES, GROVE_HIDE_SOUTH_LIMIT, inPlayArea, NOTE_PAGE_SPOTS, scatterValley, SITES, trailDistance, waterHalfWidth } from '@/engine/world/valley/layout';
import { HIDE_SEARCH_RADIUS, hidingSpot } from '@/engine/world/valley/hides';
import { GROVE_OBJECT_KINDS } from '@/engine/fx/GroveObjects';
import { givenSpot, GROVE_ANSWERS, objectsLying, offerToTree, treesAsking } from '@/game/groveObjects';
import { mistFrontFor } from '@/game/Director';
import { STEPPING_STAND, STEPPING_STONES, stonesLeft, stoneVerdict, WORD_STONE_SPOTS } from '@/game/riverStones';

describe('the three trials', () => {
  it('counts a trial as passed when its chapter is behind her', () => {
    const at = (chapter: ReturnType<typeof initialState>['chapter']) => trialsPassed({ ...initialState('forest'), chapter });
    expect([at('river'), at('grove'), at('meadow'), at('keeper'), at('end')]).toEqual([0, 1, 2, 3, 3]);
  });

  it('has a gap in the verse for every answer, and a riddle for every page', () => {
    expect(RIVER_VERSE.lines.join(' ').split('___').length - 1).toBe(RIVER_VERSE.answers.length);
    expect(RIVER_VERSE.answers).toHaveLength(WORD_STONE_COUNT);
    expect(GROVE_RIDDLES).toHaveLength(NOTE_PAGE_COUNT);
  });

  it('gives every glass tree its own answer, one of the five things on the grove floor', () => {
    expect(GROVE_ANSWERS).toHaveLength(GROVE_RIDDLES.length);
    expect([...GROVE_ANSWERS].sort()).toEqual([...GROVE_OBJECT_KINDS].sort());
  });

  it('lets a tree take only its own answer, refusing anything else with no penalty, and shows the right one after two refusals', () => {
    const first = offerToTree({}, 0, 'stone');
    expect(first.verdict).toBe('accept');
    const once = offerToTree({}, 1, 'feather');
    expect(once).toEqual({ verdict: 'refuse', tries: { 1: 1 }, glow: null });
    const twice = offerToTree(once.tries, 1, 'bloom');
    expect(twice).toEqual({ verdict: 'refuse', tries: { 1: 2 }, glow: 'acorn' });
    // the count is the tree's own: another tree starts afresh
    expect(offerToTree(twice.tries, 2, 'acorn')).toMatchObject({ verdict: 'refuse', glow: null });
    // and the right answer is still taken after any number of tries
    expect(offerToTree(twice.tries, 1, 'acorn').verdict).toBe('accept');
  });

  it('counts the things still on the floor: not the given ones, not the one in her hand', () => {
    expect(objectsLying([], null)).toEqual(['stone', 'acorn', 'feather', 'frond', 'bloom']);
    expect(objectsLying([0, 4], 'acorn')).toEqual(['feather', 'frond']);
    expect(treesAsking([0, 4])).toEqual([1, 2, 3]);
  });

  it('hides the five things out from the trees, apart from each other, on every tier', () => {
    const grove = SITES.glassGrove;
    for (const density of [1, 0.7, 0.45]) {
      const grown = scatterValley(density);
      const spots = GROVE_OBJECT_KINDS.map((kind) => hidingSpot(GROVE_HIDES[kind], grown, GROVE_HIDE_SOUTH_LIMIT));
      for (const [i, spot] of spots.entries()) {
        // a walk out from the trees, never against the mist or out of the valley
        expect(Math.hypot(spot.x - grove.x, spot.z - grove.z)).toBeGreaterThan(18);
        // out of reach of every tree's riddle, so the hunt is a walk away from the trees
        for (const tree of NOTE_PAGE_SPOTS) expect(Math.hypot(spot.x - tree.x, spot.z - tree.z)).toBeGreaterThan(8);
        // the riddle's place is real: a fitting prop stands within a few steps (the water and the laurel are always there)
        const hide = GROVE_HIDES[GROVE_OBJECT_KINDS[i]!];
        const props = { stump: ['stump', 'rottedStump'], boulder: ['boulder', 'rock'], log: ['log', 'brokenLog'], thicket: ['rhodo'], water: [] }[hide.beside] as string[];
        if (props.length) expect(grown.some((p) => props.includes(p.kind) && Math.hypot(p.x - spot.x, p.z - spot.z) < 4.5)).toBe(true);
        expect(spot.z).toBeGreaterThan(GROVE_HIDE_SOUTH_LIMIT - 3);
        expect(inPlayArea(spot.x, spot.z)).toBe(true);
        expect(Math.hypot(spot.x - GROVE_HIDES[GROVE_OBJECT_KINDS[i]!].x, spot.z - GROVE_HIDES[GROVE_OBJECT_KINDS[i]!].z)).toBeLessThan(HIDE_SEARCH_RADIUS + 4);
        for (const other of spots.slice(i + 1)) expect(Math.hypot(spot.x - other.x, spot.z - other.z)).toBeGreaterThan(12);
      }
    }
  });

  it('hides the river stone on the bank at the waterline, on the grove side', () => {
    const spot = hidingSpot(GROVE_HIDES.stone, [], GROVE_HIDE_SOUTH_LIMIT);
    expect(spot.x - creekX(spot.z) - waterHalfWidth(spot.z)).toBeCloseTo(0.8, 5);
    // and never under one of the creek's own stones
    const grown = scatterValley(1);
    const clear = hidingSpot(GROVE_HIDES.stone, grown, GROVE_HIDE_SOUTH_LIMIT);
    expect(grown.some((p) => (p.kind === 'rock' || p.kind === 'boulder') && Math.hypot(p.x - clear.x, p.z - clear.z) < 1.3 * Math.max(1, p.scale))).toBe(false);
  });

  it('hides a thing beside the nearest fitting prop, on the side she comes from, and where it was told when none is near', () => {
    const stump = { kind: 'stump' as const, variant: 0, x: 10, z: 10, rotY: 0, scale: 1 };
    const far = { ...stump, x: 40 };
    expect(hidingSpot({ x: 14, z: 10, beside: 'stump' }, [far, stump], 0)).toEqual({ x: 11.1, z: 10 });
    expect(hidingSpot({ x: 14, z: 10, beside: 'boulder' }, [far, stump], 0)).toEqual({ x: 14, z: 10 });
    // a prop behind the mist is not used
    expect(hidingSpot({ x: 14, z: 10, beside: 'stump' }, [stump], 20)).toEqual({ x: 14, z: 10 });
  });

  it('rests a given thing at the foot of its tree', () => {
    for (const [page, tree] of NOTE_PAGE_SPOTS.entries()) expect(Math.hypot(givenSpot(page).x - tree.x, givenSpot(page).z - tree.z)).toBeLessThan(1.5);
  });

  it('takes the river\'s words only in the order of its verse', () => {
    const still = { ...initialState('forest'), riverBeat: 'hollowRevealed' as const };
    expect(stoneVerdict({ ...still, stoneInHand: 0 }, 0)).toBe('set');
    expect(stoneVerdict({ ...still, stoneInHand: 2 }, 2)).toBe('refused');
    expect(stoneVerdict({ ...still, stonesPlaced: [0, 1], stoneInHand: 2 }, 2)).toBe('set');
    expect(stoneVerdict({ ...still, stonesPlaced: [0, 1], stoneInHand: null }, 2)).toBe('refused');
  });

  it('lays a word-stone for every gap on the trail side of the creek, near the bend and short of the mist', () => {
    const bend = { x: creekX(SITES.riverBend.z), z: SITES.riverBend.z };
    const mist = mistFrontFor(initialState('forest'))!;
    expect(WORD_STONE_SPOTS).toHaveLength(WORD_STONE_COUNT);
    expect(STEPPING_STONES).toHaveLength(WORD_STONE_COUNT);
    for (const spot of WORD_STONE_SPOTS) {
      expect(Math.hypot(spot.x - bend.x, spot.z - bend.z)).toBeLessThan(25);
      // out of the water, on the bank she arrives on
      expect(spot.x - creekX(spot.z)).toBeGreaterThan(3);
      expect(spot.z).toBeGreaterThan(mist + 10);
      // in sight of the bend or of another stone
      const others = [bend, ...WORD_STONE_SPOTS.filter((o) => o !== spot)];
      expect(Math.min(...others.map((o) => Math.hypot(o.x - spot.x, o.z - spot.z)))).toBeLessThan(11);
    }
    // she sets them down from her own bank
    expect(STEPPING_STAND.x - creekX(STEPPING_STAND.z)).toBeGreaterThan(3);
  });

  it('makes fetching the words in verse order a short walk that turns about, not a zig-zag down the bank', () => {
    const trip = (s: { x: number; z: number }) => 2 * Math.hypot(s.x - STEPPING_STAND.x, s.z - STEPPING_STAND.z);
    const walk = WORD_STONE_SPOTS.reduce((sum, s) => sum + trip(s), 0);
    expect(walk).toBeLessThan(70);
    // each trip a little longer than the one before, so she learns the bank as she goes
    const trips = WORD_STONE_SPOTS.map(trip);
    for (let i = 1; i < trips.length; i++) expect(trips[i]!).toBeGreaterThan(trips[i - 1]! - 1);
    // not a straight line: the stones lie both upstream and downstream of where she sets them down
    const sides = new Set(WORD_STONE_SPOTS.map((s) => Math.sign(s.z - STEPPING_STAND.z)));
    expect(sides.size).toBe(2);
  });

  it('keeps every word-stone on open bank at every quality tier: no thicket, trunk or boulder over it or on the way to it, and off the trail', () => {
    for (const density of [1, 0.7, 0.45]) {
      const placed = scatterValley(density);
      for (const spot of WORD_STONE_SPOTS) {
        const nearest = (kinds: string[]) => Math.min(...placed.filter((p) => kinds.includes(p.kind)).map((p) => Math.hypot(p.x - spot.x, p.z - spot.z)));
        expect(nearest(['rhodo'])).toBeGreaterThan(3.5);
        expect(nearest(['poplar', 'birch', 'hemlock'])).toBeGreaterThan(2.5);
        expect(nearest(['boulder', 'log', 'brokenLog'])).toBeGreaterThan(2.3);
        expect(trailDistance(spot.x, spot.z)).toBeGreaterThan(1.8);
        // near enough the trail to be seen from it
        expect(trailDistance(spot.x, spot.z)).toBeLessThan(8);
        // and nothing to walk round between it and the stepping stones
        const dx = spot.x - STEPPING_STAND.x;
        const dz = spot.z - STEPPING_STAND.z;
        for (const p of placed.filter((q) => ['boulder', 'log', 'brokenLog', 'rhodo', 'poplar', 'birch', 'hemlock'].includes(q.kind) || (q.kind === 'rock' && q.scale >= 0.6))) {
          const k = Math.max(0, Math.min(1, ((p.x - STEPPING_STAND.x) * dx + (p.z - STEPPING_STAND.z) * dz) / (dx * dx + dz * dz)));
          expect(Math.hypot(STEPPING_STAND.x + dx * k - p.x, STEPPING_STAND.z + dz * k - p.z)).toBeGreaterThan(0.9);
        }
      }
    }
  });

  it('counts the stones still on the bank: not the set ones, not the one in her hands', () => {
    const still = { ...initialState('forest'), riverBeat: 'hollowRevealed' as const };
    expect(stonesLeft(still)).toEqual([0, 1, 2, 3, 4]);
    expect(stonesLeft({ ...still, stonesPlaced: [3, 0], stoneInHand: 4 })).toEqual([1, 2]);
  });
});
