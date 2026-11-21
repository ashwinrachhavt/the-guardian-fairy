import { describe, expect, it } from 'vitest';
import { KEEPSAKES } from '@/content/keepsakes';
import { CLUES, creekDistance, inPlayArea, waterHalfWidth } from '@/engine/world/valley/layout';
import type { EngineApi, Zone } from '@/game/EngineApi';
import { BOAT_BANK, Keepsakes, MEMORY_LIGHT_SPOTS, withSharedZones } from '@/game/keepsakes';
import { initialState, type StoryState } from '@/game/story/state';

/** an engine that does nothing and records what it was asked */
function fakeEngine(sage: { x: number; z: number } | null = { x: 0, z: 0 }) {
  const calls: [string, unknown[]][] = [];
  const api = new Proxy({} as EngineApi, {
    get: (_, name: string) => (...args: unknown[]) => {
      calls.push([name, args]);
      if (name === 'whereIsSage') return sage && { ...sage, heading: 0 };
      // time never passes on its own in these tests: a wait never ends
      if (name === 'wait') return new Promise(() => {});
      return Promise.resolve();
    },
  });
  return { api, calls, last: (name: string) => calls.filter(([n]) => n === name).at(-1)?.[1] };
}

function keepsakesAt(state: StoryState, engine = fakeEngine()) {
  const said: string[] = [];
  const current = { state };
  const keepsakes = new Keepsakes({ api: engine.api, state: () => current.state, say: (text) => said.push(text), zonesChanged: () => {} });
  return { keepsakes, said, engine, current };
}

const forest = initialState('forest');
const night: StoryState = { ...forest, chapter: 'keeper', keeperBeat: 'tracking', clues: 0 };
const ids = (zones: Zone[]) => zones.map((z) => z.id);

describe('the keepsakes', () => {
  it('offers the bark boat only once the creek runs, at the water on the trail side', () => {
    expect(ids(keepsakesAt({ ...forest, chapter: 'river' }).keepsakes.zones())).toEqual([]);
    expect(ids(keepsakesAt({ ...forest, chapter: 'grove' }).keepsakes.zones())).toEqual(['keepsake-boat']);
    expect(creekDistance(BOAT_BANK.x, BOAT_BANK.z) - waterHalfWidth(BOAT_BANK.z)).toBeLessThan(1.5);
  });

  it('says the boat lines the first time only, and takes the boat off offer while one is afloat', async () => {
    const { keepsakes, said, engine } = keepsakesAt({ ...forest, chapter: 'grove' });
    void keepsakes.interact('keepsake-boat');
    await Promise.resolve();
    expect(engine.last('launchBarkBoat')).toEqual([BOAT_BANK]);
    expect(said).toEqual([KEEPSAKES.boat.lines[0]]);
    expect(ids(keepsakes.zones())).toEqual([]);
  });

  it('begins the night with the lantern unlit, and lights it with the lighter and Granny’s words', async () => {
    const { keepsakes, said, engine } = keepsakesAt(night);
    expect(keepsakes.lanternLit()).toBe(false);
    expect(ids(keepsakes.zones())).toContain('keepsake-lighter');
    await keepsakes.interact('keepsake-lighter');
    expect(engine.last('setLantern')).toEqual([true]);
    expect(said).toEqual([KEEPSAKES.lighter.line]);
    expect(keepsakes.lanternLit()).toBe(true);
    expect(ids(keepsakes.zones())).not.toContain('keepsake-lighter');
  });

  it('keeps the lantern lit when the night is resumed part way up the trail', () => {
    expect(keepsakesAt({ ...night, clues: 3 }).keepsakes.lanternLit()).toBe(true);
  });

  it('sets four lights beside the keeper’s trail, apart from each other and out of the water', () => {
    expect(MEMORY_LIGHT_SPOTS).toHaveLength(4);
    for (const [i, spot] of MEMORY_LIGHT_SPOTS.entries()) {
      expect(inPlayArea(spot.x, spot.z)).toBe(true);
      expect(Math.min(...CLUES.map((c) => Math.hypot(c.x - spot.x, c.z - spot.z)))).toBeLessThan(30);
      for (const other of MEMORY_LIGHT_SPOTS.slice(i + 1)) expect(Math.hypot(spot.x - other.x, spot.z - other.z)).toBeGreaterThan(10);
    }
  });

  it('shows Granny’s moments in the story’s order whichever light she reaches first', async () => {
    const { keepsakes, said, engine } = keepsakesAt({ ...night, clues: 2 });
    keepsakes.sync();
    expect((engine.last('setMemoryLights')![0] as unknown[]).length).toBe(4);
    await keepsakes.interact('keepsake-light-2');
    await keepsakes.interact('keepsake-light-0');
    await keepsakes.interact('keepsake-light-2');
    expect(said).toEqual([KEEPSAKES.fireflies.lines[0], KEEPSAKES.fireflies.lines[1]]);
    expect(ids(keepsakes.zones()).filter((id) => id.startsWith('keepsake-light'))).toEqual(['keepsake-light-1', 'keepsake-light-3']);
  });

  it('has no lights once the hoard is let go', () => {
    const { keepsakes } = keepsakesAt({ ...night, keeperBeat: 'releasing' });
    expect(ids(keepsakes.zones()).some((id) => id.startsWith('keepsake-light'))).toBe(false);
  });

  it('leaves zones that are not its own alone', async () => {
    expect(await keepsakesAt(night).keepsakes.interact('page-0')).toBe(false);
  });
});

describe('withSharedZones', () => {
  it('adds the extra zones after a mission’s own, so the mission’s prompt wins, and re-sends them on refresh', () => {
    const engine = fakeEngine();
    let extra: Zone[] = [{ id: 'extra', x: 0, z: 0, radius: 1 }];
    const shared = withSharedZones(engine.api, () => extra);
    shared.api.setZones([{ id: 'mission', x: 0, z: 0, radius: 1 }]);
    expect(ids(engine.last('setZones')![0] as Zone[])).toEqual(['mission', 'extra']);
    extra = [];
    shared.refresh();
    expect(ids(engine.last('setZones')![0] as Zone[])).toEqual(['mission']);
  });
});
