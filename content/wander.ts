/**
 * The plain labels of free roam (DECISIONS E23): the menu choice, the prompts and the counts. Written by Claude
 * (2026-11-19) and still drafts. There are no lines here on purpose: anything said at the fairy ring or the cairn
 * is the author's to write.
 */
export const WANDER_TEXT = {
  status: 'approved' as const,
  /** on the credits and on the title menu once the story is finished */
  keepWandering: 'Keep wandering',
  mushrooms: 'Mushrooms',
  stones: 'Stones',
  pickMushroom: 'Pick the mushrooms',
  pickStone: 'Pick up the stone',
};

/** "Mushrooms 7 / 20" */
export const tallyLine = (label: string, found: number, total: number) => `${label} ${found} / ${total}`;
