/**
 * The first trial in the world (DECISIONS E17), in the mould of the bookstore's returns: five word-stones lie along
 * the bank, she carries one at a time to the stepping stones at the bend, and each word takes its place in the
 * river's verse. The Director owns what happens once the verse is whole.
 */
import { OBJECTIVES } from '@/content/objectives';
import { RIVER_VERSE } from '@/content/trials';
import { creekX, SITES } from '@/engine/world/valley/layout';
import type { EngineApi, WordStoneLayout, WordStonesLaid, Zone } from './EngineApi';
import { nextWordStone } from './story/reducer';
import { WORD_STONE_COUNT, type StoryEvent, type StoryState } from './story/state';

const BEND_Z = SITES.riverBend.z;
/**
 * Where the stones lie: the trail side of the creek, upstream and downstream of the bend, each in sight of the last or
 * of the bend itself. [metres along the valley from the bend (+ = back toward the trailhead), metres from the creek].
 * The engine moves a stone to the nearest clear ground if a rock or a trunk has landed on its spot.
 */
const STONE_OFFSETS: readonly (readonly [number, number])[] = [[13, 5.5], [-9, 4.5], [20, 6.5], [6.5, 4.2], [-16, 5]];
export const WORD_STONE_SPOTS: readonly { x: number; z: number }[] = STONE_OFFSETS.map(([along, out]) => ({ x: creekX(BEND_Z + along) + out, z: BEND_Z + along }));
/**
 * The stepping stones: a line slanting out across the still water at the bend, the first word nearest her bank. The
 * slant keeps every stone in view from where she stands to set one down.
 */
export const STEPPING_STONES: readonly { x: number; z: number }[] = Array.from({ length: WORD_STONE_COUNT }, (_, i) => {
  const z = BEND_Z + 1.2 - i * 0.85;
  return { x: creekX(z) + 2.05 - i * 0.95, z };
});
/** where she stands on the bank to set a stone down: the near end of the line (the engine slides line and stand together clear of boulders) */
export const STEPPING_STAND = { x: creekX(BEND_Z + 1.2) + 3.6, z: BEND_Z + 1.2 };
/** if she has not found a stone in this long, the way to the nearest one is shown */
export const STONE_HINT_SECONDS = 18;
/** after this many words set out of order, the stone with the next word glows on the bank */
export const REFUSALS_BEFORE_GLOW = 2;

export type StoneVerdict = 'set' | 'refused';
/** she holds `stone` out over the stepping stones: the river takes only the next word of its verse */
export const stoneVerdict = (state: StoryState, stone: number): StoneVerdict => (state.stoneInHand === stone && stone === nextWordStone(state.stonesPlaced) ? 'set' : 'refused');

const LAYOUT: WordStoneLayout = { stones: WORD_STONE_SPOTS.map((spot, i) => ({ ...spot, word: RIVER_VERSE.answers[i]! })), places: STEPPING_STONES, stand: STEPPING_STAND };
const stoneZoneId = (stone: number) => `word-stone-${stone}`;
const PLACE_ZONE_ID = 'word-stone-place';

/** the stones still lying on the bank */
export function stonesLeft(state: StoryState): number[] {
  return Array.from({ length: WORD_STONE_COUNT }, (_, i) => i).filter((i) => !state.stonesPlaced.includes(i) && state.stoneInHand !== i);
}

/** the mission is on: the Hollow is revealed and the verse is not yet whole */
export const stonesWanted = (state: StoryState) => state.chapter === 'river' && state.riverBeat === 'hollowRevealed' && !state.verseMended;

export type StoneMission = {
  api: EngineApi;
  state(): StoryState;
  dispatch(event: StoryEvent): boolean;
  /**
   * The verse as it stands, with the word just set down marked (null: none) and the gap that waits for the next word.
   * `held` keeps it up while she carries a word; otherwise it fades after a few seconds.
   */
  showVerse(placed: readonly number[], latest: number | null, held: boolean): void;
  say(text: string, seconds: number): void;
  /** the waypoint may have changed without the story changing (the hint coming due) */
  waypointChanged(): void;
};

export class RiverStones {
  /** where the stones, their stepping stones and her place on the bank came to rest (the engine's answer) */
  private laid: WordStonesLaid = { stones: [...WORD_STONE_SPOTS], places: [...STEPPING_STONES], stand: STEPPING_STAND };
  /** the way to the nearest stone is being shown */
  private hinting = false;
  /** each lift or set-down starts the wait for a hint afresh */
  private search = 0;
  /** words she has held out of order (a reload forgets them) */
  private refusals = 0;
  /** the stone glowing on the bank after two refusals */
  private glowing: number | null = null;

  constructor(private readonly mission: StoneMission) {}

