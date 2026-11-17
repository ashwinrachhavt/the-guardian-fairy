/** Pure story transitions. An event that does not fit the current beat is ignored, so nothing can fire twice. */
import { allRestored, initialVoices, interact } from '../puzzle/voices';
import { NOTE_PAGE_COUNT, type RiverBeat, type StoryEvent, type StoryState } from './state';

/** which beat each event may leave, and where it leads */
type RiverEvent = Exclude<StoryEvent, { type: 'PAGE_FOUND' | 'GROVE_HEALED' | 'ANIMAL_MET' | 'MEADOW_HEALED' }>;
const RIVER_STEPS: Record<RiverEvent['type'], { from: RiverBeat; to: RiverBeat }> = {
  ILLUSION_BROKEN: { from: 'arriving', to: 'hollowRevealed' },
  JOURNAL_OPENED: { from: 'hollowRevealed', to: 'offering' },
  JOURNAL_CLOSED: { from: 'offering', to: 'hollowRevealed' },
  RIVER_MEMORY_OFFERED: { from: 'offering', to: 'healing' },
  RIVER_HEALED: { from: 'healing', to: 'transformed' },
  TRANSFORMED: { from: 'transformed', to: 'transformed' },
};

export function reduce(state: StoryState, event: StoryEvent): StoryState {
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
  if (state.chapter !== 'river') return state;
  const step = RIVER_STEPS[event.type];
  if (state.riverBeat !== step.from) return state;
  switch (event.type) {
    case 'RIVER_MEMORY_OFFERED':
      return { ...state, riverBeat: step.to, memories: [...state.memories, event.memory] };
    case 'TRANSFORMED':
      return state.outfit === 'fairy' ? state : { ...state, outfit: 'fairy', chapter: 'grove' };
    default:
      return { ...state, riverBeat: step.to };
  }
}
