import { describe, expect, it } from 'vitest';
import { readParams } from '@/engine/core/params';

describe('readParams', () => {
  it('honours test switches in development', () => {
    const p = readParams('?spot=trees&tod=night&tier=low&webgl=1&freeze=1&hud=0&test=1', false);
    expect(p).toMatchObject({ spot: 'trees', tod: 'night', tier: 'low', forceWebGL: true, freeze: true, hud: false, test: true, debug: true });
  });

  it('ignores test switches in production unless ?debug=1', () => {
    expect(readParams('?spot=trees&tod=night&webgl=1', true)).toMatchObject({ spot: null, tod: 'morning', forceWebGL: false, debug: false });
    expect(readParams('?debug=1&spot=trees', true)).toMatchObject({ spot: 'trees', debug: true });
  });

  it('falls back on unknown values', () => {
    expect(readParams('?tod=noon&tier=ultra', false)).toMatchObject({ tod: 'morning', tier: null });
  });
});
