import { describe, expect, it } from 'vitest';
import { allRestored, ANIMALS, initialVoices, interact, isRestored, promptFor, type Animal } from '@/game/puzzle/voices';

const play = (animals: Animal[]) => animals.reduce((p, a) => interact(p, a).puzzle, initialVoices());

describe('voice puzzle', () => {
  it('starts with every animal holding another animal\'s voice', () => {
    const p = initialVoices();
    expect(ANIMALS.some((a) => isRestored(p, a))).toBe(false);
    expect([...Object.values(p.holding)].sort()).toEqual([...ANIMALS].sort());
  });

  it('takes the wrong voice from the first animal she listens to', () => {
    const { puzzle, action } = interact(initialVoices(), 'deer');
    expect(action).toEqual({ kind: 'take', animal: 'deer', voice: 'frog' });
    expect(puzzle).toMatchObject({ carried: 'frog', holding: { deer: null } });
  });

  it('restores an animal given its own voice, and hands her the voice it was holding', () => {
    const { puzzle, action } = interact(play(['deer']), 'frog');
    expect(action).toEqual({ kind: 'restore', animal: 'frog', released: 'raven' });
    expect(puzzle).toMatchObject({ carried: 'raven', holding: { frog: 'frog' } });
  });

  it('is solved by following the chain from any starting animal', () => {
    for (const chain of [['deer', 'frog', 'raven', 'hummingbird', 'deer'], ['raven', 'hummingbird', 'deer', 'frog', 'raven']] as Animal[][]) {
      const p = play(chain);
      expect(allRestored(p), chain.join('>')).toBe(true);
      expect(p.carried).toBeNull();
    }
  });

  it('refuses a wrong offer without losing the voice, and hints after two misses', () => {
    const first = interact(play(['deer']), 'raven');
    expect(first.action).toEqual({ kind: 'refuse', animal: 'raven', voice: 'frog', hint: null });
    expect(first.puzzle.carried).toBe('frog');
    const second = interact(first.puzzle, 'hummingbird');
    expect(second.action).toMatchObject({ kind: 'refuse', hint: 'frog' });
    expect(interact(second.puzzle, 'frog').puzzle.misses).toBe(0);
  });

  it('only lets her listen to a restored animal', () => {
    const p = play(['deer', 'frog']);
    expect(interact(p, 'frog')).toEqual({ puzzle: p, action: { kind: 'listen', animal: 'frog', voice: 'frog' } });
  });

  it('words the prompt by what she can do', () => {
    expect(promptFor(initialVoices(), 'deer')).toBe('Listen to the deer');
    expect(promptFor(play(['deer']), 'frog')).toBe('Offer the voice to the frog');
  });
});
