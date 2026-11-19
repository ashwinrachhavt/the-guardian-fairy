import { describe, expect, it } from 'vitest';
import { GROVE_RIDDLES, RIVER_VERSE } from '@/content/trials';
import { initialState, NOTE_PAGE_COUNT, WORD_STONE_COUNT } from '@/game/story/state';
import { shuffledChoices, trialsPassed } from '@/game/trials';
import { creekX, SITES } from '@/engine/world/valley/layout';
import { mistFrontFor } from '@/game/Director';
import { STEPPING_STAND, STEPPING_STONES, stonesLeft, WORD_STONE_SPOTS } from '@/game/riverStones';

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

  it('offers every riddle its right answer among the choices, in a steady order', () => {
    for (const [i, riddle] of GROVE_RIDDLES.entries()) {
      const choices = shuffledChoices(riddle.answer, riddle.others, i);
      expect(choices).toContain(riddle.answer);
      expect(choices).toHaveLength(4);
      expect(shuffledChoices(riddle.answer, riddle.others, i)).toEqual(choices);
    }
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
