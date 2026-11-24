import { describe, expect, it } from 'vitest';
import { ANIMALS_WANDERED } from '@/engine/world/valley/layout';
import { catchVoice, meadowAnswer, sendVoice, THREAD_MARKS, voiceOrigin, voiceThreads, wispsFloating } from '@/game/meadowVoices';
import { allRestored, ANIMALS, initialVoices, interact, type Animal, type VoicePuzzle } from '@/game/puzzle/voices';

/** she catches the wisp at `first`, then sends each voice in her hands to its owner by orb */
function solveByOrb(first: Animal): VoicePuzzle {
  let p = interact(initialVoices(), first).puzzle;
  for (let i = 0; i < 8 && p.carried !== null; i++) p = sendVoice(p, p.carried).puzzle;
  return p;
}

describe('the meadow: voices sent home on ember orbs', () => {
  it('floats one wisp over each animal holding a voice that is not its own', () => {
    expect(wispsFloating(initialVoices())).toEqual([
      { animal: 'deer', voice: 'frog' },
      { animal: 'frog', voice: 'raven' },
      { animal: 'raven', voice: 'hummingbird' },
      { animal: 'hummingbird', voice: 'deer' },
    ]);
    const caught = interact(initialVoices(), 'deer').puzzle;
    expect(wispsFloating(caught).map((w) => w.animal)).not.toContain('deer');
  });

  it('catches a wisp by hand only when her hands are empty', () => {
    const p = initialVoices();
    expect(catchVoice(p, 'deer')).toBe('catch');
    expect(catchVoice(interact(p, 'deer').puzzle, 'raven')).toBe('hear');
  });

  it('carries nothing on an orb when her hands are empty', () => {
    const p = initialVoices();
    expect(sendVoice(p, 'frog')).toEqual({ puzzle: p, action: { kind: 'none' } });
  });

  it('confuses the wrong animal without losing the voice, and shows the right one after two misses', () => {
    const p = interact(initialVoices(), 'deer').puzzle;
    const first = sendVoice(p, 'raven');
    expect(first.action).toMatchObject({ kind: 'refuse', animal: 'raven', voice: 'frog', hint: null });
    expect(first.puzzle.carried).toBe('frog');
    const second = sendVoice(first.puzzle, 'hummingbird');
    expect(second.action).toMatchObject({ kind: 'refuse', hint: 'frog' });
    expect(second.puzzle.carried).toBe('frog');
  });

  it('lets an animal already home just call, with no miss counted', () => {
    const p = sendVoice(interact(initialVoices(), 'deer').puzzle, 'frog').puzzle;
    const again = sendVoice(p, 'frog');
    expect(again.action).toEqual({ kind: 'home', animal: 'frog' });
    expect(again.puzzle).toBe(p);
  });

  it('is solved by catching one wisp and sending each voice home, from any animal', () => {
    for (const a of ANIMALS) {
      const p = solveByOrb(a);
      expect(allRestored(p), a).toBe(true);
      expect(p.carried).toBeNull();
    }
  });

  it('cannot be finished by hand: E at the owner only lets her hear it', () => {
    expect(catchVoice(interact(initialVoices(), 'deer').puzzle, 'frog')).toBe('hear');
  });

  it('starts each voice from the animal that held it at first', () => {
    expect(voiceOrigin('frog')).toBe('deer');
    expect(voiceOrigin('deer')).toBe('hummingbird');
  });

  it('draws a short thread from each wandering voice toward its owner, and none once it is home', () => {
    const threads = voiceThreads(initialVoices());
    expect(threads).toHaveLength(ANIMALS.length * THREAD_MARKS.length);
    // the frog's voice starts at the deer and points toward the frog without reaching it
    const deer = ANIMALS_WANDERED.deer;
    const home = ANIMALS_WANDERED.frog;
    const toHome = Math.hypot(home.x - deer.x, home.z - deer.z);
    for (const t of threads.filter((t) => t.id.startsWith('thread-frog-'))) {
      expect(Math.hypot(t.x - home.x, t.z - home.z)).toBeLessThan(toHome);
      expect(Math.hypot(t.x - home.x, t.z - home.z)).toBeGreaterThan(toHome / 2);
    }
    const p = sendVoice(interact(initialVoices(), 'deer').puzzle, 'frog').puzzle;
    expect(voiceThreads(p).some((t) => t.id.startsWith('thread-frog-'))).toBe(false);
    expect(voiceThreads(p).some((t) => t.id.startsWith('thread-raven-'))).toBe(true);
  });

  it('points help at the owner of the voice she carries, else at a wisp to catch', () => {
    expect(meadowAnswer(initialVoices())).toBe('deer');
    expect(meadowAnswer(interact(initialVoices(), 'deer').puzzle)).toBe('frog');
  });
});
