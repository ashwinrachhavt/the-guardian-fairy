/** Pure story transitions. An event that does not fit the current beat is ignored, so nothing can fire twice. */
import { allRestored, initialVoices, interact } from '../puzzle/voices';
import { powerDue } from './powers';
import { ARRIVAL_JOYS, CLOSING_TASKS, FIND_COUNT, POWERS, CLUE_COUNT, NOTE_PAGE_COUNT, RETURN_COUNT, WORD_STONE_COUNT, type RiverBeat, type StoryEvent, type StoryState } from './state';

/** which beat each event may leave, and where it leads */
type RiverEvent = Extract<StoryEvent, { type: 'ILLUSION_BROKEN' | 'JOURNAL_OPENED' | 'JOURNAL_CLOSED' | 'RIVER_MEMORY_OFFERED' | 'RIVER_HEALED' }>;
const RIVER_STEPS: Record<RiverEvent['type'], { from: RiverBeat; to: RiverBeat }> = {
  ILLUSION_BROKEN: { from: 'arriving', to: 'hollowRevealed' },
  JOURNAL_OPENED: { from: 'hollowRevealed', to: 'offering' },
  JOURNAL_CLOSED: { from: 'offering', to: 'hollowRevealed' },
  RIVER_MEMORY_OFFERED: { from: 'offering', to: 'healing' },
  // 'transformed' is the beat's old name, kept so saves still load: it means the river is healed
  RIVER_HEALED: { from: 'healing', to: 'transformed' },
};

export function reduce(state: StoryState, event: StoryEvent): StoryState {
  if (event.type === 'BOOK_TAKEN') {
    const valid = Number.isInteger(event.book) && event.book >= 0 && event.book < RETURN_COUNT;
    if (state.chapter !== 'bookstore' || !valid || state.bookInHand !== null || state.booksShelved.includes(event.book)) return state;
    return { ...state, bookInHand: event.book };
  }
  if (event.type === 'BOOK_SHELVED') {
    if (state.chapter !== 'bookstore' || state.bookInHand !== event.book) return state;
    return { ...state, bookInHand: null, booksShelved: [...state.booksShelved, event.book] };
  }
  if (event.type === 'CLOSING_DONE') {
    const returnsAway = state.booksShelved.length === RETURN_COUNT;
    if (state.chapter !== 'bookstore' || !returnsAway || state.closing.includes(event.task)) return state;
    return { ...state, closing: [...state.closing, event.task] };
  }
  if (event.type === 'GRANNY_BOOK_FOUND') {
    const closed = state.booksShelved.length === RETURN_COUNT && CLOSING_TASKS.every((t) => state.closing.includes(t));
    return state.chapter === 'bookstore' && closed ? { ...state, chapter: 'river' } : state;
  }
  // the small joys belong to the beautiful forest: each once, and none once the Hollow is seen
  if (event.type === 'JOY_FOUND') {
    const there = state.chapter === 'river' && state.riverBeat === 'arriving';
    return there && ARRIVAL_JOYS.includes(event.joy) && !state.joys.includes(event.joy) ? { ...state, joys: [...state.joys, event.joy] } : state;
  }
  if (event.type === 'PAGE_FOUND') {
    const valid = Number.isInteger(event.page) && event.page >= 0 && event.page < NOTE_PAGE_COUNT;
    if (state.chapter !== 'grove' || !valid || state.pagesFound.includes(event.page)) return state;
    return { ...state, pagesFound: [...state.pagesFound, event.page] };
  }
  if (event.type === 'GROVE_HEALED') {
    return state.chapter === 'grove' && state.pagesFound.length === NOTE_PAGE_COUNT ? { ...state, chapter: 'meadow', voices: initialVoices() } : state;
  }
  if (event.type === 'ANIMAL_MET') {
    if (state.chapter !== 'meadow' || !state.voices) return state;
    const { puzzle } = interact(state.voices, event.animal);
    return puzzle === state.voices ? state : { ...state, voices: puzzle };
  }
  if (event.type === 'MEADOW_HEALED') {
    return state.chapter === 'meadow' && state.voices && allRestored(state.voices) ? { ...state, chapter: 'keeper' } : state;
  }
  // a power is given once, and only when the trial that gives it is behind her
  if (event.type === 'POWER_EARNED') {
    const { power } = event;
    if (!POWERS.includes(power) || state.powers[power] || !powerDue(state, power)) return state;
    return { ...state, powers: { ...state.powers, [power]: true } };
  }
  // the forest changes her once the three trials are behind her: after the meadow, never before
  if (event.type === 'TRANSFORMED') return (state.chapter === 'keeper' || state.chapter === 'dawn' || state.chapter === 'end') && state.outfit !== 'fairy' ? { ...state, outfit: 'fairy' } : state;
  if (event.type === 'WORD_STONE_LIFTED' || event.type === 'WORD_STONE_PLACED' || event.type === 'VERSE_MENDED') return stones(state, event);
  if (state.chapter === 'keeper') return keeper(state, event);
  if (event.type === 'GRANNY_BLESSED') return state.chapter === 'dawn' && !state.blessed ? { ...state, blessed: true } : state;
  if (event.type === 'STORY_ENDED') return state.chapter === 'dawn' && state.blessed ? { ...state, chapter: 'end', wander: { ...state.wander, unlocked: true } } : state;
  if (event.type === 'WANDER_BEGAN' || event.type === 'MUSHROOM_FOUND' || event.type === 'STONE_FOUND') return wander(state, event);
  if (state.chapter !== 'river' || !(event.type in RIVER_STEPS)) return state;
  const step = RIVER_STEPS[event.type as RiverEvent['type']];
  if (state.riverBeat !== step.from) return state;
  // the river is offered a memory only once its own words are back
  if (event.type === 'JOURNAL_OPENED' && !state.verseMended) return state;
  switch (event.type) {
    case 'RIVER_MEMORY_OFFERED':
      return { ...state, riverBeat: step.to, memories: [...state.memories, event.memory] };
    case 'RIVER_HEALED':
      return { ...state, riverBeat: step.to, chapter: 'grove' };
    default:
      return { ...state, riverBeat: step.to };
  }
}

