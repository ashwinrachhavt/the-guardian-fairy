/**
 * The keepsakes: three optional moments from the author's story, laid over whatever mission the chapter has. A bark
 * boat can be set on the creek at the bend once the river runs; the night trail begins with the lantern unlit until
 * she strikes Granny's lighter (it lights by itself if she walks on without it); and four lights by the keeper's
 * trail each show her a moment of Granny. Their zones are added after the mission's own, so a mission's prompt always
 * wins where the two overlap. What she has done here is not story state: a reload sets the lights out again.
 */
import { KEEPSAKES } from '@/content/keepsakes';
import { CLUES, creekX, SITES, waterHalfWidth } from '@/engine/world/valley/layout';
import type { EngineApi, Zone } from './EngineApi';
import type { StoryState } from './story/state';

/** on the trail's bank just downstream of the stepping stones, at the water */
const BOAT_Z = SITES.riverBend.z + 8;
export const BOAT_BANK = { x: creekX(BOAT_Z) + waterHalfWidth(BOAT_Z) + 1.1, z: BOAT_Z };
const BOAT_ZONE_ID = 'keepsake-boat';
const BOAT_LINE_SECONDS = 3.4;

const LIGHTER_ZONE_ID = 'keepsake-lighter';
/** the lighter's prompt reaches this far around her (m), and is brought back to her once she is this far from its middle */
const LIGHTER_REACH = 14;
const LIGHTER_FOLLOW = 4;
/** never stuck in the dark: once she has walked this far unlit (m), or this long passes, the lantern lights anyway */
const LIGHTER_WALK = 25;
export const LIGHTER_WAIT_SECONDS = 90;
const LIGHTER_POLL_SECONDS = 0.5;
const LIGHTER_STEP_LIMIT = 8;

export const MEMORY_LIGHT_COUNT = KEEPSAKES.fireflies.lines.length;
const LIGHT_REACH = 2.6;
/** how far to the side of the trail a light hovers (m) */
const LIGHT_ASIDE = 2.4;
const lightId = (index: number) => `keepsake-light-${index}`;

/** where the memory lights hover: beside the keeper's trail, spread between its signs, on alternate sides */
export const MEMORY_LIGHT_SPOTS: readonly { x: number; z: number }[] = Array.from({ length: MEMORY_LIGHT_COUNT }, (_, k) => {
  const i = Math.min(CLUES.length - 2, Math.floor(((k + 0.5) * (CLUES.length - 1)) / MEMORY_LIGHT_COUNT));
  const [a, b] = [CLUES[i]!, CLUES[i + 1]!];
  const length = Math.max(Math.hypot(b.x - a.x, b.z - a.z), 1e-6);
  const side = k % 2 ? -1 : 1;
  return { x: (a.x + b.x) / 2 + (-(b.z - a.z) / length) * LIGHT_ASIDE * side, z: (a.z + b.z) / 2 + ((b.x - a.x) / length) * LIGHT_ASIDE * side };
});

/** the creek runs once the river's memory is given: every chapter after the first */
export const creekRuns = (state: StoryState) => state.chapter !== 'bookstore' && state.chapter !== 'river';
/** the lights are out on the trail from nightfall until the hoard is let go */
export const lightsOut = (state: StoryState) => state.chapter === 'keeper' && (state.keeperBeat === 'tracking' || state.keeperBeat === 'atDen');
/** the night has only just begun: no sign of his trail read yet */
const nightBegins = (state: StoryState) => state.chapter === 'keeper' && state.keeperBeat === 'tracking' && state.clues === 0;

/** `api` with the keepsakes' zones added after every list a mission sets; `refresh` re-sends the last list */
export function withSharedZones(api: EngineApi, extra: () => Zone[]): { api: EngineApi; refresh(): void } {
  let mission: Zone[] = [];
  // the engine's API is an object of closures: a child object overrides one and inherits the rest
  const shared = Object.create(api) as EngineApi;
  shared.setZones = (zones) => {
    mission = zones;
    api.setZones([...zones, ...extra()]);
  };
  return { api: shared, refresh: () => api.setZones([...mission, ...extra()]) };
}

export type KeepsakeHost = {
  api: EngineApi;
  state(): StoryState;
  say(text: string, seconds: number): void;
  /** the keepsakes' zones changed without the mission's changing */
  zonesChanged(): void;
};

export class Keepsakes {
  private afloat = false;
  private boatLinesSaid = false;
  /** where the unlit lantern waits for the lighter; null once it burns */
  private lighterAt: { x: number; z: number } | null = null;
  /** this night's beginning has been seen (so the lantern is put out once, not on every story event) */
  private nightSeen = false;
  private readonly taken = new Set<number>();
  private lightsShown = '';
  private zonesShown = '';
  /** each night's wait for the lighter ends the one before */
  private night = 0;

  constructor(private readonly host: KeepsakeHost) {}

  /** whether the lantern burns; the night trail asks before it lights it */
  lanternLit(): boolean {
    this.sync();
    return this.lighterAt === null;
  }

