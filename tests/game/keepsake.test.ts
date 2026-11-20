import { describe, expect, it } from 'vitest';
import { humanDate, keepsakeEntries } from '@/game/keepsake';
import type { Memory } from '@/game/story/state';

const river: Memory = { site: 'river', sense: 'sound', text: 'The creek behind the house.', reply: 'The water remembers.', at: '2026-11-24T15:00:00.000Z' };
const den: Memory = { site: 'den', sense: null, text: 'She read to me.', reply: 'He listens.', at: '2026-11-24T16:00:00.000Z' };

describe('the keepsake page', () => {
  it('has no entries when nothing was written', () => {
    expect(keepsakeEntries([])).toEqual([]);
  });

  it('puts the river first and the den second, whatever order they were stored in', () => {
    const entries = keepsakeEntries([den, river]);
    expect(entries.map((e) => e.heading)).toEqual(['At the river', 'At the keeper’s den']);
  });

  it('carries her words, the reply and a human date', () => {
    const [entry] = keepsakeEntries([river]);
    expect(entry).toMatchObject({ words: 'The creek behind the house.', reply: 'The water remembers.' });
    expect(entry?.date).toBe('November 24, 2026');
  });

  it('leaves the date blank rather than showing nonsense', () => {
    expect(humanDate('not a date')).toBe('');
  });
});
