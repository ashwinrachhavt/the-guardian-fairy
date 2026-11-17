import { describe, expect, it } from 'vitest';
import { ambienceLevels } from '@/engine/audio/mix';

const here = { creekDistance: 3, fallsDistance: 200, flow: 1, hollow: 0, night: false };

describe('ambience mix', () => {
  it('lets the creek be heard beside running water and not from far away', () => {
    expect(ambienceLevels(here).creek).toBeGreaterThan(0.3);
    expect(ambienceLevels({ ...here, creekDistance: 60 }).creek).toBe(0);
  });

  it('silences still water and the birds in the Hollow, and muffles the world', () => {
    const hollow = ambienceLevels({ ...here, flow: 0, hollow: 1 });
    expect(hollow.creek).toBe(0);
    expect(hollow.birds).toBe(0);
    expect(hollow.lowpassHz).toBe(800);
    expect(hollow.wind).toBeGreaterThan(ambienceLevels(here).wind);
  });

  it('swaps birds for insects at night', () => {
    const night = ambienceLevels({ ...here, night: true });
    expect(night.birds).toBe(0);
    expect(night.insects).toBeGreaterThan(0);
  });
});
