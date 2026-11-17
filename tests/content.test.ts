import { describe, expect, it } from 'vitest';
import { DEN_ECHO_FALLBACK, SAGE_RIVER_MEMORY } from '@/content/forest';
import { NOTE_PAGES } from '@/content/note';
import { DEDICATION, GRANNY_BLESSING, HIDDEN_MEMORY } from '@/content/ending';
import { LIGHTS_OUT_THOUGHT, SHELVING_THOUGHTS } from '@/content/bookstore';
import { PLACE_TEXT, VALLEY_TEXT, CHAPTER_TEXT } from '@/content/places';
import { NOTE_PAGE_COUNT, RETURN_COUNT } from '@/game/story/state';

describe('content', () => {
  it('has one note page per page the story can find', () => {
    expect(NOTE_PAGES).toHaveLength(NOTE_PAGE_COUNT);
  });

  it('has one shelving thought per returned book', () => {
    expect(SHELVING_THOUGHTS).toHaveLength(RETURN_COUNT);
  });

  // the release gate (PRODUCT_SPEC §8.7): run `RELEASE=1 pnpm test` before shipping
  it.runIf(process.env.RELEASE === '1')('ships no draft text', () => {
    const drafts = [...NOTE_PAGES.map((p, i) => [`note page ${i + 1}`, p.status] as const), ['Sage river memory', SAGE_RIVER_MEMORY.status] as const, ['Granny blessing', GRANNY_BLESSING.status] as const, ['hidden memory', HIDDEN_MEMORY.status] as const, ['dedication', DEDICATION.status] as const, ...SHELVING_THOUGHTS.map((t, i) => [`shelving thought ${i + 1}`, t.status] as const), ['lights-out thought', LIGHTS_OUT_THOUGHT.status] as const, ['den echo fallback', DEN_ECHO_FALLBACK.status] as const, ['valley and creek names', VALLEY_TEXT.status] as const, ['chapter names on the map', CHAPTER_TEXT.status] as const, ...Object.entries(PLACE_TEXT).map(([id, t]) => [`place name: ${id}`, t.status] as const)].filter(([, status]) => status !== 'approved');
    expect(drafts.map(([name]) => name)).toEqual([]);
  });
});
