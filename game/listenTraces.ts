/**
 * Where Listen shows something in each chapter (SCOPE_PLAN §3), from the story alone. Until the missions that need
 * Listen are built, these give it something to find: by each animal still without its own voice, and on each sign of the keeper's passing not yet followed. Missions replace
 * or add to them through EngineApi.listen.
 */
import { CLUES, MEADOW_ANIMALS } from '@/engine/world/valley/layout';
import type { TraceKind } from './EngineApi';
import { ANIMALS, isRestored } from './puzzle/voices';
import { CLUE_COUNT, type StoryState } from './story/state';

export type TracePlan = { id: string; x: number; z: number; kind: TraceKind };

const indices = (n: number) => Array.from({ length: n }, (_, i) => i);
export function tracesFor(state: StoryState): TracePlan[] {
  switch (state.chapter) {
    case 'meadow': {
      const voices = state.voices;
      return voices ? ANIMALS.filter((a) => !isRestored(voices, a)).map((a) => ({ id: `wisp-${a}`, ...MEADOW_ANIMALS[a], kind: 'wisp' })) : [];
    }
    case 'keeper':
      return state.keeperBeat === 'tracking' ? indices(CLUE_COUNT).slice(state.clues).map((i) => ({ id: `track-${i}`, x: CLUES[i]!.x, z: CLUES[i]!.z, kind: 'track' })) : [];
    // the grove's traces lie under its things on the floor, which only the grove mission knows (game/groveObjects.ts)
    case 'grove':
    case 'bookstore':
    case 'river':
    case 'dawn':
    case 'end':
      return [];
  }
}
