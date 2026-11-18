import { describe, expect, it } from 'vitest';
import { GROVE_RIDDLES, RIVER_VERSE } from '@/content/trials';
import { initialState, NOTE_PAGE_COUNT } from '@/game/story/state';
import { shuffledChoices, trialsPassed, wrongGaps } from '@/game/trials';

describe('the three trials', () => {
  it('counts a trial as passed when its chapter is behind her', () => {
    const at = (chapter: ReturnType<typeof initialState>['chapter']) => trialsPassed({ ...initialState('forest'), chapter });
    expect([at('river'), at('grove'), at('meadow'), at('keeper'), at('end')]).toEqual([0, 1, 2, 3, 3]);
  });

  it('knows which words of the verse are out of place', () => {
    const answers = [...RIVER_VERSE.answers];
    expect(wrongGaps(answers, answers)).toEqual([]);
    expect(wrongGaps(['gives', 'stone', null, 'home', 'bend'], answers)).toEqual([2, 3, 4]);
  });

  it('has a gap in the verse for every answer, and a riddle for every page', () => {
    expect(RIVER_VERSE.lines.join(' ').split('___').length - 1).toBe(RIVER_VERSE.answers.length);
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
});
