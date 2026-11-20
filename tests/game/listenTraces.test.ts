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

  it('leaves the grove to its mission, which lays a trace under each thing on the floor', () => {
    expect(ids({ ...base, chapter: 'grove' })).toEqual([]);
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
