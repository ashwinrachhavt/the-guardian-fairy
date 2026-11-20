import { describe, expect, it } from 'vitest';
import { reduce } from '@/game/story/reducer';
import { loadStory, saveStory } from '@/game/story/save';
import { FIND_COUNT, initialState, type StoryEvent, type StoryState } from '@/game/story/state';

const atDawn = (): StoryState => ({ ...initialState('forest'), chapter: 'dawn', outfit: 'fairy', powers: { listen: true, orb: true, levitate: true } });
const play = (events: StoryEvent[], from: StoryState = atDawn()) => events.reduce(reduce, from);
const ended: StoryEvent[] = [{ type: 'GRANNY_BLESSED' }, { type: 'STORY_ENDED' }];
const wandering: StoryEvent[] = [...ended, { type: 'WANDER_BEGAN' }];

describe('story reducer, free roam (E23)', () => {
  it('opens free roam when the story ends, and not before', () => {
    expect(play([{ type: 'GRANNY_BLESSED' }]).wander.unlocked).toBe(false);
    expect(play(ended).wander).toEqual({ unlocked: true, wandering: false, mushrooms: [], stones: [] });
  });

  it('ignores wandering before the story is over', () => {
    expect(play([{ type: 'WANDER_BEGAN' }]).wander.wandering).toBe(false);
    expect(play([{ type: 'WANDER_BEGAN' }], initialState('forest')).wander.wandering).toBe(false);
  });

  it('begins wandering once; beginning again changes nothing', () => {
    const once = play(wandering);
    expect(once.wander.wandering).toBe(true);
    expect(reduce(once, { type: 'WANDER_BEGAN' })).toBe(once);
  });

  it('ignores a find before free roam has begun', () => {
    const before = play([...ended, { type: 'MUSHROOM_FOUND', mushroom: 3 }, { type: 'STONE_FOUND', stone: 2 }]);
    expect(before.wander).toMatchObject({ mushrooms: [], stones: [] });
    expect(play([{ type: 'MUSHROOM_FOUND', mushroom: 0 }], initialState('forest')).wander.mushrooms).toEqual([]);
  });

  it('counts each mushroom and stone once, in the order found', () => {
    const s = play([...wandering, { type: 'MUSHROOM_FOUND', mushroom: 7 }, { type: 'MUSHROOM_FOUND', mushroom: 2 }, { type: 'STONE_FOUND', stone: 19 }]);
    expect(s.wander).toMatchObject({ mushrooms: [7, 2], stones: [19] });
    expect(reduce(s, { type: 'MUSHROOM_FOUND', mushroom: 7 })).toBe(s);
    expect(reduce(s, { type: 'STONE_FOUND', stone: 19 })).toBe(s);
  });

  it('ignores finds this build does not have', () => {
    const s = play(wandering);
    for (const n of [-1, FIND_COUNT, 2.5, Number.NaN]) {
      expect(reduce(s, { type: 'MUSHROOM_FOUND', mushroom: n })).toBe(s);
      expect(reduce(s, { type: 'STONE_FOUND', stone: n })).toBe(s);
    }
  });

  it('can find all twenty of each', () => {
    const all = Array.from({ length: FIND_COUNT }, (_, i) => i);
    const s = play([...wandering, ...all.map((mushroom): StoryEvent => ({ type: 'MUSHROOM_FOUND', mushroom })), ...all.map((stone): StoryEvent => ({ type: 'STONE_FOUND', stone }))]);
    expect(s.wander.mushrooms).toHaveLength(FIND_COUNT);
    expect(s.wander.stones).toHaveLength(FIND_COUNT);
  });
});

describe('save, free roam', () => {
  const store = () => {
    const data = new Map<string, string>();
    return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
  };

  it('round-trips free roam with what she has found', () => {
    const s = store();
    const state = play([...wandering, { type: 'MUSHROOM_FOUND', mushroom: 4 }, { type: 'STONE_FOUND', stone: 11 }]);
    saveStory(s, state);
    expect(loadStory(s)).toEqual(state);
  });

  it('migrates a version 6 save: a finished story may wander, an unfinished one may not', () => {
    const s = store();
    const v6 = (state: StoryState) => {
      const old: Partial<Omit<StoryState, 'saveVersion'>> & { saveVersion: number } = { ...state, saveVersion: 6 };
      delete old.wander;
      s.setItem('sage.story', JSON.stringify(old));
    };
    v6(play(ended));
    expect(loadStory(s)).toMatchObject({ saveVersion: 7, chapter: 'end', wander: { unlocked: true, wandering: false, mushrooms: [], stones: [] } });
    v6(atDawn());
    expect(loadStory(s)).toMatchObject({ saveVersion: 7, chapter: 'dawn', wander: { unlocked: false, wandering: false, mushrooms: [], stones: [] } });
  });

  it('drops finds it does not know or holds twice, and any wandering before the end', () => {
    const s = store();
    s.setItem('sage.story', JSON.stringify({ ...play(wandering), wander: { unlocked: true, wandering: true, mushrooms: [1, 1, 40, 'x', 3], stones: 'all' } }));
    expect(loadStory(s).wander).toEqual({ unlocked: true, wandering: true, mushrooms: [1, 3], stones: [] });
    s.setItem('sage.story', JSON.stringify({ ...atDawn(), wander: { unlocked: true, wandering: true, mushrooms: [1], stones: [] } }));
    expect(loadStory(s).wander).toEqual({ unlocked: false, wandering: false, mushrooms: [], stones: [] });
  });
});
