import { describe, expect, it } from 'vitest';
import { nextWordStone, reduce } from '@/game/story/reducer';
import { loadStory, saveStory } from '@/game/story/save';
import { CLOSING_TASKS, initialState, type Memory, type StoryEvent } from '@/game/story/state';
import { nextClosingStep } from '@/game/story/bookstore';

const memory: Memory = { site: 'river', sense: 'sound', text: 'the creek behind the house', reply: 'We remember.', at: '2026-11-17T00:00:00Z' };
const play = (events: StoryEvent[]) => events.reduce(reduce, initialState('forest'));
const carryStone = (stone: number): StoryEvent[] => [{ type: 'WORD_STONE_LIFTED', stone }, { type: 'WORD_STONE_PLACED', stone }];
const allStones: StoryEvent[] = [0, 1, 2, 3, 4].flatMap(carryStone);
const toOffering: StoryEvent[] = [{ type: 'ILLUSION_BROKEN' }, ...allStones, { type: 'VERSE_MENDED' }, { type: 'JOURNAL_OPENED' }];

describe('story reducer, the bookstore', () => {
  const run = (events: StoryEvent[]) => events.reduce(reduce, initialState());
  const carry = (book: number): StoryEvent[] => [{ type: 'BOOK_TAKEN', book }, { type: 'BOOK_SHELVED', book }];
  const allBooks = [...carry(0), ...carry(1), ...carry(2)];
  const allClosed: StoryEvent[] = CLOSING_TASKS.map((task) => ({ type: 'CLOSING_DONE', task }));

  it('starts a new story in the bookstore with empty hands', () => {
    expect(initialState()).toMatchObject({ chapter: 'bookstore', bookInHand: null, booksShelved: [], closing: [] });
  });

  it('carries one book at a time and shelves only the book in her hands', () => {
    expect(run([{ type: 'BOOK_TAKEN', book: 1 }]).bookInHand).toBe(1);
    expect(run([{ type: 'BOOK_TAKEN', book: 1 }, { type: 'BOOK_TAKEN', book: 2 }]).bookInHand).toBe(1);
    expect(run([{ type: 'BOOK_SHELVED', book: 0 }]).booksShelved).toEqual([]);
    expect(run([{ type: 'BOOK_TAKEN', book: 1 }, { type: 'BOOK_SHELVED', book: 0 }]).booksShelved).toEqual([]);
    expect(run([...carry(2), ...carry(0), ...carry(2), { type: 'BOOK_TAKEN', book: 5 }])).toMatchObject({ booksShelved: [2, 0], bookInHand: null });
  });

  it('closes the shop only once the returns are away, each task once', () => {
    expect(run([{ type: 'CLOSING_DONE', task: 'sign' }]).closing).toEqual([]);
    expect(run([...allBooks, { type: 'CLOSING_DONE', task: 'lights' }, { type: 'CLOSING_DONE', task: 'lights' }]).closing).toEqual(['lights']);
  });

  it('lets her find Granny\'s book only when the shop is closed, and then the forest begins', () => {
    expect(reduce(run(allBooks), { type: 'GRANNY_BOOK_FOUND' }).chapter).toBe('bookstore');
    expect(reduce(run([...allBooks, ...allClosed]), { type: 'GRANNY_BOOK_FOUND' })).toMatchObject({ chapter: 'river', riverBeat: 'arriving' });
  });

  it('always names one next step, in the order the evening goes', () => {
    const steps = [initialState(), run([{ type: 'BOOK_TAKEN', book: 0 }]), run(allBooks), run([...allBooks, ...allClosed])].map(nextClosingStep);
    expect(steps).toEqual([{ kind: 'take', book: 0 }, { kind: 'shelve', book: 0 }, { kind: 'close', task: CLOSING_TASKS[0] }, { kind: 'donationBox' }]);
    expect(nextClosingStep(reduce(run([...allBooks, ...allClosed]), { type: 'GRANNY_BOOK_FOUND' }))).toBeNull();
  });
});

