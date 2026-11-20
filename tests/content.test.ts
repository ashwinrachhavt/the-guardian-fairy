import { describe, expect, it } from 'vitest';
import { DEN_ECHO_FALLBACK, DEN_OPENER, SAGE_RIVER_MEMORY } from '@/content/forest';
import { FILM_LINES, filmsAt, filmsFrom } from '@/content/films';
import { OBJECTIVES } from '@/content/objectives';
import { RIDDLE_TEXT, RIVER_VERSE, TRIALS } from '@/content/trials';
import { NOTE_PAGES } from '@/content/note';
import { DEDICATION, GRANNY_BLESSING, HIDDEN_MEMORY } from '@/content/ending';
import { LIGHTS_OUT_THOUGHT, SHELVING_THOUGHTS } from '@/content/bookstore';
import { KEEPSAKE_BACK, KEEPSAKE_LINE, KEEPSAKE_OFFER, KEEPSAKE_OPEN, KEEPSAKE_SAVE, KEEPSAKE_TITLE } from '@/content/keepsake';
import { PLACE_TEXT, VALLEY_TEXT, CHAPTER_TEXT } from '@/content/places';
import { NOTE_PAGE_COUNT, RETURN_COUNT } from '@/game/story/state';
import { WANDER_TEXT } from '@/content/wander';

describe('films', () => {
  it('plays the shots that exist, in order, and drops a film with none', () => {
    const films = filmsFrom({ N8: '/n8.mp4', N4: '/n4.mp4', R1: '/r1.mp4' });
    expect(films.map((f) => f.id)).toEqual(['night', 'drive']);
    expect(films[0]!.clips.map((c) => c.src)).toEqual(['/n4.mp4', '/n8.mp4']);
    expect(filmsFrom({})).toEqual([]);
  });

  it('ends the night film on her falling asleep, and keeps the dream for the dream', () => {
    const films = filmsFrom({ B09: '/b09.mp4', D00: '/d00.mp4', D01: '/d01.mp4', D08: '/d08.mp4' });
    expect(films.map((f) => [f.id, f.clips.map((c) => c.shot)])).toEqual([['night', ['B09', 'D00']], ['dream', ['D01', 'D08']]]);
    expect(films[0]!.clips[1]).toMatchObject({ join: 'soft', trimStart: 1.3 });
  });

  it('keeps the film of the forest coming to her out of the opening run, for the meadow', () => {
    const films = filmsFrom({ B01: '/b01.mp4', R1: '/r1.mp4', F1: '/f1.mp4', F4: '/f4.mp4' });
    expect(filmsAt('opening', films).map((f) => f.id)).toEqual(['night', 'drive']);
    expect(filmsAt('naming', films).map((f) => f.clips.map((c) => c.shot))).toEqual([['F1', 'F4']]);
    expect(filmsAt('naming', filmsFrom({ B01: '/b01.mp4' }))).toEqual([]);
  });

  it('cuts inside the candle scene, dissolves where time passes, and puts bridge shots after their number', () => {
    const night = filmsFrom(Object.fromEntries(['B03', 'B03A', 'B04', 'B04A', 'B05', 'B08'].map((s) => [s, `/${s}.mp4`])))[0]!;
    expect(night.clips.map((c) => c.shot)).toEqual(['B03', 'B03A', 'B04', 'B04A', 'B05', 'B08']);
    expect(night.clips.map((c) => c.join)).toEqual(['dissolve', 'dissolve', 'soft', 'cut', 'cut', 'dissolve']);
    // every shot is five seconds: a trim must leave something to watch
    for (const clip of night.clips) expect(clip.trimStart + clip.trimEnd).toBeLessThan(3.5);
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
    const drafts = [...NOTE_PAGES.map((p, i) => [`note page ${i + 1}`, p.status] as const), ['Sage river memory', SAGE_RIVER_MEMORY.status] as const, ['Granny blessing', GRANNY_BLESSING.status] as const, ['hidden memory', HIDDEN_MEMORY.status] as const, ['dedication', DEDICATION.status] as const, ...SHELVING_THOUGHTS.map((t, i) => [`shelving thought ${i + 1}`, t.status] as const), ['lights-out thought', LIGHTS_OUT_THOUGHT.status] as const, ['den echo fallback', DEN_ECHO_FALLBACK.status] as const, ['den help me begin', DEN_OPENER.status] as const, ['valley objectives', OBJECTIVES.status] as const, ['film lines', FILM_LINES.status] as const, ['the trials', TRIALS.status] as const, ['the river verse', RIVER_VERSE.status] as const, ['the riddle card', RIDDLE_TEXT.status] as const, ['valley and creek names', VALLEY_TEXT.status] as const, ['chapter names on the map', CHAPTER_TEXT.status] as const, ['keepsake title', KEEPSAKE_TITLE.status] as const, ['keepsake line', KEEPSAKE_LINE.status] as const, ['keepsake open button', KEEPSAKE_OPEN.status] as const, ['keepsake offer button', KEEPSAKE_OFFER.status] as const, ['keepsake save button', KEEPSAKE_SAVE.status] as const, ['keepsake back button', KEEPSAKE_BACK.status] as const, ['free roam labels', WANDER_TEXT.status] as const, ...Object.entries(PLACE_TEXT).map(([id, t]) => [`place name: ${id}`, t.status] as const)].filter(([, status]) => status !== 'approved');
    expect(drafts.map(([name]) => name)).toEqual([]);
  });
});
