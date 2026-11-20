/** Which of the forest's gifts the story has reached (DECISIONS E20). Pure: the reducer and the save both ask it. */
import { NOTE_PAGE_COUNT, POWERS, type Power, type Powers, type StoryState } from './state';

type PowerFacts = Pick<StoryState, 'memories' | 'pagesFound' | 'outfit'>;

/** the trial that gives each power is behind her: her memory is the river's, every page is found, she is changed */
export function powerDue(state: PowerFacts, power: Power): boolean {
  switch (power) {
    case 'listen':
      return state.memories.some((m) => m.site === 'river');
    case 'orb':
      return state.pagesFound.length === NOTE_PAGE_COUNT;
    case 'levitate':
      return state.outfit === 'fairy';
  }
}

/** every power the story has reached, whether or not it has been given yet (save migration) */
export const powersDue = (state: PowerFacts): Powers => Object.fromEntries(POWERS.map((p) => [p, powerDue(state, p)])) as Powers;
