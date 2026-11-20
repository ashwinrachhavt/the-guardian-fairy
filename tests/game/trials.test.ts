import { describe, expect, it } from 'vitest';
import { GROVE_RIDDLES, RIVER_VERSE } from '@/content/trials';
import { initialState, NOTE_PAGE_COUNT, WORD_STONE_COUNT } from '@/game/story/state';
import { trialsPassed } from '@/game/trials';
import { creekX, NOTE_PAGE_SPOTS, SITES } from '@/engine/world/valley/layout';
import { GROVE_OBJECT_KINDS } from '@/engine/fx/GroveObjects';
import { givenSpot, GROVE_ANSWERS, GROVE_OBJECT_SPOTS, objectsLying, offerToTree, treesAsking } from '@/game/groveObjects';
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

  it('lays the things in the grove, clear of the trees, and rests a given one at the foot of its tree', () => {
    const grove = SITES.glassGrove;
    for (const kind of GROVE_OBJECT_KINDS) {
      const spot = GROVE_OBJECT_SPOTS[kind];
      expect(Math.hypot(spot.x - grove.x, spot.z - grove.z)).toBeLessThan(grove.radius);
      expect(Math.min(...NOTE_PAGE_SPOTS.map((t) => Math.hypot(t.x - spot.x, t.z - spot.z)))).toBeGreaterThan(4);
    }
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

  it('counts the stones still on the bank: not the set ones, not the one in her hands', () => {
    const still = { ...initialState('forest'), riverBeat: 'hollowRevealed' as const };
    expect(stonesLeft(still)).toEqual([0, 1, 2, 3, 4]);
    expect(stonesLeft({ ...still, stonesPlaced: [3, 0], stoneInHand: 4 })).toEqual([1, 2]);
  });
});
