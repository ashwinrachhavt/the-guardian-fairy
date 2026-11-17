import { describe, expect, it } from 'vitest';
import { reduce } from '@/game/story/reducer';
import { loadStory, saveStory } from '@/game/story/save';
import { initialState, type Memory, type StoryEvent } from '@/game/story/state';

const memory: Memory = { site: 'river', sense: 'sound', text: 'the creek behind the house', reply: 'We remember.', at: '2026-11-17T00:00:00Z' };
const play = (events: StoryEvent[]) => events.reduce(reduce, initialState());
const toOffering: StoryEvent[] = [{ type: 'ILLUSION_BROKEN' }, { type: 'JOURNAL_OPENED' }];

describe('story reducer, Chapter 1', () => {
  it('walks arriving → revealed → offering → healing → transformed, ending in the fairy outfit and the grove chapter', () => {
    const s = play([...toOffering, { type: 'RIVER_MEMORY_OFFERED', memory }, { type: 'RIVER_HEALED' }, { type: 'TRANSFORMED' }]);
    expect(s).toMatchObject({ chapter: 'grove', riverBeat: 'transformed', outfit: 'fairy' });
    expect(s.memories).toEqual([memory]);
  });

  it('records the river memory exactly once', () => {
    const offer: StoryEvent = { type: 'RIVER_MEMORY_OFFERED', memory };
    expect(play([...toOffering, offer, offer, offer]).memories).toHaveLength(1);
  });

  it('ignores events out of order', () => {
    expect(play([{ type: 'RIVER_HEALED' }, { type: 'TRANSFORMED' }, { type: 'JOURNAL_OPENED' }])).toEqual(initialState());
  });

  it('lets her close the journal without offering and open it again', () => {
    expect(play([...toOffering, { type: 'JOURNAL_CLOSED' }]).riverBeat).toBe('hollowRevealed');
    expect(play([...toOffering, { type: 'JOURNAL_CLOSED' }, { type: 'JOURNAL_OPENED' }]).riverBeat).toBe('offering');
  });
});

describe('story reducer, Chapter 2', () => {
  const inGrove = play([...toOffering, { type: 'RIVER_MEMORY_OFFERED', memory }, { type: 'RIVER_HEALED' }, { type: 'TRANSFORMED' }]);
  const find = (pages: number[]) => pages.map((page): StoryEvent => ({ type: 'PAGE_FOUND', page })).reduce(reduce, inGrove);

  it('collects each page once, in any order', () => {
    expect(find([3, 0, 3, 3, 4]).pagesFound).toEqual([3, 0, 4]);
  });

  it('ignores pages before the grove chapter and pages that do not exist', () => {
    expect(reduce(initialState(), { type: 'PAGE_FOUND', page: 1 }).pagesFound).toEqual([]);
    expect(find([7, -1, 1.5]).pagesFound).toEqual([]);
  });

  it('heals the grove only when all five pages are found', () => {
    expect(reduce(find([0, 1, 2, 3]), { type: 'GROVE_HEALED' }).chapter).toBe('grove');
    expect(reduce(find([0, 1, 2, 3, 4]), { type: 'GROVE_HEALED' }).chapter).toBe('meadow');
  });

  it('moves on to the keeper only when every animal has its voice back', () => {
    const meadow = reduce(find([0, 1, 2, 3, 4]), { type: 'GROVE_HEALED' });
    const meet = (animals: string[]) => animals.map((animal) => ({ type: 'ANIMAL_MET', animal }) as StoryEvent).reduce(reduce, meadow);
    expect(reduce(meet(['deer', 'frog']), { type: 'MEADOW_HEALED' }).chapter).toBe('meadow');
    expect(reduce(meet(['deer', 'frog', 'raven', 'hummingbird', 'deer']), { type: 'MEADOW_HEALED' }).chapter).toBe('keeper');
  });
});

describe('save', () => {
  const store = () => {
    const data = new Map<string, string>();
    return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
  };

  it('round-trips a finished Chapter 1', () => {
    const s = store();
    const done = play([...toOffering, { type: 'RIVER_MEMORY_OFFERED', memory }, { type: 'RIVER_HEALED' }, { type: 'TRANSFORMED' }]);
    saveStory(s, done);
    expect(loadStory(s)).toEqual(done);
  });

  it('starts fresh from garbage or another save version', () => {
    const s = store();
    s.setItem('sage.story', '{not json');
    expect(loadStory(s)).toEqual(initialState());
    s.setItem('sage.story', JSON.stringify({ saveVersion: 99, memories: [] }));
    expect(loadStory(s)).toEqual(initialState());
  });

  it('resumes a reload mid-offering at the revealed river, and mid-healing after the memory is kept', () => {
    const s = store();
    saveStory(s, play(toOffering));
    expect(loadStory(s).riverBeat).toBe('hollowRevealed');
    saveStory(s, play([...toOffering, { type: 'RIVER_MEMORY_OFFERED', memory }]));
    expect(loadStory(s).riverBeat).toBe('transformed');
  });
});
