/** The forest's three trials: how many Sage has passed, and the checks behind the two word trials. Pure. */
import type { StoryState } from './story/state';

const ORDER = ['bookstore', 'river', 'grove', 'meadow', 'keeper', 'dawn', 'end'] as const;

/** 0..3: the river, the grove and the meadow, each passed when its chapter is left behind */
export function trialsPassed(state: StoryState): number {
  return Math.max(0, Math.min(3, ORDER.indexOf(state.chapter) - 1));
}

/** which gaps of the verse hold the wrong word (empty when it is mended); an empty gap counts as wrong */
export function wrongGaps(placed: readonly (string | null)[], answers: readonly string[]): number[] {
  return answers.flatMap((answer, i) => (placed[i] === answer ? [] : [i]));
}

/** the answers to offer for a riddle, in an order that is the same every time for that riddle */
export function shuffledChoices(answer: string, others: readonly string[], seed: number): string[] {
  const all = [answer, ...others];
  const shift = ((seed % all.length) + all.length) % all.length;
  return [...all.slice(shift), ...all.slice(0, shift)];
}
