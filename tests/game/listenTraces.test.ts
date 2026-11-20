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

  it('shows a short thread from each voice still away from home toward its owner', () => {
    const voices = initialVoices();
    expect(ids({ ...base, chapter: 'meadow', voices }).filter((id) => id.startsWith('thread-frog-'))).toHaveLength(3);
    expect(ids({ ...base, chapter: 'meadow', voices: { ...voices, holding: { ...voices.holding, frog: 'frog' } } }).some((id) => id.startsWith('thread-frog-'))).toBe(false);
  });

  it("leaves the keeper's tracks to his mission, which shows only what she has light to see", () => {
    expect(ids({ ...base, chapter: 'keeper', clues: 5 })).toEqual([]);
  });
});