describe('story reducer, Chapter 1', () => {
  it('walks arriving → revealed → offering → healing, ending in the grove chapter still in her own clothes', () => {
    const s = play([...toOffering, { type: 'RIVER_MEMORY_OFFERED', memory }, { type: 'RIVER_HEALED' }, { type: 'TRANSFORMED' }]);
    expect(s).toMatchObject({ chapter: 'grove', riverBeat: 'transformed', outfit: 'forest' });
    expect(s.memories).toEqual([memory]);
  });

  it('records the river memory exactly once', () => {
    const offer: StoryEvent = { type: 'RIVER_MEMORY_OFFERED', memory };
    expect(play([...toOffering, offer, offer, offer]).memories).toHaveLength(1);
  });

  it('ignores events out of order', () => {
    expect(play([{ type: 'RIVER_HEALED' }, { type: 'TRANSFORMED' }, { type: 'JOURNAL_OPENED' }])).toEqual(initialState('forest'));
  });

  it('lets her close the journal without offering and open it again', () => {
    expect(play([...toOffering, { type: 'JOURNAL_CLOSED' }]).riverBeat).toBe('hollowRevealed');
    expect(play([...toOffering, { type: 'JOURNAL_CLOSED' }, { type: 'JOURNAL_OPENED' }]).riverBeat).toBe('offering');
  });
});

describe('story reducer, the arrival', () => {
  it('lets her find each small joy once, in any order, while the forest is still beautiful', () => {
    expect(play([{ type: 'JOY_FOUND', joy: 'canopy' }, { type: 'JOY_FOUND', joy: 'bloom' }, { type: 'JOY_FOUND', joy: 'canopy' }]).joys).toEqual(['canopy', 'bloom']);
  });

  it('needs none of them: the illusion breaks with no joy found, and keeps the ones she did find', () => {
    expect(play([{ type: 'ILLUSION_BROKEN' }])).toMatchObject({ riverBeat: 'hollowRevealed', joys: [] });
    expect(play([{ type: 'JOY_FOUND', joy: 'bloom' }, { type: 'ILLUSION_BROKEN' }])).toMatchObject({ riverBeat: 'hollowRevealed', joys: ['bloom'] });
  });

  it('ignores a joy in the bookstore, after the Hollow is revealed, or one that does not exist', () => {
    expect(reduce(initialState(), { type: 'JOY_FOUND', joy: 'bloom' }).joys).toEqual([]);
    expect(play([{ type: 'ILLUSION_BROKEN' }, { type: 'JOY_FOUND', joy: 'bloom' }]).joys).toEqual([]);
    expect(reduce({ ...initialState('forest'), chapter: 'grove' }, { type: 'JOY_FOUND', joy: 'canopy' }).joys).toEqual([]);
    expect(play([{ type: 'JOY_FOUND', joy: 'swing' as never }]).joys).toEqual([]);
  });
});

