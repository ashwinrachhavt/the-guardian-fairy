import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from '@/game/settings';

const store = (initial?: string) => {
  let value = initial ?? null;
  return { getItem: () => value, setItem: (_k: string, v: string) => void (value = v) };
};

describe('settings', () => {
  it('defaults when nothing or nonsense is stored', () => {
    expect(loadSettings(store())).toEqual(DEFAULT_SETTINGS);
    expect(loadSettings(store('{broken'))).toEqual(DEFAULT_SETTINGS);
  });

  it('clamps out-of-range values and rejects unknown tiers', () => {
    expect(loadSettings(store(JSON.stringify({ volume: 7, sensitivity: -3, tier: 'ultra' })))).toEqual({ volume: 1, sensitivity: 0.3, tier: 'auto', guidance: true });
  });

  it('round-trips what the player chose', () => {
    const s = store();
    saveSettings(s, { volume: 0.4, sensitivity: 1.6, tier: 'low', guidance: false });
    expect(loadSettings(s)).toEqual({ volume: 0.4, sensitivity: 1.6, tier: 'low', guidance: false });
  });
});
