/** The bookstore's evening as one next step at a time, so the player always has exactly one thing to do. */
import { CLOSING_TASKS, RETURN_COUNT, type ClosingTask, type StoryState } from './state';

export type ClosingStep =
  | { kind: 'take'; book: number }
  | { kind: 'shelve'; book: number }
  | { kind: 'close'; task: ClosingTask }
  | { kind: 'donationBox' };

export function nextClosingStep(state: StoryState): ClosingStep | null {
  if (state.chapter !== 'bookstore') return null;
  if (state.bookInHand !== null) return { kind: 'shelve', book: state.bookInHand };
  for (let book = 0; book < RETURN_COUNT; book++) if (!state.booksShelved.includes(book)) return { kind: 'take', book };
  const task = CLOSING_TASKS.find((t) => !state.closing.includes(t));
  return task ? { kind: 'close', task } : { kind: 'donationBox' };
}
