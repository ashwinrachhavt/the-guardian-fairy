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
