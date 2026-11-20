/** Versioned local save. Anything unreadable or from another version starts a fresh story instead of crashing. */
import { powersDue } from './powers';
import { ARRIVAL_JOYS, FIND_COUNT, initialState, POWERS, SAVE_VERSION, WORD_STONE_COUNT, type StoryState } from './state';

const KEY = 'sage.story';
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function loadStory(store: Store): StoryState {
  try {
    const raw = store.getItem(KEY);
    if (!raw) return initialState();
    const parsed = JSON.parse(raw) as Omit<Partial<StoryState>, 'saveVersion'> & { saveVersion?: number };
    // version 2 had no carrying or closing up; its fields are otherwise the same
    if (parsed.saveVersion === 2) Object.assign(parsed, { saveVersion: 3, bookInHand: null, closing: [] });
    // version 3 mended the verse on a card: a verse already mended (or a river already left behind) has every
    // stone in its place, and anything earlier has them all still to find
    if (parsed.saveVersion === 3) {
      const pastTheVerse = parsed.verseMended === true || parsed.riverBeat === 'transformed' || (parsed.chapter !== undefined && parsed.chapter !== 'bookstore' && parsed.chapter !== 'river');
      Object.assign(parsed, { saveVersion: 4, stoneInHand: null, stonesPlaced: pastTheVerse ? Array.from({ length: WORD_STONE_COUNT }, (_, i) => i) : [], verseMended: pastTheVerse });
    }
    // version 4 had no small joys on the way in: she simply did none of them
    if (parsed.saveVersion === 4) Object.assign(parsed, { saveVersion: 5, joys: [] });
    // version 5 had no powers: she holds every one whose trial is already behind her (read below from the story)
    if (parsed.saveVersion === 5) Object.assign(parsed, { saveVersion: 6, powers: undefined });
    // version 6 had no free roam: a finished story may wander, with nothing found yet
    if (parsed.saveVersion === 6) Object.assign(parsed, { saveVersion: SAVE_VERSION, wander: { unlocked: parsed.chapter === 'end', wandering: false, mushrooms: [], stones: [] } });
    if (parsed.saveVersion !== SAVE_VERSION || !Array.isArray(parsed.memories)) return initialState();
    if (!Array.isArray(parsed.pagesFound) || !Array.isArray(parsed.booksShelved) || !Array.isArray(parsed.stonesPlaced)) return initialState();
    const state = { ...initialState(), ...parsed } as StoryState;
    // only joys this build knows, each once
    const joys: readonly unknown[] = Array.isArray(parsed.joys) ? parsed.joys : [];
    state.joys = ARRIVAL_JOYS.filter((joy) => joys.includes(joy));
    // only powers this build knows, each a plain yes or no; a save from before them holds what its story has reached
    const saved: Partial<Record<string, unknown>> = typeof parsed.powers === 'object' && parsed.powers !== null ? parsed.powers : powersDue(state);
    state.powers = Object.fromEntries(POWERS.map((p) => [p, saved[p] === true])) as StoryState['powers'];
    // free roam: open only once the story is over, and only finds this build knows, each once
    const roam: Partial<Record<string, unknown>> = typeof parsed.wander === 'object' && parsed.wander !== null ? parsed.wander : {};
    const finds = (list: unknown) => (Array.isArray(list) ? list : []).filter((n, i, all): n is number => Number.isInteger(n) && n >= 0 && n < FIND_COUNT && all.indexOf(n) === i);
    const unlocked = state.chapter === 'end';
    const wandering = unlocked && roam.wandering === true;
    state.wander = { unlocked, wandering, mushrooms: wandering ? finds(roam.mushrooms) : [], stones: wandering ? finds(roam.stones) : [] };
    // a book in her hands goes back on the cart
    state.bookInHand = null;
    // and a word-stone in her hands lies back where she found it
    state.stoneInHand = null;
    // a beat that only exists mid-interaction resumes at the last stable beat
    if (state.riverBeat === 'offering' || state.riverBeat === 'healing') state.riverBeat = state.memories.some((m) => m.site === 'river') ? 'transformed' : 'hollowRevealed';
    // the den works the same way: mid-offering returns to the den, mid-release finishes it
    if (state.keeperBeat === 'offering') state.keeperBeat = 'atDen';
    if (state.chapter === 'keeper' && state.keeperBeat === 'releasing') state.chapter = 'dawn';
    return state;
  } catch {
    return initialState();
  }
}

export function saveStory(store: Store, state: StoryState) {
  try {
    store.setItem(KEY, JSON.stringify(state));
  } catch {
    // storage full or blocked: the story continues unsaved
  }
}

export const hasSave = (store: Store) => store.getItem(KEY) !== null;
export const clearStory = (store: Store) => store.removeItem(KEY);