  /** put the stones in the world as the story has them, with no transitions, and offer the next step */
  lay() {
    const { api, state } = this.mission;
    this.laid = api.setWordStones(LAYOUT) ?? this.laid;
    this.refusals = 0;
    this.glowing = null;
    for (const stone of state().stonesPlaced) api.placeWordStone(stone, true);
    this.offer();
  }

  /** where guidance points during the mission: her stone's place while she carries one, else a stone once the hint is due */
  waypoint(): { x: number; z: number } | null {
    const state = this.mission.state();
    if (this.glowing !== null && state.stoneInHand !== this.glowing) return this.laid.stones[this.glowing]!;
    if (state.stoneInHand !== null) return this.laid.stand;
    if (!this.hinting) return null;
    const sage = this.mission.api.whereIsSage();
    const left = stonesLeft(state).map((i) => this.laid.stones[i]!);
    if (!sage) return left[0] ?? null;
    return left.reduce<{ x: number; z: number } | null>((best, p) => (!best || Math.hypot(p.x - sage.x, p.z - sage.z) < Math.hypot(best.x - sage.x, best.z - sage.z) ? p : best), null);
  }

  /** the middle of the line of stepping stones, for the camera */
  get middle(): { x: number; z: number } {
    return this.laid.places[Math.floor(this.laid.places.length / 2)]!;
  }

  /** zones for whatever comes next; nothing once the mission is over */
  private offer() {
    const { api } = this.mission;
    const state = this.mission.state();
    if (!stonesWanted(state)) return;
    const word = (stone: number) => RIVER_VERSE.answers[stone]!;
    // while she carries one she may still trade it for another on the bank; the stepping stones come first
    const place: Zone[] = state.stoneInHand !== null ? [{ id: PLACE_ZONE_ID, ...this.laid.stand, radius: 2.8, prompt: OBJECTIVES.setStone(word(state.stoneInHand)) }] : [];
    const lying: Zone[] = stonesLeft(state).map((i) => ({ id: stoneZoneId(i), ...this.laid.stones[i]!, radius: 1.9, prompt: OBJECTIVES.liftStone(word(i)) }));
    api.setZones([...place, ...lying]);
    api.setWaitingStone(state.stoneInHand !== null ? nextWordStone(state.stonesPlaced) : null);
    void this.hintLater();
  }

  private async hintLater() {
    const search = ++this.search;
    this.hinting = false;
    await this.mission.api.wait(STONE_HINT_SECONDS);
    if (search !== this.search || !stonesWanted(this.mission.state())) return;
    this.hinting = true;
    this.mission.waypointChanged();
  }

  /**
   * Handles E on a stone or at the stepping stones. Returns 'no' for zones that are not the mission's, 'done' when
   * the last word has just been set, and 'yes' otherwise.
   */
  interact(id: string): 'no' | 'yes' | 'done' {
    if (id !== PLACE_ZONE_ID && !id.startsWith('word-stone-')) return 'no';
    const { api, dispatch, state } = this.mission;
    if (id === PLACE_ZONE_ID) {
      const stone = state().stoneInHand;
      if (stone === null) return 'yes';
      if (stoneVerdict(state(), stone) === 'refused') {
        this.refuse(stone);
        return 'yes';
      }
      if (!dispatch({ type: 'WORD_STONE_PLACED', stone })) return 'yes';
      api.placeWordStone(stone);
      if (this.glowing === stone) this.glow(null);
      this.mission.showVerse(state().stonesPlaced, stone, false);
      if (state().stonesPlaced.length === WORD_STONE_COUNT) {
        this.search++;
        api.setZones([]);
        return 'done';
      }
    } else {
      const stone = Number(id.slice('word-stone-'.length));
      if (!dispatch({ type: 'WORD_STONE_LIFTED', stone })) return 'yes';
      // a stone already in her hand goes back to where it lay
      api.liftWordStone(stone);
      this.mission.showVerse(state().stonesPlaced, null, true);
    }
    this.offer();
    this.mission.waypointChanged();
    return 'yes';
  }

  /** the river does not take a word out of its order: the stone stays in her hand, and after two the right one glows */
  private refuse(stone: number) {
    const { api, state } = this.mission;
    api.refuseCarried();
    this.refusals++;
    const next = nextWordStone(state().stonesPlaced);
    this.mission.showVerse(state().stonesPlaced, null, true);
    if (this.refusals >= REFUSALS_BEFORE_GLOW && next !== null) {
      this.glow(next);
      this.mission.say(OBJECTIVES.stoneGlows, 6);
    } else this.mission.say(OBJECTIVES.notYetStone(RIVER_VERSE.answers[stone]!), 6);
    this.mission.waypointChanged();
  }

  private glow(stone: number | null) {
    this.glowing = stone;
    this.mission.api.beckonWordStone(stone);
  }
}
