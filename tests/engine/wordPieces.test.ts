import { describe, expect, it } from 'vitest';
import { wordPieces } from '@/engine/fx/wordPieces';

describe('her words as pieces of light', () => {
  it('keeps each word of a short memory on its own, in order', () => {
    expect(wordPieces('  the creek   behind her house ')).toEqual(['the', 'creek', 'behind', 'her', 'house']);
  });

  it('groups a long memory into at most 36 phrases without losing a word', () => {
    const text = Array.from({ length: 200 }, (_, i) => `w${i}`).join(' ');
    const pieces = wordPieces(text);
    expect(pieces.length).toBeLessThanOrEqual(36);
    expect(pieces.join(' ')).toBe(text);
  });

  it('has nothing to float for an empty page', () => {
    expect(wordPieces('   ')).toEqual([]);
  });
});
