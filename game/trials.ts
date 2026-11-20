/** The forest's three trials: how many Sage has passed. Pure. */
import type { StoryState } from './story/state';

const ORDER = ['bookstore', 'river', 'grove', 'meadow', 'keeper', 'dawn', 'end'] as const;

/** 0..3: the river, the grove and the meadow, each passed when its chapter is left behind */
export function trialsPassed(state: StoryState): number {
  return Math.max(0, Math.min(3, ORDER.indexOf(state.chapter) - 1));
}
