import { describe, expect, it } from 'vitest';
import { filterReply, forestMessages } from '@/game/forestVoice';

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
});
