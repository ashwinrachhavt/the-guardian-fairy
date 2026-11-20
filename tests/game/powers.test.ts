import { describe, expect, it } from 'vitest';
import { reduce } from '@/game/story/reducer';
import { loadStory, saveStory } from '@/game/story/save';
import { initialState, NOTE_PAGE_COUNT, type Memory, type Power, type StoryState } from '@/game/story/state';

const river: Memory = { site: 'river', sense: 'sound', text: 'the creek behind the house', reply: 'We remember.', at: '2026-11-19T00:00:00Z' };
const earn = (state: StoryState, power: Power) => reduce(state, { type: 'POWER_EARNED', power });
const fresh = initialState('forest');
const afterRiver: StoryState = { ...fresh, chapter: 'grove', riverBeat: 'transformed', verseMended: true, memories: [river] };
const afterGrove: StoryState = { ...afterRiver, chapter: 'meadow', pagesFound: [0, 1, 2, 3, 4] };
const afterMeadow: StoryState = { ...afterGrove, chapter: 'keeper', outfit: 'fairy' };

describe('powers', () => {
  it('starts with none', () => {
    expect(initialState().powers).toEqual({ listen: false, orb: false, levitate: false });
    expect(fresh.powers).toEqual({ listen: false, orb: false, levitate: false });
  });

  it('gives Listen once her memory is the river\'s, and not before', () => {
    expect(earn(fresh, 'listen')).toBe(fresh);
    expect(earn({ ...fresh, riverBeat: 'offering' }, 'listen').powers.listen).toBe(false);
    expect(earn({ ...fresh, riverBeat: 'healing', memories: [river] }, 'listen').powers.listen).toBe(true);
    expect(earn(afterRiver, 'listen').powers).toEqual({ listen: true, orb: false, levitate: false });
  });

  it('gives the ember orb when the grove\'s five pages are found, and not with four', () => {
    expect(earn(afterRiver, 'orb')).toBe(afterRiver);
    const four = { ...afterRiver, pagesFound: [0, 1, 2, 3] };
    expect(earn(four, 'orb')).toBe(four);
    expect(afterGrove.pagesFound).toHaveLength(NOTE_PAGE_COUNT);
    expect(earn(afterGrove, 'orb').powers.orb).toBe(true);
  });

  it('gives levitation only once the forest has changed her', () => {
    expect(earn(afterGrove, 'levitate')).toBe(afterGrove);
    expect(earn(afterMeadow, 'levitate').powers.levitate).toBe(true);
  });

  it('earning a power twice changes nothing', () => {
    const once = earn(afterMeadow, 'orb');
    expect(earn(once, 'orb')).toBe(once);
  });

  it('ignores a power this build does not know', () => {
    expect(reduce(afterMeadow, { type: 'POWER_EARNED', power: 'flight' as Power })).toBe(afterMeadow);
  });

  it('keeps the powers through a save and a reload', () => {
    const data = new Map<string, string>();
    const s = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
    const earned = (['listen', 'orb'] as const).reduce(earn, afterGrove);
    saveStory(s, earned);
    expect(loadStory(s).powers).toEqual({ listen: true, orb: true, levitate: false });
    // anything odd in the saved powers is read as not held
    s.setItem('sage.story', JSON.stringify({ ...earned, powers: { listen: 'yes', orb: true, wings: true } }));
    expect(loadStory(s).powers).toEqual({ listen: false, orb: true, levitate: false });
  });
});

describe('save version 6', () => {
  const store = () => {
    const data = new Map<string, string>();
    return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
  };
  const v5 = (s: ReturnType<typeof store>, state: StoryState) => {
    const { powers: _dropped, ...old } = state;
    s.setItem('sage.story', JSON.stringify({ ...old, saveVersion: 5 }));
  };

  it('grants a version 5 save every power its story has already reached', () => {
    const s = store();
    v5(s, fresh);
    expect(loadStory(s)).toEqual(fresh);
    v5(s, afterRiver);
    expect(loadStory(s)).toMatchObject({ saveVersion: 6, chapter: 'grove', powers: { listen: true, orb: false, levitate: false } });
    v5(s, afterGrove);
    expect(loadStory(s).powers).toEqual({ listen: true, orb: true, levitate: false });
    v5(s, afterMeadow);
    expect(loadStory(s).powers).toEqual({ listen: true, orb: true, levitate: true });
  });

  it('migrates older saves through version 5 to the powers they imply', () => {
    const s = store();
    const { powers: _p, joys: _j, ...v4 } = afterGrove;
    s.setItem('sage.story', JSON.stringify({ ...v4, saveVersion: 4 }));
    expect(loadStory(s)).toMatchObject({ saveVersion: 6, joys: [], powers: { listen: true, orb: true, levitate: false } });
  });
});
