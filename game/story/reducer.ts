/** Pure story transitions. An event that does not fit the current beat is ignored, so nothing can fire twice. */
import type { RiverBeat, StoryEvent, StoryState } from './state';

/** which beat each event may leave, and where it leads */
const RIVER_STEPS: Record<StoryEvent['type'], { from: RiverBeat; to: RiverBeat }> = {
  ILLUSION_BROKEN: { from: 'arriving', to: 'hollowRevealed' },
  JOURNAL_OPENED: { from: 'hollowRevealed', to: 'offering' },
  JOURNAL_CLOSED: { from: 'offering', to: 'hollowRevealed' },
  RIVER_MEMORY_OFFERED: { from: 'offering', to: 'healing' },
  RIVER_HEALED: { from: 'healing', to: 'transformed' },
  TRANSFORMED: { from: 'transformed', to: 'transformed' },
};

export function reduce(state: StoryState, event: StoryEvent): StoryState {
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
