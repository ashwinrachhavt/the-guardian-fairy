import { describe, expect, it } from 'vitest';
import { fallbackLine, filterReply, forestMessages } from '@/game/forestVoice';
import { FOREST_FALLBACK } from '@/content/forest';

describe('forest voice', () => {
  it('keeps a clean short reply and strips quotes and markdown', () => {
    expect(filterReply('"We... remember *water*. It sings."')).toBe('We... remember water. It sings.');
  });

  it('caps the reply at three sentences', () => {
    expect(filterReply('One. Two. Three. Four. Five.')).toBe('One. Two. Three.');
  });

  it('rejects anything that names her grandmother, illness or death, or runs long', () => {
    for (const bad of ['I am your grandmother.', 'She was sick for years.', 'After her death, we waited.', 'x'.repeat(400), '', 42, null]) {
      expect(filterReply(bad), String(bad).slice(0, 30)).toBeNull();
    }
  });

  it('asks the model to speak to the keeper at the den, at a late healing stage', () => {
    const [system, user] = forestMessages('den', 'my aunt', null);
    expect(system!.content).toContain('Healing stage: 0.85');
    expect(user!.content).toContain('Speak to the keeper');
  });

  it('gives the den her river words to echo, and only the den', () => {
    const river = 'The creek behind the house, loud after rain.';
    expect(forestMessages('den', 'my aunt', null, river)[1]!.content).toContain(`gave the river these words: ${river}`);
    expect(forestMessages('river', 'the creek', 'sound', river)[1]!.content).not.toContain('gave the river');
  });

  it('echoes her river words in the den fallback, and keeps the plain line when there is nothing to echo', () => {
    expect(fallbackLine('den', 'The creek behind the house, loud after rain.')).toContain('... the creek behind the house...');
    expect(fallbackLine('den', null)).toBe(FOREST_FALLBACK.den);
    expect(fallbackLine('river', 'The creek behind the house.')).toBe(FOREST_FALLBACK.river);
  });
});
