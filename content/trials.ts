/**
 * The forest's three trials (author's direction, 2026-11-17): before the forest names Sage the one, she carries the
 * river's lost words back to it, answers the glass trees' riddles and gives the animals back their voices. Every line here is a
 * DRAFT by Claude for the author to approve or rewrite. The riddles are old folk riddles, reworded.
 */
export type Riddle = { ask: string; answer: string; others: readonly [string, string, string] };
// `answer` and `others` were the old card's choices; in the world she answers with a thing (game/groveObjects.ts)

export const TRIALS = {
  status: 'draft' as const,
  /** shown as each trial begins and as it is passed */
  names: ['The First Trial · Listening', 'The Second Trial · Knowing', 'The Third Trial · Naming'] as const,
  passed: ['The river remembers. One bloom opens.', 'The grove remembers. Two blooms open.', 'The meadow remembers. Three blooms open.'] as const,
  /** what the forest says when the third trial is passed, before she is changed */
  chosen: 'You listened. You knew us. You gave the lost their names. Guardian... we have waited so long for you.',
};

/**
 * The river's song with five words washed out of it; `___` marks each gap, in order. Each lost word lies on a stone
 * on the bank (DECISIONS E17): she carries it to its stepping stone and it takes its place in the verse.
 */
export const RIVER_VERSE = {
  status: 'draft' as const,
  ask: 'The river has lost the words of its own song. Set them back where they belong.',
  lines: ['I carry what the mountain ___,', 'and keep no ___ for my own.', 'I ___ the way I always knew,', 'and every ___ I pass leads ___.'] as const,
  answers: ['gives', 'stone', 'sing', 'bend', 'home'] as const,
};

/** one riddle per glass tree, said as she comes near; the right thing brought to it thaws the tree and gives up its page */
export const GROVE_RIDDLES: readonly Riddle[] = [
  { ask: 'I have a bed but never sleep, a mouth but never speak. I run all day and have no feet.', answer: 'A river', others: ['The wind', 'A road', 'A clock'] },
  { ask: 'I drink without a mouth and climb without hands. I count my years in rings.', answer: 'A tree', others: ['A candle', 'A well', 'A bell'] },
  { ask: 'I answer though you never asked me twice. I have no voice but the one you lend me.', answer: 'An echo', others: ['A mirror', 'A shadow', 'A letter'] },
  { ask: 'The more of me you take, the more of me you leave behind.', answer: 'Footsteps', others: ['Breaths', 'Leaves', 'Hours'] },
  { ask: 'Hold me alone and I fade. Give me away and I am kept.', answer: 'A memory', others: ['A secret', 'A coin', 'A flame'] },
];

export const RIDDLE_TEXT = {
  status: 'draft' as const,
  heading: 'The glass tree asks',
  /** said when a tree refuses what she holds out to it */
  wrong: 'The glass stays cold. Try again.',
};
