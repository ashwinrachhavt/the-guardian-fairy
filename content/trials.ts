/**
 * The forest's three trials (author's direction, 2026-11-17): before the forest names Sage the one, she carries the
 * river's lost words back to it, answers the glass trees' riddles and gives the animals back their voices. Every line here is a
 * DRAFT by Claude for the author to approve or rewrite. The riddles are old folk riddles, reworded.
 */
/** `where`: what the tree says when she asks again or waits: the place in the valley where such a thing lies (the hunt, 2026-11-23). It names the place, never the thing */
export type Riddle = { ask: string; answer: string; others: readonly [string, string, string]; where: string };
// `answer` and `others` were the old card's choices; in the world she answers with a thing (game/groveObjects.ts)

export const TRIALS = {
  status: 'approved' as const,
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
  status: 'approved' as const,
  ask: 'The river has lost the words of its own song. Set them back where they belong.',
  /** revised 2026-11-23 at the author's word ("just revise it"): Granny's phrase opens it, and the stones are hers to have skipped */
  lines: ['___ with your whole heart, as water does.', 'I keep each ___ you ever skipped across me,', 'and every ___ the mountain gave.', 'I ___ them all the long way down,', 'and all my bends lead ___.'] as const,
  answers: ['Listen', 'stone', 'memory', 'sing', 'home'] as const,
};

/** one riddle per glass tree, said as she comes near; the right thing brought to it thaws the tree and gives up its page */
export const GROVE_RIDDLES: readonly Riddle[] = [
  { ask: 'I have a bed but never sleep, a mouth but never speak. I run all day and have no feet.', answer: 'A river', others: ['The wind', 'A road', 'A clock'], where: 'Go back toward the trailhead, to the first pool where the creek lay still. Look at the water’s edge.' },
  { ask: 'I drink without a mouth and climb without hands. I count my years in rings.', answer: 'A tree', others: ['A candle', 'A well', 'A bell'], where: 'Where the old path comes in under the trees, only a stump is left of one of them. Look beside it, at the trailhead.' },
  { ask: 'I answer though you never asked me twice. I have no voice but the one you lend me.', answer: 'An echo', others: ['A mirror', 'A shadow', 'A letter'], where: 'One rock sits alone at the river bend, looking over the water you woke. Look beside it.' },
  { ask: 'The more of me you take, the more of me you leave behind.', answer: 'Footsteps', others: ['Breaths', 'Leaves', 'Hours'], where: 'Look where no one has walked. Cross the creek between the river bend and this grove, and find the fallen tree on the far bank.' },
  { ask: 'Hold me alone and I fade. Give me away and I am kept.', answer: 'A memory', others: ['A secret', 'A coin', 'A flame'], where: 'Look up the slope beside this grove, where the laurel still holds its colour.' },
];

export const RIDDLE_TEXT = {
  status: 'approved' as const,
  heading: 'The glass tree asks',
  /** said when a tree refuses what she holds out to it */
  wrong: 'The glass stays cold. Try again.',
};