describe('story reducer, Chapter 2', () => {
  const inGrove = play([...toOffering, { type: 'RIVER_MEMORY_OFFERED', memory }, { type: 'RIVER_HEALED' }, { type: 'TRANSFORMED' }]);
  const find = (pages: number[]) => pages.map((page): StoryEvent => ({ type: 'PAGE_FOUND', page })).reduce(reduce, inGrove);

  it('collects each page once, in any order', () => {
    expect(find([3, 0, 3, 3, 4]).pagesFound).toEqual([3, 0, 4]);
  });

  it('ignores pages before the grove chapter and pages that do not exist', () => {
    expect(reduce(initialState('forest'), { type: 'PAGE_FOUND', page: 1 }).pagesFound).toEqual([]);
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

describe('story reducer, Chapter 4 and Dawn', () => {
  const den: Memory = { ...memory, site: 'den', text: 'my aunt, who forgot my name and still saved me a seat' };
  const atKeeper = (): ReturnType<typeof initialState> => ({ ...initialState('forest'), chapter: 'keeper', outfit: 'fairy', memories: [memory] });
  const from = (events: StoryEvent[]) => events.reduce(reduce, atKeeper());
  const trail: StoryEvent[] = Array.from({ length: 7 }, (_, clue) => ({ type: 'CLUE_FOUND', clue }));

  it('takes the clues only in order', () => {
    expect(from([{ type: 'CLUE_FOUND', clue: 3 }, { type: 'CLUE_FOUND', clue: 1 }]).clues).toBe(0);
    expect(from([{ type: 'CLUE_FOUND', clue: 0 }, { type: 'CLUE_FOUND', clue: 0 }, { type: 'CLUE_FOUND', clue: 1 }]).clues).toBe(2);
  });

  it('reaches the den after the last clue, and not before', () => {
    expect(from(trail.slice(0, 6)).keeperBeat).toBe('tracking');
    expect(from([...trail.slice(0, 6), { type: 'DEN_JOURNAL_OPENED' }]).keeperBeat).toBe('tracking');
    expect(from(trail).keeperBeat).toBe('atDen');
  });

  it('keeps the den memory once, releases the memories, and ends only after Granny has spoken', () => {
    const offer: StoryEvent = { type: 'DEN_MEMORY_OFFERED', memory: den };
    const released = from([...trail, { type: 'DEN_JOURNAL_OPENED' }, offer, offer, { type: 'MEMORIES_RELEASED' }]);
    expect(released).toMatchObject({ chapter: 'dawn', blessed: false });
    expect(released.memories.map((m) => m.site)).toEqual(['river', 'den']);
    expect(reduce(released, { type: 'STORY_ENDED' }).chapter).toBe('dawn');
    expect([{ type: 'GRANNY_BLESSED' }, { type: 'STORY_ENDED' }].reduce((s, e) => reduce(s, e as StoryEvent), released).chapter).toBe('end');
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
    s.setItem('sage.story', JSON.stringify({ saveVersion: 1, memories: [], pagesFound: [] }));
    expect(loadStory(s)).toEqual(initialState());
  });

  it('migrates a version 2 save, and puts a book she was carrying back on the cart', () => {
    const s = store();
    s.setItem('sage.story', JSON.stringify({ ...initialState(), saveVersion: 2, closing: undefined, bookInHand: undefined, stoneInHand: undefined, stonesPlaced: undefined, booksShelved: [0] }));
    expect(loadStory(s)).toMatchObject({ saveVersion: 6, joys: [], booksShelved: [0], closing: [], bookInHand: null, stoneInHand: null, stonesPlaced: [] });
    saveStory(s, [{ type: 'BOOK_TAKEN', book: 1 } as const].reduce(reduce, initialState()));
    expect(loadStory(s).bookInHand).toBeNull();
  });

  it('migrates a version 3 save: a verse mended on the old card has every stone set, an unmended one has none', () => {
    const s = store();
    const v3 = (over: object) => s.setItem('sage.story', JSON.stringify({ ...initialState('forest'), saveVersion: 3, stoneInHand: undefined, stonesPlaced: undefined, ...over }));
    v3({ riverBeat: 'hollowRevealed', verseMended: false });
    expect(loadStory(s)).toMatchObject({ saveVersion: 6, joys: [], riverBeat: 'hollowRevealed', verseMended: false, stonesPlaced: [], stoneInHand: null });
    v3({ riverBeat: 'hollowRevealed', verseMended: true });
    expect(loadStory(s)).toMatchObject({ verseMended: true, stonesPlaced: [0, 1, 2, 3, 4] });
    // a save from before the trials existed, already past the river
    v3({ chapter: 'meadow', riverBeat: 'transformed', verseMended: undefined });
    expect(loadStory(s)).toMatchObject({ chapter: 'meadow', verseMended: true, stonesPlaced: [0, 1, 2, 3, 4] });
  });

  it('migrates a version 4 save: no small joys done, everything else as it was', () => {
    const s = store();
    const v4 = (over: object) => s.setItem('sage.story', JSON.stringify({ ...initialState('forest'), saveVersion: 4, joys: undefined, ...over }));
    v4({});
    expect(loadStory(s)).toEqual(initialState('forest'));
    v4({ chapter: 'grove', riverBeat: 'transformed', verseMended: true, stonesPlaced: [0, 1, 2, 3, 4], pagesFound: [2] });
    expect(loadStory(s)).toMatchObject({ saveVersion: 6, chapter: 'grove', pagesFound: [2], joys: [] });
  });

  it('resumes the arrival with the joys she found, dropping anything it does not know', () => {
    const s = store();
    saveStory(s, play([{ type: 'JOY_FOUND', joy: 'canopy' }]));
    expect(loadStory(s)).toMatchObject({ riverBeat: 'arriving', joys: ['canopy'] });
    s.setItem('sage.story', JSON.stringify({ ...initialState('forest'), joys: ['bloom', 'swing', 'bloom'] }));
    expect(loadStory(s).joys).toEqual(['bloom']);
    s.setItem('sage.story', JSON.stringify({ ...initialState('forest'), joys: 'all' }));
    expect(loadStory(s).joys).toEqual([]);
  });

  it('resumes mid-mission with the set stones set and the one she carried back on the bank', () => {
    const s = store();
    saveStory(s, play([{ type: 'ILLUSION_BROKEN' }, ...carryStone(0), ...carryStone(1), { type: 'WORD_STONE_LIFTED', stone: 3 }]));
    expect(loadStory(s)).toMatchObject({ riverBeat: 'hollowRevealed', stonesPlaced: [0, 1], stoneInHand: null, verseMended: false });
    s.setItem('sage.story', JSON.stringify({ ...initialState('forest'), stonesPlaced: 'none' }));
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

describe('the transformation', () => {
  const base = initialState('forest');
  it('waits for the three trials: not at the river, only once the meadow is behind her', () => {
    expect(reduce({ ...base, chapter: 'grove' }, { type: 'TRANSFORMED' }).outfit).toBe('forest');
    expect(reduce({ ...base, chapter: 'meadow' }, { type: 'TRANSFORMED' }).outfit).toBe('forest');
    expect(reduce({ ...base, chapter: 'keeper' }, { type: 'TRANSFORMED' }).outfit).toBe('fairy');
  });
  it('carries one word-stone at a time, only at the still river, and sets down only the one in her hands', () => {
    const still = { ...base, riverBeat: 'hollowRevealed' as const };
    const run = (events: StoryEvent[]) => events.reduce(reduce, still);
    expect(reduce(base, { type: 'WORD_STONE_LIFTED', stone: 0 })).toBe(base);
    // lifting another puts the first back on the bank
    expect(run([{ type: 'WORD_STONE_LIFTED', stone: 2 }, { type: 'WORD_STONE_LIFTED', stone: 3 }]).stoneInHand).toBe(3);
    expect(run([{ type: 'WORD_STONE_PLACED', stone: 0 }]).stonesPlaced).toEqual([]);
    expect(run([{ type: 'WORD_STONE_LIFTED', stone: 0 }, { type: 'WORD_STONE_PLACED', stone: 1 }]).stonesPlaced).toEqual([]);
    expect(run([...carryStone(0), ...carryStone(0), { type: 'WORD_STONE_LIFTED', stone: 5 }, { type: 'WORD_STONE_LIFTED', stone: 1.5 }])).toMatchObject({ stonesPlaced: [0], stoneInHand: null });
  });
  it('takes the words back only in the order of the verse: a later word stays in her hands', () => {
    const still = { ...base, riverBeat: 'hollowRevealed' as const };
    const holdingLater = reduce(still, { type: 'WORD_STONE_LIFTED', stone: 2 });
    const refused = reduce(holdingLater, { type: 'WORD_STONE_PLACED', stone: 2 });
    expect(refused).toBe(holdingLater);
    expect(refused).toMatchObject({ stoneInHand: 2, stonesPlaced: [] });
    const inOrder = [0, 1, 2].flatMap(carryStone).reduce(reduce, still);
    expect(inOrder.stonesPlaced).toEqual([0, 1, 2]);
    expect(nextWordStone(inOrder.stonesPlaced)).toBe(3);
    expect(nextWordStone([0, 1, 2, 3, 4])).toBeNull();
    // a save from before the rule, set in any order, still has a next word on the bank
    expect(nextWordStone([2, 0])).toBe(1);
    expect(carryStone(1).reduce(reduce, { ...still, stonesPlaced: [2, 0] }).stonesPlaced).toEqual([2, 0, 1]);
  });
  it('mends the verse once, only when all five stones are set, and opens the journal only after', () => {
    const still = { ...base, riverBeat: 'hollowRevealed' as const };
    const four = [0, 1, 2, 3].flatMap(carryStone).reduce(reduce, still);
    expect(reduce(four, { type: 'VERSE_MENDED' })).toBe(four);
    expect(reduce(four, { type: 'JOURNAL_OPENED' })).toBe(four);
    const five = carryStone(4).reduce(reduce, four);
    expect(reduce(five, { type: 'JOURNAL_OPENED' })).toBe(five);
    const mended = reduce(five, { type: 'VERSE_MENDED' });
    expect(mended.verseMended).toBe(true);
    expect(reduce(mended, { type: 'VERSE_MENDED' })).toBe(mended);
    expect(reduce(mended, { type: 'WORD_STONE_LIFTED', stone: 0 })).toBe(mended);
    expect(reduce(mended, { type: 'JOURNAL_OPENED' }).riverBeat).toBe('offering');
    expect(reduce(base, { type: 'VERSE_MENDED' })).toBe(base);
  });
});