/**
 * The word the verse wants next: the first gap still open (stone i carries the verse's i-th lost word). For a save
 * from before the order rule, whose stones went down in any order, this is still always a stone on the bank.
 */
export function nextWordStone(stonesPlaced: readonly number[]): number | null {
  const next = Array.from({ length: WORD_STONE_COUNT }, (_, i) => i).find((i) => !stonesPlaced.includes(i));
  return next ?? null;
}

/**
 * The first trial, at the still river: one stone carried at a time (lifting another puts the first back on the bank),
 * set down only in the verse's order, then the verse is whole.
 */
function stones(state: StoryState, event: Extract<StoryEvent, { type: 'WORD_STONE_LIFTED' | 'WORD_STONE_PLACED' | 'VERSE_MENDED' }>): StoryState {
  if (state.chapter !== 'river' || state.riverBeat !== 'hollowRevealed' || state.verseMended) return state;
  switch (event.type) {
    case 'WORD_STONE_LIFTED': {
      const valid = Number.isInteger(event.stone) && event.stone >= 0 && event.stone < WORD_STONE_COUNT;
      return valid && state.stoneInHand !== event.stone && !state.stonesPlaced.includes(event.stone) ? { ...state, stoneInHand: event.stone } : state;
    }
    case 'WORD_STONE_PLACED':
      return state.stoneInHand === event.stone && event.stone === nextWordStone(state.stonesPlaced) ? { ...state, stoneInHand: null, stonesPlaced: [...state.stonesPlaced, event.stone] } : state;
    case 'VERSE_MENDED':
      return state.stonesPlaced.length === WORD_STONE_COUNT ? { ...state, verseMended: true } : state;
  }
}

/** Chapter 4: clues in order, then the den, then the second memory exactly once */
function keeper(state: StoryState, event: StoryEvent): StoryState {
  const beat = state.keeperBeat;
  switch (event.type) {
    case 'CLUE_FOUND': {
      if (beat !== 'tracking' || event.clue !== state.clues) return state;
      const clues = state.clues + 1;
      return { ...state, clues, keeperBeat: clues === CLUE_COUNT ? 'atDen' : 'tracking' };
    }
    case 'DEN_JOURNAL_OPENED':
      return beat === 'atDen' ? { ...state, keeperBeat: 'offering' } : state;
    case 'DEN_JOURNAL_CLOSED':
      return beat === 'offering' ? { ...state, keeperBeat: 'atDen' } : state;
    case 'DEN_MEMORY_OFFERED':
      return beat === 'offering' ? { ...state, keeperBeat: 'releasing', memories: [...state.memories, event.memory] } : state;
    case 'MEMORIES_RELEASED':
      return beat === 'releasing' ? { ...state, chapter: 'dawn' } : state;
    default:
      return state;
  }
}

/** Free roam (DECISIONS E23): open once the story is over; each hidden thing is found once, and only while wandering */
function wander(state: StoryState, event: Extract<StoryEvent, { type: 'WANDER_BEGAN' | 'MUSHROOM_FOUND' | 'STONE_FOUND' }>): StoryState {
  const { wander } = state;
  if (!wander.unlocked) return state;
  if (event.type === 'WANDER_BEGAN') return wander.wandering ? state : { ...state, wander: { ...wander, wandering: true } };
  if (!wander.wandering) return state;
  const [list, index] = event.type === 'MUSHROOM_FOUND' ? (['mushrooms', event.mushroom] as const) : (['stones', event.stone] as const);
  const valid = Number.isInteger(index) && index >= 0 && index < FIND_COUNT;
  if (!valid || wander[list].includes(index)) return state;
  return { ...state, wander: { ...wander, [list]: [...wander[list], index] } };
}
