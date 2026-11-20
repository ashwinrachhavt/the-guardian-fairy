/**
 * Where Listen shows something in each chapter (SCOPE_PLAN §3), from the story alone: in the meadow, a short thread
 * from each wandering voice toward its owner. The grove's and the keeper's traces depend on things only their missions
 * know (where the answers lie, which dark stretches she has lit), so those missions place them through EngineApi.listen.
 */
import type { ThreadPiece, TraceKind } from './EngineApi';
import { voiceThreads } from './meadowVoices';
import { type StoryState } from './story/state';

export type TracePlan = { id: string; x: number; z: number; kind: TraceKind; thread?: ThreadPiece };

export function tracesFor(state: StoryState): TracePlan[] {
  switch (state.chapter) {
    case 'meadow':
      return state.voices ? voiceThreads(state.voices) : [];
    // the grove's traces lie under its things on the floor (game/groveObjects.ts); the keeper's tracks show only
    // where she has light to see them (game/keeperTrail.ts)
    case 'keeper':
    case 'grove':
    case 'bookstore':
    case 'river':
    case 'dawn':
    case 'end':
      return [];
  }
}
