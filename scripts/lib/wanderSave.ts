/** A save from after the credits with free roam begun (DECISIONS E23), for the harness scripts. */
import { initialState, type StoryState } from '../../game/story/state';

export const wanderingSave = (found: { mushrooms?: number[]; stones?: number[] } = {}): StoryState => ({
  ...initialState('forest'),
  chapter: 'end',
  riverBeat: 'transformed',
  stonesPlaced: [0, 1, 2, 3, 4],
  verseMended: true,
  outfit: 'fairy',
  pagesFound: [0, 1, 2, 3, 4],
  clues: 7,
  keeperBeat: 'releasing',
  blessed: true,
  memories: [
    { site: 'river', sense: 'sound', text: 'the creek behind the house', reply: 'We remember.', at: '2026-11-19T00:00:00Z' },
    { site: 'den', sense: null, text: 'my aunt, who saved me a seat', reply: 'He remembers.', at: '2026-11-19T00:01:00Z' },
  ],
  powers: { listen: true, orb: true, levitate: true },
  wander: { unlocked: true, wandering: true, mushrooms: found.mushrooms ?? [], stones: found.stones ?? [] },
});
