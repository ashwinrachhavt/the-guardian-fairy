import { describe, expect, it } from 'vitest';
import { buildSpiritLights, MAX_LIGHTS, SPIRIT_HEIGHT, SPIRIT_POSE } from '../../engine/actors/grannyShape';

const { count, data } = buildSpiritLights();
type Light = { x: number; y: number; z: number; weight: number; tone: number; kind: number };
const lights: Light[] = Array.from({ length: count }, (_, i) => {
  const at = (k: number) => data[i * 8 + k] ?? 0;
  return { x: at(0), y: at(1), z: at(2), weight: at(4), tone: at(5), kind: at(6) };
});
const body = lights.filter((l) => l.kind === 0);
const near = (c: readonly number[], r: number) => body.filter((l) => Math.hypot(l.x - (c[0] ?? 0), l.y - (c[1] ?? 0), l.z - (c[2] ?? 0)) < r);

describe("Granny's spirit (DESIGN_SYSTEM §6)", () => {
  it('stays within the instance budget and her height', () => {
    expect(count).toBeLessThanOrEqual(MAX_LIGHTS);
    expect(Math.max(...body.map((l) => l.y))).toBeLessThan(SPIRIT_HEIGHT + 1.5);
  });

  it('raises one hand high, above her head and clear of it, with a light on it', () => {
    const { hand, head } = SPIRIT_POSE;
    expect(hand[1]).toBeGreaterThan(head[1] + 1);
    expect(near(hand, 0.6).length).toBeGreaterThan(80);
    const above = near([hand[0], hand[1] + 0.8, hand[2]], 0.45);
    expect(above.reduce((sum, l) => sum + l.weight, 0) / above.length).toBeGreaterThan(1.5);
    // open air between the raised arm and her curls, so the gesture reads as a separate shape
    const gapX = (hand[0] + head[0]) / 2;
    expect(near([gapX, head[1] + 0.8, head[2]], 0.4).length).toBeLessThan(10);
  });

  it('cups a great pink bloom at her chest, apart from the body in colour', () => {
    const { bloom, shoulderY } = SPIRIT_POSE;
    expect(bloom[1]).toBeGreaterThan(shoulderY - 3);
    expect(bloom[1]).toBeLessThan(shoulderY - 1.5);
    const petals = near(bloom, 1.8).filter((l) => l.tone > 0.85);
    expect(petals.length).toBeGreaterThan(500);
  });

  it('has more light at her outline than inside her robe, seen from the front', () => {
    let rim = 0;
    let inner = 0;
    // the robe below the arms and the bloom, above the mist at the hem
    for (let y = 2.5; y < 6; y += 0.5) {
      const row = body.filter((l) => l.y >= y && l.y < y + 0.5 && Math.hypot(l.x, l.z / 0.66) < 5.3);
      const widths = row.map((l) => Math.abs(l.x)).sort((p, q) => p - q);
      const halfWidth = widths[Math.floor(widths.length * 0.97)] ?? 1;
      for (const l of row) {
        const u = Math.abs(l.x) / halfWidth;
        if (u > 1) continue;
        if (u > 0.7) rim += l.weight / 0.3;
        else if (u < 0.5) inner += l.weight / 0.5;
      }
    }
    // per metre of width, the outer band is brighter than the middle
    expect(rim).toBeGreaterThan(inner * 1.2);
  });
});
