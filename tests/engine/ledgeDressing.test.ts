import { describe, expect, it } from 'vitest';
import { FOOT_BOULDER_MAX_SCALE, ledgeDressing } from '@/engine/world/valley/ledgeDressing';
import { DEN, DEN_LEDGE, denLedgeDistance, valleyHeight } from '@/engine/world/valley/layout';
import { DEN_APPROACH, DEN_ZONE } from '@/game/keeperTrail';

describe("the keeper's ledge dressing", () => {
  const dressing = ledgeDressing();
  const top = valleyHeight(DEN.x, DEN.z) + DEN_LEDGE.rise;

  it('puts boulders and rocks at the foot, outside the rock, and none on the side she rises from', () => {
    const stones = dressing.filter((p) => (p.kind === 'boulder' || p.kind === 'rock') && !p.lift);
    expect(stones.length).toBeGreaterThan(3);
    for (const s of stones) {
      expect(denLedgeDistance(s.x, s.z)).toBeGreaterThan(0.3);
      // the scripted rise and the on-foot bot come at the front from in front of the creek-side half
      expect(s.z > DEN_LEDGE.z - 1 && s.x > DEN_LEDGE.x - 3.5).toBe(false);
      if (s.kind === 'boulder') expect(s.scale).toBeLessThanOrEqual(FOOT_BOULDER_MAX_SCALE);
    }
  });

  it("grows ferns and moss along the top edge and sets the heaps' stones at its back, at the top, clear of the den", () => {
    const above = dressing.filter((p) => (p.lift ?? 0) > 0);
    expect(above.length).toBeGreaterThan(10);
    for (const p of above) {
      expect(['fern', 'moss', 'boulder']).toContain(p.kind);
      expect(denLedgeDistance(p.x, p.z)).toBeLessThan(0);
      expect(valleyHeight(p.x, p.z) + p.lift!).toBeCloseTo(top, 5);
      expect(Math.hypot(p.x - DEN_ZONE.x, p.z - DEN_ZONE.z)).toBeGreaterThan(DEN_ZONE.radius * 0.5);
      expect(Math.hypot(p.x - DEN_APPROACH.x, p.z - DEN_APPROACH.z)).toBeGreaterThan(1);
    }
  });
});
