/**
 * Granny's folk tale of the keeper who trusted the timber men, told across five note pages (DECISIONS S13).
 * AUTHOR-OWNED TEXT. Every page below is a placeholder until the author writes it (due Nov 19); agents fix
 * formatting only. `RELEASE=1 pnpm test` fails while any page is still a draft.
 */
export type NotePage = { status: 'draft' | 'approved'; text: string };

export const NOTE_PAGES: readonly NotePage[] = [
  { status: 'draft', text: '[Page 1 of Granny’s folk tale. To be written by the author.]' },
  { status: 'draft', text: '[Page 2 of Granny’s folk tale. To be written by the author.]' },
  { status: 'draft', text: '[Page 3 of Granny’s folk tale. To be written by the author.]' },
  { status: 'draft', text: '[Page 4 of Granny’s folk tale. To be written by the author.]' },
  { status: 'draft', text: '[Page 5 of Granny’s folk tale. To be written by the author.]' },
];
