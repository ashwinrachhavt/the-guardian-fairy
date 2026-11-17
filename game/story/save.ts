/** Versioned local save. Anything unreadable or from another version starts a fresh story instead of crashing. */
import { initialState, SAVE_VERSION, type StoryState } from './state';

const KEY = 'sage.story';
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function loadStory(store: Store): StoryState {
  try {
    const raw = store.getItem(KEY);
    if (!raw) return initialState();
    const parsed = JSON.parse(raw) as Partial<StoryState>;
    if (parsed.saveVersion !== SAVE_VERSION || !Array.isArray(parsed.memories)) return initialState();
    if (!Array.isArray(parsed.pagesFound) || !Array.isArray(parsed.booksShelved)) return initialState();
    const state = { ...initialState(), ...parsed } as StoryState;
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
