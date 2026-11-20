/**
 * Where Listen shows something in each chapter (SCOPE_PLAN §3), from the story alone. Until the missions that need
 * Listen are built, these give it something to find everywhere: by each glass tree still holding its page, by each
 * animal still without its own voice, and on each sign of the keeper's passing not yet followed. Missions replace
 * or add to them through EngineApi.listen.
 */
import { CLUES, MEADOW_ANIMALS, NOTE_PAGE_SPOTS, SITES } from '@/engine/world/valley/layout';
import type { TraceKind } from './EngineApi';
import { ANIMALS, isRestored } from './puzzle/voices';
import { CLUE_COUNT, NOTE_PAGE_COUNT, type StoryState } from './story/state';

export type TracePlan = { id: string; x: number; z: number; kind: TraceKind };

const indices = (n: number) => Array.from({ length: n }, (_, i) => i);
/** a few steps in from the page toward the middle of the grove, so the trace and the page are not one glow */
function besidePage(page: number) {
  const spot = NOTE_PAGE_SPOTS[page]!;
  const dx = SITES.glassGrove.x - spot.x;
  const dz = SITES.glassGrove.z - spot.z;
  const k = 3.2 / Math.max(Math.hypot(dx, dz), 1e-3);
  return { x: spot.x + dx * k, z: spot.z + dz * k };
}

export function tracesFor(state: StoryState): TracePlan[] {
  switch (state.chapter) {
    case 'grove':
      return indices(NOTE_PAGE_COUNT)
        .filter((p) => !state.pagesFound.includes(p))
        .map((p) => ({ id: `grove-${p}`, ...besidePage(p), kind: 'grove' }));
    case 'meadow': {
      const voices = state.voices;
      return voices ? ANIMALS.filter((a) => !isRestored(voices, a)).map((a) => ({ id: `wisp-${a}`, ...MEADOW_ANIMALS[a], kind: 'wisp' })) : [];
    }
    case 'keeper':
      return state.keeperBeat === 'tracking' ? indices(CLUE_COUNT).slice(state.clues).map((i) => ({ id: `track-${i}`, x: CLUES[i]!.x, z: CLUES[i]!.z, kind: 'track' })) : [];
    case 'bookstore':
    case 'river':
    case 'dawn':
    case 'end':
      return [];
  }
}
