/**
 * The one line at the top of the screen that says what to do next in the valley, so she is never left wondering.
 * Written by Claude (2026-11-17) after the author stood at the trailhead with no idea what to do. Drafts: the
 * author approves or rewrites each one.
 */
export const OBJECTIVES = {
  status: 'draft' as const,
  /** the arrival (DECISIONS E18): the chickadee hops ahead down the trail; the small joys are prompts only, never asked for */
  arriving: 'Follow the chickadee down to the creek',
  pickBloom: 'Pick a rhododendron bloom',
  lookUp: 'Look up into the trees',
  /** the first trial (DECISIONS E17): the river's words lie on stones along the bank */
  stones: (placed: number, total: number) => `Bring the river its lost words · ${placed} of ${total}`,
  liftStone: (word: string) => `Pick up “${word}”`,
  setStone: (word: string) => `Set “${word}” in the river`,
  /** a word set out of the verse's order: it stays in her hand */
  notYetStone: (word: string) => `The river is not ready for “${word}” yet. Listen to where its song breaks off.`,
  /** after two words out of order: the right stone on the bank glows */
  stoneGlows: 'A stone on the bank is glowing. That word comes next.',
  toTheWater: 'Kneel by the still water',
  pages: (found: number, total: number) => `Find the pages from Granny’s book · ${found} of ${total}`,
  /** the second trial (DECISIONS E17): the glass trees ask, and she answers with something from the grove's floor */
  listenTree: 'Listen to the glass tree',
  liftObject: (thing: string) => `Pick up the ${thing}`,
  offerObject: (thing: string) => `Offer the ${thing}`,
  listen: 'Listen to the animals in the meadow',
  carrying: 'Carry the voice to the one who lost it',
  tracking: 'Follow the signs up the valley',
  toTheKeeper: 'Go to the keeper',
  dawn: 'Walk down to the creek',
  /** when she walks up against the mist that hides the chapters ahead */
  mist: 'The way ahead is lost in mist. Something nearer is waiting to be remembered.',
};
