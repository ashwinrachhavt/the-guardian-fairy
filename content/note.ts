/**
 * Granny's folk tale of the keeper who trusted the timber men, told across five note pages (DECISIONS S13).
 * AUTHOR-OWNED TEXT. The five pages below were DRAFTED BY CLAUDE on 2026-11-23, when the author said "yes draft em"
 * the night before the gift; they follow the canon (S5, S12) and are the author's to rewrite or approve. Until a page
 * is marked approved, `RELEASE=1 pnpm test` fails.
 */
export type NotePage = { status: 'draft' | 'approved'; text: string };

export const NOTE_PAGES: readonly NotePage[] = [
  {
    status: 'draft',
    text: 'Before there were roads in this cove, there was a keeper. He was bigger than a bear and quieter than snow, and his work was remembering. Every song the creek ever sang, every hollow where a deer had slept, he kept. Each spring he gave it all back, so the forest always knew itself.',
  },
  {
    status: 'draft',
    text: 'He was shy, but he was not unkind. When the timber men came up the valley, cold and lost, he did what a keeper does. He showed them the old paths: where the water ran sweet, where the great poplars stood, the easy way over the ridge.',
  },
  {
    status: 'draft',
    text: 'They thanked him. Then they came back with saws. They walked his own paths straight to the oldest trees and took them down, one after another, until the hills were stumps and the creek ran brown. He had trusted them with the way in.',
  },
  {
    status: 'draft',
    text: 'After that he could not bear to lose one thing more. He gathered up every memory the forest had left and shut each one in glass. He carried them to a cave behind the falling water, where no one would find them. He only meant to keep them safe.',
  },
  {
    status: 'draft',
    text: 'But a memory is like creek water, Sage. Hold it still and it dies. The forest began to forget itself, and he never understood why. Somebody will have to go and tell him: nothing is kept by keeping it. Only by giving it away.\n\nListen with your whole heart. You will know what to do.',
  },
];
