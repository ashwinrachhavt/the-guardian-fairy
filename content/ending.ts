/**
 * The ending's words. AUTHOR-OWNED TEXT. Granny's blessing, the hidden memory and the dedication below were DRAFTED
 * BY CLAUDE on 2026-11-23, when the author said "yes draft em" the night before the gift. They are the author's to
 * rewrite or approve, the dedication above all. `RELEASE=1 pnpm test` fails until each is marked approved.
 */
export type AuthorText = { status: 'draft' | 'approved'; text: string };

export const GRANNY_BLESSING: AuthorText = {
  status: 'draft',
  text: 'There you are, my girl.\nI was never lost. I was only listening.\nThe forest is yours to mind now, and you are its to love.\nGo on. Listen with your whole heart.',
};
export const HIDDEN_MEMORY: AuthorText = {
  status: 'draft',
  text: 'A small girl stood in the cold creek with her shoes in her hand, and asked me where the water goes.\n\nI told her it remembers the way.\n\nI never told her the rest: so will you.',
};
export const DEDICATION: AuthorText = { status: 'draft', text: 'For Sage,\nwho grew up beside Deep Creek\nand still listens with her whole heart.\n\nHappy birthday.' };

/** the motif line that closes the game (DECISIONS S12) */
export const LAST_LINE = 'Listen with your whole heart.';

export const CREDITS: readonly { role: string; names: string }[] = [
  { role: 'Character base', names: 'Microsoft Rocketbox (MIT)' },
  { role: 'Animation', names: 'Quaternius Universal Animation Library (CC0), retargeted by the Island project (MIT)' },
  { role: 'Trees', names: 'EZ-Tree by Daniel Greenheck (MIT)' },
  { role: 'Ground, rocks, ferns, moss, logs', names: 'Poly Haven (CC0)' },
  { role: 'Engine patterns', names: 'Island by Prasenjit / StarKnightt (MIT)' },
  { role: 'Built with', names: 'three.js, Next.js, React' },
  { role: 'Typefaces', names: 'Cormorant Garamond, EB Garamond, Caveat, Homemade Apple (SIL OFL)' },
];
