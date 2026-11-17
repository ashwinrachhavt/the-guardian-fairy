/**
 * The bookstore's words. The objective lines are game UI. Sage's thoughts are AUTHOR-OWNED (approved 2026-11-17);
 * agents fix formatting only.
 */
import type { ClosingTask } from '@/game/story/state';

export type Thought = { status: 'draft' | 'approved'; text: string };

/** one line as each returned book goes back, in RETURNS order (Emma, Persuasion, Pride and Prejudice) */
export const SHELVING_THOUGHTS: readonly Thought[] = [
  { status: 'approved', text: 'Emma gets things wrong with such confidence. It’s honestly impressive.' },
  { status: 'approved', text: 'I love that this one believes you can find your way back.' },
  { status: 'approved', text: 'So much trouble could’ve been avoided if people just talked to each other.' },
];

/** as the last light goes out and the room turns blue */
export const LIGHTS_OUT_THOUGHT: Thought = { status: 'approved', text: 'You would have loved this place at closing time, Granny.' };

export const OBJECTIVE = {
  returns: (shelved: number, total: number) => `Closing time · Put back the returns (${shelved} of ${total})`,
  /** what is still left to close, e.g. "Closing time · Reading lamp · Ceiling lights" */
  close: (left: readonly ClosingTask[]) => ['Closing time', ...left.map((t) => CLOSING_NAMES[t])].join(' · '),
  donationBox: 'Something in the donation box',
};

/** how the objective line names each closing task that is still to do */
export const CLOSING_NAMES: Record<ClosingTask, string> = { sign: 'Door sign', readingLamp: 'Reading lamp', lights: 'Ceiling lights' };

/** the E prompt for each closing task */
export const CLOSING_PROMPTS: Record<ClosingTask, string> = {
  sign: 'Turn the sign to Closed',
  readingLamp: 'Switch off the reading lamp',
  lights: 'Switch off the lights',
};
