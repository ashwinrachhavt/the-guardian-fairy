/**
 * The bookstore's words. The objective lines are game UI. Sage's thoughts are AUTHOR-OWNED: placeholders until the
 * author writes them; `RELEASE=1 pnpm test` fails while any is still a draft.
 */
import type { ClosingTask } from '@/game/story/state';

export type Thought = { status: 'draft' | 'approved'; text: string };

/** one line as each returned book goes back, in RETURNS order (Emma, Persuasion, Pride and Prejudice) */
export const SHELVING_THOUGHTS: readonly Thought[] = [
  { status: 'draft', text: '[Sage’s thought as she shelves Emma. To be written by the author.]' },
  { status: 'draft', text: '[Sage’s thought as she shelves Persuasion. To be written by the author.]' },
  { status: 'draft', text: '[Sage’s thought as she shelves Pride and Prejudice. To be written by the author.]' },
];

/** as the last light goes out and the room turns blue */
export const LIGHTS_OUT_THOUGHT: Thought = { status: 'draft', text: '[Sage’s thought as the lights go out. To be written by the author.]' };

export const OBJECTIVE = {
  returns: (shelved: number, total: number) => `Closing time · Put back the returns (${shelved} of ${total})`,
  close: 'Closing time · Close up the shop',
  donationBox: 'Something in the donation box',
};

/** the E prompt for each closing task */
export const CLOSING_PROMPTS: Record<ClosingTask, string> = {
  sign: 'Turn the sign to Closed',
  readingLamp: 'Switch off the reading lamp',
  lights: 'Switch off the lights',
};
