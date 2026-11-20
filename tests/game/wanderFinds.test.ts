import { describe, expect, it } from 'vitest';
import { CAIRN, findId, MUSHROOMS, parseFindId, perchRocks, SITTING_ROCK, STONES } from '@/game/wanderFinds';
import { FIND_COUNT } from '@/game/story/state';
import { CLUES, creekDistance, DEN, inPlayArea, MEADOW_ANIMALS, NOTE_PAGE_SPOTS, SPOTS, trailDistance } from '@/engine/world/valley/layout';

/** levitation lifts her this far above what is under her after dawn (DECISIONS E22) */
const CEILING = 8;
/** she hops about 0.8 m and walks up 0.35 m: anything this high needs levitating */
const OUT_OF_REACH = 2.2;
/** the creek is carved this far either side of its line; closer is under water */
const WET = 2.2;
const all = [...MUSHROOMS, ...STONES];
const storyPlaces = [...NOTE_PAGE_SPOTS, ...Object.values(MEADOW_ANIMALS), ...CLUES, ...Object.values(SPOTS), DEN];

describe('free roam finds (E23)', () => {
  it('hides twenty of each', () => {
    expect(MUSHROOMS).toHaveLength(FIND_COUNT);
    expect(STONES).toHaveLength(FIND_COUNT);
  });

  it('puts every one inside the valley, on dry ground', () => {
    for (const p of all) {
      expect(inPlayArea(p.x, p.z), p.nook).toBe(true);
      expect(creekDistance(p.x, p.z), p.nook).toBeGreaterThan(WET);
    }
  });

  it('spreads them out: no two closer than four metres', () => {
    for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z), `${a.nook} / ${b.nook}`).toBeGreaterThan(4);
  });

  it('spreads them over the whole valley, trailhead to falls', () => {
    for (const list of [MUSHROOMS, STONES]) {
      const zs = list.map((p) => p.z);
      expect(Math.max(...zs)).toBeGreaterThan(150);
      expect(Math.min(...zs)).toBeLessThan(-130);
    }
  });

  it('puts about a third of the stones up high, where only levitation reaches, and never past its ceiling', () => {
    const high = STONES.filter((s) => s.perch);
    expect(high.length).toBeGreaterThanOrEqual(6);
    expect(high.length).toBeLessThanOrEqual(8);
    for (const s of high) {
      expect(s.perch!.height, s.nook).toBeGreaterThanOrEqual(OUT_OF_REACH);
      // she must rise clear of the top with room to glide onto it, and it stays well under the canopy
      expect(s.perch!.height + 1, s.nook).toBeLessThanOrEqual(CEILING - 2);
    }
  });

  it('keeps the high rocks off the trail and away from every place the story needs', () => {
    for (const rock of perchRocks()) {
      const radius = 1.1 * rock.scale;
      expect(trailDistance(rock.x, rock.z), `rock at ${rock.x},${rock.z}`).toBeGreaterThan(radius + 1.5);
      expect(creekDistance(rock.x, rock.z)).toBeGreaterThan(radius);
      for (const place of storyPlaces) expect(Math.hypot(rock.x - place.x, rock.z - place.z)).toBeGreaterThan(radius + 3);
    }
  });

  it('builds the cairn on dry ground by the pool, and the ring around the sitting rock', () => {
    expect(creekDistance(CAIRN.x, CAIRN.z)).toBeGreaterThan(WET);
    expect(inPlayArea(SITTING_ROCK.x, SITTING_ROCK.z)).toBe(true);
  });

  it('names each find so it can be read back', () => {
    expect(parseFindId(findId('mushroom', 7))).toEqual({ kind: 'mushroom', index: 7 });
    expect(parseFindId(findId('stone', 19))).toEqual({ kind: 'stone', index: 19 });
    expect(parseFindId('stone-20')).toBeNull();
    expect(parseFindId('page-1')).toBeNull();
  });
});
