import { describe, expect, it } from 'vitest';
import { tracesFor } from '@/game/listenTraces';
import { initialVoices } from '@/game/puzzle/voices';
import { initialState, type StoryState } from '@/game/story/state';

const base = initialState('forest');
const ids = (s: StoryState) => tracesFor(s).map((t) => t.id);

describe('Listen traces by chapter', () => {
  it('has nothing to show before Listen is given', () => {
    expect(tracesFor(initialState())).toEqual([]);
    expect(tracesFor(base)).toEqual([]);
  });

  it('shows a trace by each glass tree still holding its page', () => {
    expect(ids({ ...base, chapter: 'grove' })).toEqual(['grove-0', 'grove-1', 'grove-2', 'grove-3', 'grove-4']);
    expect(ids({ ...base, chapter: 'grove', pagesFound: [1, 3] })).toEqual(['grove-0', 'grove-2', 'grove-4']);
  });

  it('shows a wisp trace by each animal still without its voice', () => {
    const voices = initialVoices();
    expect(ids({ ...base, chapter: 'meadow', voices })).toEqual(['wisp-deer', 'wisp-frog', 'wisp-raven', 'wisp-hummingbird']);
    expect(ids({ ...base, chapter: 'meadow', voices: { ...voices, holding: { ...voices.holding, frog: 'frog' } } })).not.toContain('wisp-frog');
  });

  it('shows the keeper\'s tracks still ahead of her, and none at the den', () => {
    expect(ids({ ...base, chapter: 'keeper', clues: 5 })).toEqual(['track-5', 'track-6']);
    expect(ids({ ...base, chapter: 'keeper', clues: 7, keeperBeat: 'atDen' })).toEqual([]);
  });
});
