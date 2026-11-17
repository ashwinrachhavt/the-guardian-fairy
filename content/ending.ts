/**
 * The ending's words. AUTHOR-OWNED TEXT (due Nov 20): Granny's blessing, the hidden memory and the dedication are
 * placeholders until the author writes them; agents fix formatting only. `RELEASE=1 pnpm test` fails on drafts.
 */
export type AuthorText = { status: 'draft' | 'approved'; text: string };

export const GRANNY_BLESSING: AuthorText = { status: 'draft', text: '[Granny’s words at dawn. To be written by the author.]' };
export const HIDDEN_MEMORY: AuthorText = { status: 'draft', text: '[The memory the river gives back: written by the author, for Sage.]' };
export const DEDICATION: AuthorText = { status: 'draft', text: '[The dedication. To be written by the author.]' };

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