  /** bring the keepsakes in line with the story; cheap, and safe to call on every story event */
  sync() {
    const { api, state } = this.host;
    const s = state();
    if (s.chapter !== 'keeper') {
      this.night++;
      this.nightSeen = false;
      this.lighterAt = null;
      this.taken.clear();
    } else if (!this.nightSeen) {
      this.nightSeen = true;
      const sage = nightBegins(s) ? api.whereIsSage() : null;
      if (sage) {
        this.lighterAt = { x: sage.x, z: sage.z };
        void this.lightAnyway();
      }
    }
    const lights = lightsOut(s) ? MEMORY_LIGHT_SPOTS.map((spot, index) => ({ id: lightId(index), ...spot })).filter((_, index) => !this.taken.has(index)) : [];
    const shown = lights.map((l) => l.id).join();
    if (shown !== this.lightsShown) {
      this.lightsShown = shown;
      api.setMemoryLights(lights);
    }
    // a chapter can change what is on offer here without its mission setting zones again
    const offered = this.zones().map((z) => z.id).join();
    if (offered !== this.zonesShown) this.host.zonesChanged();
  }

  zones(): Zone[] {
    const s = this.host.state();
    const zones: Zone[] = [];
    if (this.lighterAt) zones.push({ id: LIGHTER_ZONE_ID, ...this.lighterAt, radius: LIGHTER_REACH, prompt: KEEPSAKES.lighter.prompt });
    if (lightsOut(s)) for (const [index, spot] of MEMORY_LIGHT_SPOTS.entries()) if (!this.taken.has(index)) zones.push({ id: lightId(index), ...spot, radius: LIGHT_REACH, prompt: KEEPSAKES.fireflies.prompt });
    if (creekRuns(s) && !this.afloat) zones.push({ id: BOAT_ZONE_ID, ...BOAT_BANK, radius: 2.4, prompt: KEEPSAKES.boat.prompt });
    this.zonesShown = zones.map((z) => z.id).join();
    return zones;
  }

  /** E on a keepsake. True when the zone was one of these. */
  async interact(id: string): Promise<boolean> {
    if (id === LIGHTER_ZONE_ID) {
      await this.strike();
      return true;
    }
    if (id === BOAT_ZONE_ID) {
      await this.setBoat();
      return true;
    }
    const index = MEMORY_LIGHT_SPOTS.findIndex((_, i) => lightId(i) === id);
    if (index < 0) return false;
    await this.takeLight(index);
    return true;
  }

  private async strike() {
    if (!this.lighterAt) return;
    const { api, say, zonesChanged } = this.host;
    this.lighterAt = null;
    zonesChanged();
    await api.strikeLighter();
    api.setLantern(true);
    say(KEEPSAKES.lighter.line, 7);
  }

  /** the prompt stays with her while the lantern is unlit; walked far enough or left long enough, it lights anyway */
  private async lightAnyway() {
    const { api, state, zonesChanged } = this.host;
    const night = ++this.night;
    let last = this.lighterAt;
    let walked = 0;
    for (let waited = 0; last && this.lighterAt && night === this.night; waited += LIGHTER_POLL_SECONDS) {
      const sage = api.whereIsSage();
      if (sage) {
        const step = Math.hypot(sage.x - last.x, sage.z - last.z);
        // a long step in one poll is the story moving her (a resumed save, the map), not her walking on
        if (step < LIGHTER_STEP_LIMIT) walked += step;
        last = sage;
        if (Math.hypot(sage.x - this.lighterAt.x, sage.z - this.lighterAt.z) > LIGHTER_FOLLOW) {
          this.lighterAt = { x: sage.x, z: sage.z };
          zonesChanged();
        }
      }
      if (walked > LIGHTER_WALK || waited >= LIGHTER_WAIT_SECONDS) {
        this.lighterAt = null;
        zonesChanged();
        if (state().chapter === 'keeper') api.setLantern(true);
        return;
      }
      await api.wait(LIGHTER_POLL_SECONDS);
    }
  }

  private async setBoat() {
    if (this.afloat || !creekRuns(this.host.state())) return;
    const { api, say, zonesChanged } = this.host;
    this.afloat = true;
    zonesChanged();
    const gone = api.launchBarkBoat(BOAT_BANK);
    if (!this.boatLinesSaid) {
      this.boatLinesSaid = true;
      for (const line of KEEPSAKES.boat.lines) {
        say(line, BOAT_LINE_SECONDS);
        await api.wait(BOAT_LINE_SECONDS + 0.3);
      }
    }
    await gone;
    this.afloat = false;
    zonesChanged();
  }

  private async takeLight(index: number) {
    if (this.taken.has(index) || !lightsOut(this.host.state())) return;
    const { api, say, zonesChanged } = this.host;
    const line = KEEPSAKES.fireflies.lines[this.taken.size];
    this.taken.add(index);
    // the light is on its way to her hand: it is no longer one of the lights waiting by the trail
    this.lightsShown = MEMORY_LIGHT_SPOTS.map((_, i) => i).filter((i) => !this.taken.has(i)).map(lightId).join();
    zonesChanged();
    await api.takeMemoryLight(lightId(index));
    if (line) say(line, 7);
  }
}
