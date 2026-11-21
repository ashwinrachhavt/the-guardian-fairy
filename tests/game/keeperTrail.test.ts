import { describe, expect, it } from 'vitest';
import { CLUES, DEN, DEN_CAVE, DEN_LEDGE, denLedgeDistance, valleyHeight } from '@/engine/world/valley/layout';
import { atLedgeFoot, clueFound, clueVisible, cluesLitBy, DARK_CLUES, DARK_RADIUS, inDarkStretch, LEDGE_FOOT_REACH, DEN_APPROACH, DEN_ZONE, FOUND_REACH, JARS_TO_OPEN, jarsDone, LIGHT_REACH } from '@/game/keeperTrail';
import { MOVEMENT } from '@/engine/player/Player';
import { VERTICAL } from '@/engine/player/movement';

describe("Chapter 4: the keeper's trail", () => {
  it('counts a sign only once she has seen it glow under Listen and stands by it', () => {
    expect(clueFound(1, false, 'none')).toBe(false);
    expect(clueFound(1, true, 'none')).toBe(true);
    expect(clueFound(FOUND_REACH + 0.5, true, 'none')).toBe(false);
  });

  it('never strands a player who does not listen: the last hint shows the sign', () => {
    expect(clueFound(1, false, 'line')).toBe(false);
    expect(clueFound(1, false, 'glow')).toBe(true);
  });

  it('hides the signs in the dark stretches until an orb lights them', () => {
    const dark = DARK_CLUES[0]!;
    expect(clueVisible(0, 0, 10, 'none')).toBe(true);
    expect(clueVisible(dark, 0, 10, 'none')).toBe(false);
    expect(clueVisible(dark, 20, 10, 'none')).toBe(true);
    expect(clueVisible(dark, 5, 10, 'none')).toBe(false);
    expect(clueVisible(dark, 0, 10, 'glow')).toBe(true);
  });

  it('lights a dark sign with an orb landing near it, and not one already behind her', () => {
    const dark = DARK_CLUES[0]!;
    const at = CLUES[dark]!;
    expect(cluesLitBy({ x: at.x + 1, z: at.z }, 0)).toEqual([dark]);
    expect(cluesLitBy({ x: at.x + LIGHT_REACH + 1, z: at.z }, 0)).not.toContain(dark);
    expect(cluesLitBy(at, dark + 1)).not.toContain(dark);
  });

  it('lets the hoard go once enough jars are broken', () => {
    expect(jarsDone(JARS_TO_OPEN - 1)).toBe(false);
    expect(jarsDone(JARS_TO_OPEN)).toBe(true);
  });
});

describe("the keeper's ledge", () => {
  const top = valleyHeight(DEN.x, DEN.z) + DEN_LEDGE.rise;
  const hop = (VERTICAL.jumpSpeed * VERTICAL.jumpSpeed) / (2 * VERTICAL.gravity);

  it('puts the den and the place she sits with him on top of it, well in from the edge', () => {
    expect(denLedgeDistance(DEN.x, DEN.z)).toBeLessThan(-2);
    expect(denLedgeDistance(DEN_ZONE.x, DEN_ZONE.z) + DEN_ZONE.radius).toBeLessThan(0);
    expect(denLedgeDistance(DEN_APPROACH.x, DEN_APPROACH.z) + DEN_APPROACH.radius).toBeLessThan(0);
  });

  it('is too tall to walk or hop up anywhere across the cave’s mouth, and low enough to rise to (4 m of levitation)', () => {
    // the walls and jambs close everything but the mouth
    for (let dx = -DEN_CAVE.mouthX; dx <= DEN_CAVE.mouthX; dx += 0.5) {
      const x = DEN_LEDGE.x + dx;
      let z = DEN_LEDGE.z;
      while (denLedgeDistance(x, z) < 0) z += 0.1;
      const rise = top - valleyHeight(x, z + 0.4);
      expect(rise, `front at x ${x.toFixed(1)}`).toBeGreaterThan(MOVEMENT.stepUp + hop + 0.3);
      expect(rise, `front at x ${x.toFixed(1)}`).toBeLessThan(4 - 0.3);
    }
  });

  it('leaves every sign of the trail on the ground below', () => {
    for (const c of CLUES) expect(denLedgeDistance(c.x, c.z)).toBeGreaterThan(2);
  });
});

describe('guidance by the ledge', () => {
  const front = (out: number) => {
    let z = DEN_LEDGE.z;
    while (denLedgeDistance(DEN_LEDGE.x, z) < out) z += 0.05;
    return { x: DEN_LEDGE.x, z };
  };

  it('knows the foot of the ledge from the top of it and from the trail further down', () => {
    expect(atLedgeFoot(DEN.x, DEN.z)).toBe(false);
    const foot = front(1.5);
    expect(atLedgeFoot(foot.x, foot.z)).toBe(true);
    const away = front(LEDGE_FOOT_REACH + 2);
    expect(atLedgeFoot(away.x, away.z)).toBe(false);
  });

  it('keeps the dark-stretch line only while she is in the stretch and it is unlit', () => {
    expect(inDarkStretch(DARK_RADIUS - 1, false)).toBe(true);
    expect(inDarkStretch(DARK_RADIUS - 1, true)).toBe(false);
    expect(inDarkStretch(DARK_RADIUS + 1, false)).toBe(false);
  });
});
