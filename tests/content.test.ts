import { describe, expect, it } from 'vitest';
import { DEN_ECHO_FALLBACK, DEN_OPENER, SAGE_RIVER_MEMORY } from '@/content/forest';
import { filmsFrom } from '@/content/films';
import { OBJECTIVES } from '@/content/objectives';
import { RIDDLE_TEXT, RIVER_VERSE, TRIALS } from '@/content/trials';
import { NOTE_PAGES } from '@/content/note';
import { DEDICATION, GRANNY_BLESSING, HIDDEN_MEMORY } from '@/content/ending';
import { LIGHTS_OUT_THOUGHT, SHELVING_THOUGHTS } from '@/content/bookstore';
import { KEEPSAKE_BACK, KEEPSAKE_LINE, KEEPSAKE_OFFER, KEEPSAKE_OPEN, KEEPSAKE_SAVE, KEEPSAKE_TITLE } from '@/content/keepsake';
import { PLACE_TEXT, VALLEY_TEXT, CHAPTER_TEXT } from '@/content/places';
import { NOTE_PAGE_COUNT, RETURN_COUNT } from '@/game/story/state';

describe('films', () => {
  it('plays the shots that exist, in order, and drops a film with none', () => {
    const films = filmsFrom({ N8: '/n8.mp4', N4: '/n4.mp4', R1: '/r1.mp4' });
    expect(films.map((f) => f.id)).toEqual(['night', 'drive']);
    expect(films[0]!.clips).toEqual(['/n4.mp4', '/n8.mp4']);
    expect(filmsFrom({})).toEqual([]);
  });
});

describe('content', () => {
  it('has one note page per page the story can find', () => {
    expect(NOTE_PAGES).toHaveLength(NOTE_PAGE_COUNT);
  });

  it('has one shelving thought per returned book', () => {
    expect(SHELVING_THOUGHTS).toHaveLength(RETURN_COUNT);
  });

  // the release gate (PRODUCT_SPEC §8.7): run `RELEASE=1 pnpm test` before shipping
  it.runIf(process.env.RELEASE === '1')('ships no draft text', () => {
    const drafts = [...NOTE_PAGES.map((p, i) => [`note page ${i + 1}`, p.status] as const), ['Sage river memory', SAGE_RIVER_MEMORY.status] as const, ['Granny blessing', GRANNY_BLESSING.status] as const, ['hidden memory', HIDDEN_MEMORY.status] as const, ['dedication', DEDICATION.status] as const, ...SHELVING_THOUGHTS.map((t, i) => [`shelving thought ${i + 1}`, t.status] as const), ['lights-out thought', LIGHTS_OUT_THOUGHT.status] as const, ['den echo fallback', DEN_ECHO_FALLBACK.status] as const, ['den help me begin', DEN_OPENER.status] as const, ['valley objectives', OBJECTIVES.status] as const, ['the trials', TRIALS.status] as const, ['the river verse', RIVER_VERSE.status] as const, ['the riddle card', RIDDLE_TEXT.status] as const, ['valley and creek names', VALLEY_TEXT.status] as const, ['chapter names on the map', CHAPTER_TEXT.status] as const, ['keepsake title', KEEPSAKE_TITLE.status] as const, ['keepsake line', KEEPSAKE_LINE.status] as const, ['keepsake open button', KEEPSAKE_OPEN.status] as const, ['keepsake offer button', KEEPSAKE_OFFER.status] as const, ['keepsake save button', KEEPSAKE_SAVE.status] as const, ['keepsake back button', KEEPSAKE_BACK.status] as const, ...Object.entries(PLACE_TEXT).map(([id, t]) => [`place name: ${id}`, t.status] as const)].filter(([, status]) => status !== 'approved');
    expect(drafts.map(([name]) => name)).toEqual([]);
  });
});
