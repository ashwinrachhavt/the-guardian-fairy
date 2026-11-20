/**
 * Turns story state into the world's behaviour (TECH_SPEC §3). It owns the order and timing of each beat and talks
 * to the engine only through EngineApi, to the player through StoryUi, and to the server through StoryServices.
 */
import { filmsAt, type FilmSlot } from '@/content/films';
import { FOREST_FALLBACK, SAGE_RIVER_MEMORY, type ForestSite } from '@/content/forest';
import { OBJECTIVES } from '@/content/objectives';
import { RIVER_VERSE, TRIALS } from '@/content/trials';
import { CLUES, creekX, DEN, MEADOW_ANIMALS, NOTE_PAGE_SPOTS, SITES, SPOTS } from '@/engine/world/valley/layout';
import { allRestored, ANIMALS, interact, promptFor, type Animal } from './puzzle/voices';
import type { EngineApi, Zone } from './EngineApi';
import { GROVE_HEAL_RADIUS, HEALED, MEADOW_HEAL_RADIUS, PAGE_HEAL_RADIUS, RIVER_HEAL_RADIUS } from './healing';
import { reduce } from './story/reducer';
import { fallbackLine } from './forestVoice';
import { DONATION_BOX_ZONE, interactInShop, restoreEvening, showNextStep, type Evening } from './bookstoreEvening';
import { Arrival, atWatersEdge, WATERS_EDGE } from './arrival';
import { RiverStones, stonesWanted } from './riverStones';
import { GroveTrees } from './groveObjects';
import { NOTE_PAGE_COUNT, POWERS, WORD_STONE_COUNT, type Memory, type Power, type Sense, type StoryEvent, type StoryState } from './story/state';
import { tracesFor } from './listenTraces';
import { Wander } from './wander';

export type JournalEntry = { sense: Sense | null; text: string };
export type StoryUi = {
  /** resolves with what she wrote, or null if she closed the journal without offering */
  openJournal(site: ForestSite): Promise<JournalEntry | null>;
  say(text: string, seconds: number): void;
  /** the one line at the top that says what to do next; null hides it */
  setObjective(text: string | null): void;
  /** shows one of Granny's pages (0..4); `found` is how many she has now; resolves when she puts it away */
  showPage(page: number, found: number): Promise<void>;
  /**
   * The first trial: the river's verse as it stands, with the word-stones set so far (0..4), the one just set (or
   * null) and the gap the next word fills. `held` keeps it up while she carries a word; otherwise it fades.
   */
  showVerse(placed: readonly number[], latest: number | null, held: boolean): void;
  /** a line in large letters at the top for a few seconds (a trial beginning or passed) */
  announce(text: string): void;
  /** the voice Sage carries, shown as words and a picture so it never depends on hearing; null clears it */
  setCarried(voice: Animal | null): void;
  /** fade the whole screen to black (true) or back (false) */
  fade(black: boolean): Promise<void>;
  /** plays the films for one point in the story, in order; resolves at once when there are none */
  playFilms(at: FilmSlot): Promise<void>;
  /**
   * Dawn's screens: Granny's blessing (calls onBlessed when she has spoken), the hidden memory, dedication, credits.
   * Resolves 'wander' if she chose to keep wandering from the credits.
   */
  playEnding(from: 'blessing' | 'memory', onBlessed: () => void): Promise<'wander' | null>;
  /** a short count on screen for a few seconds (free roam: "Mushrooms 7 / 20") */
  tally(text: string): void;
};
export type StoryServices = {
  /** `river` is her river memory, which the den's reply echoes */
  askForest(site: ForestSite, memory: string, sense: Sense | null, river?: string | null): Promise<string>;
  keepMemory(memory: Memory): void;
  save(state: StoryState): void;
};

const RIVER = { x: creekX(SITES.riverBend.z), z: SITES.riverBend.z };
/** anywhere along the water at the bend, either bank: she should not have to find one exact spot */
const BANK: Zone = { id: 'river-bank', x: creekX(RIVER.z + 4), z: RIVER.z + 4, radius: 9, prompt: 'Kneel by the water' };
/** where the embers rise to call her to the water: open bank, in view from where the trail meets the bend */
const BANK_BEACON = { x: creekX(RIVER.z + 8) + 3, z: RIVER.z + 8 };
/** the reveal: how long the camera regards the water while it stills and the colour goes */
const REVEAL_SECONDS = 6.5;
/** the stillness runs up the creek past her first, over this stretch either side of where she stands (m) */
const STILLING = { metres: 40, seconds: 2 };
/** then the colour: a ring of it closes on the bend from this far out (m), over these seconds */
const DRAINING = { fromRadius: 110, seconds: 4 };
/** a level opening: the camera lifts, the mist parts, the chickadee goes through */
const OPENING_SECONDS = 6;
/** how long her words take from the page to the creek bed */
const WORDS_SECONDS = 8;
/** the forest's approved hint for the meadow (specs/AI_FOREST_VOICE.md) */
const CLUE_ZONE = (clue: number): Zone => ({ id: `clue-${clue}`, ...CLUES[clue]!, radius: 3 });
/** if she finds him without reading every sign, the trail still counts as followed */
const DEN_APPROACH: Zone = { id: 'den-approach', x: DEN.x + 2.5, z: DEN.z + 4, radius: 8 };
const DEN_ZONE: Zone = { id: 'den', x: DEN.x + 2.5, z: DEN.z + 4, radius: 4.5, prompt: 'Sit with the keeper' };
/** where Granny appears at dawn: by the water, a little ahead of where Sage stands */
const GRANNY_SPOT = { x: SPOTS.falls!.x + 1.5, z: SPOTS.falls!.z - 6 };
const DAWN_ZONE: Zone = { id: 'dawn', x: SPOTS.falls!.x, z: SPOTS.falls!.z, radius: 7 };
const MEADOW_HINT = 'Each voice wants to go home. Listen to who is missing theirs.';

/**
 * How far up the valley the story has opened (world z; she walks toward −z). Each chapter's place is in reach and the
 * next lies behind mist, so the valley cannot be walked out of order (PRODUCT_SPEC §5.3, soft gating).
 */
export function mistFrontFor(state: StoryState): number | null {
  if (state.chapter === 'river') return SITES.riverBend.z - 38;
  if (state.chapter === 'grove') return SITES.glassGrove.z - SITES.glassGrove.radius - 12;
  if (state.chapter === 'meadow') return SITES.meadow.z - SITES.meadow.radius - 12;
  return null;
}

export class Director {
  private state: StoryState;
  /** the bookstore at closing, as the shop's own steps see it */
  private readonly evening: Evening;
  /** the first trial: the word-stones on the bank and the stepping stones at the bend */
  private readonly stones: RiverStones;
  /** the second trial: the glass trees' riddles and the things on the grove's floor that answer them */
  private readonly grove: GroveTrees;
  /** the beautiful forest before the reveal, and its small joys */
  private readonly arrival: Arrival;
  private busy = false;
  /** the mist wall has been placed once; after that it parts instead of jumping */
  private mistSet = false;
  /** a level is about to open as a moment of its own: the mist waits for `openWay` and does not part on the event */
  private mistHeld = false;
  /** the Listen traces the story has placed, so the next chapter's can replace them */
  private traceIds = new Set<string>();
  /** free roam after the credits (DECISIONS E23) */
  private readonly wander: Wander;
  /** settles once the world is as the save describes */
  private readonly restored: Promise<void>;

  constructor(
    initial: StoryState,
    private readonly api: EngineApi,
    private readonly ui: StoryUi,
    private readonly services: StoryServices,
  ) {
    this.state = initial;
    this.evening = {
      api,
      say: (text, seconds) => ui.say(text, seconds),
      setObjective: (text) => ui.setObjective(text),
      state: () => this.state,
      dispatch: (event) => this.dispatch(event),
    };
    this.stones = new RiverStones({
      api,
      state: () => this.state,
      dispatch: (event) => this.dispatch(event),
      showVerse: (placed, latest, held) => ui.showVerse(placed, latest, held),
      say: (text, seconds) => ui.say(text, seconds),
      waypointChanged: () => api.setWaypoint(this.nextPlace()),
    });
    this.grove = new GroveTrees({
      api,
      state: () => this.state,
      dispatch: (event) => this.dispatch(event),
      say: (text, seconds) => ui.say(text, seconds),
      pageFound: (page) => this.pageFound(page),
      waypointChanged: () => api.setWaypoint(this.nextPlace()),
    });
    this.arrival = new Arrival({ api, state: () => this.state, dispatch: (event) => this.dispatch(event) });
    this.wander = new Wander({ api, state: () => this.state, dispatch: (event) => this.dispatch(event), tally: (text) => ui.tally(text), fade: (black) => ui.fade(black) });
    api.onZoneEntered((id) => void this.entered(id));
    api.onInteract((id) => void this.interacted(id));
    api.onMistTouched(() => ui.say(OBJECTIVES.mist, 6));
    this.restored = this.restore();
  }

  get current(): StoryState {
    return this.state;
  }

  private dispatch(event: StoryEvent) {
    const next = reduce(this.state, event);
    if (next === this.state) return false;
    this.state = next;
    this.services.save(next);
    this.showObjective();
    return true;
  }

  /** where the next step happens, for the waypoint (null when there is nothing to walk to) */
  private nextPlace(): { x: number; z: number } | null {
    const { chapter, riverBeat, pagesFound, keeperBeat, clues } = this.state;
    if (stonesWanted(this.state)) return this.stones.waypoint();
    if (chapter === 'river') return riverBeat === 'arriving' ? WATERS_EDGE : riverBeat === 'hollowRevealed' ? BANK_BEACON : null;
    if (chapter === 'grove') return pagesFound.length === NOTE_PAGE_COUNT ? null : this.grove.waypoint();
    if (chapter === 'meadow') return SITES.meadow;
    if (chapter === 'keeper') return keeperBeat === 'tracking' ? CLUES[clues]! : keeperBeat === 'atDen' ? DEN : null;
    if (chapter === 'dawn') return DAWN_ZONE;
    return null;
  }

  /** what to do next in the valley, from the story alone (the bookstore words its own steps) */
  private showObjective() {
    const { chapter, riverBeat, pagesFound, voices, keeperBeat, stonesPlaced, verseMended } = this.state;
    if (chapter === 'bookstore') return;
    const line =
      chapter === 'river'
        ? riverBeat === 'arriving'
          ? OBJECTIVES.arriving
          : riverBeat === 'hollowRevealed'
            ? verseMended
              ? OBJECTIVES.toTheWater
              : OBJECTIVES.stones(stonesPlaced.length, WORD_STONE_COUNT)
            : null
        : chapter === 'grove'
          ? OBJECTIVES.pages(pagesFound.length, NOTE_PAGE_COUNT)
          : chapter === 'meadow'
            ? voices?.carried
              ? OBJECTIVES.carrying
              : OBJECTIVES.listen
            : chapter === 'keeper'
              ? keeperBeat === 'tracking'
                ? OBJECTIVES.tracking
                : keeperBeat === 'atDen'
                  ? OBJECTIVES.toTheKeeper
                  : null
              : chapter === 'dawn'
                ? OBJECTIVES.dawn
                : null;
    this.ui.setObjective(line);
    this.api.setWaypoint(this.nextPlace());
    if (!this.mistHeld) {
      this.api.setMistFront(mistFrontFor(this.state), this.mistSet ? 9 : 0);
      this.mistSet = true;
    }
    // he is not in the valley's open view until she has tracked him: before that there is only the cliff
    this.api.showKeeper(chapter === 'keeper' || chapter === 'dawn' || chapter === 'end');
    // levitation lifts her higher once the valley is whole (DECISIONS E22); setPowers turns it on when it is hers
    this.api.setLevitationCeiling(chapter === 'dawn' || chapter === 'end' ? 8 : 4);
    this.api.setPowers(this.state.powers);
    this.placeTraces();
  }

  /** what Listen shows in this chapter, from the story: new ones placed, ones no longer wanted taken away */
  private placeTraces() {
    const wanted = tracesFor(this.state);
    const ids = new Set(wanted.map((t) => t.id));
    for (const id of this.traceIds) if (!ids.has(id)) this.api.listen.removeTrace(id);
    for (const t of wanted) if (!this.traceIds.has(t.id)) this.api.listen.addTrace(t.id, t, t.kind);
    this.traceIds = ids;
  }

  /** a trial is behind her and the forest gives its power (DECISIONS E20): light and a chime, no words */
  private earn(power: Power) {
    if (this.dispatch({ type: 'POWER_EARNED', power })) this.api.powerEarned(power);
  }

  /**
   * A level opens (DECISIONS E18): the mist that hid the next place parts while the camera lifts toward it and the
   * chickadee flies through. Call with the mist held since the event that opened the level.
   */
  private async openWay(toward: { x: number; z: number }) {
    this.mistHeld = false;
    await this.api.openWay(toward, mistFrontFor(this.state), OPENING_SECONDS);
  }

  /** put the world in the state a save describes, with no transitions */
  private async restore() {
    const { api } = this;
    const { riverBeat, chapter } = this.state;
    this.showObjective();
    if (chapter === 'bookstore') {
      api.enterPlace('bookstore');
      await restoreEvening(this.evening);
      return;
    }
    if (chapter === 'river' && riverBeat === 'arriving') {
      await api.changeWorld({ hollow: 0, glass: 0, flowFront: HEALED }, 0);
      this.arrival.begin();
      return;
    }
    api.wearBloom(this.state.joys.includes('bloom'));
    // a save resumes at its chapter's place (PRODUCT_SPEC §8.6), not back at the trailhead
    const checkpoint = { river: 'river-bend', grove: 'glass-grove', meadow: 'meadow', keeper: this.state.keeperBeat === 'tracking' ? 'meadow' : 'falls', dawn: 'falls', end: 'falls' } as const;
    api.teleport(checkpoint[chapter]);
    // the word-stones are where the save left them: set ones on their stepping stones, the rest back on the bank
    this.stones.lay();
    // the grove's answers: lying on its floor, or given to their trees
    this.grove.lay();
    if (chapter === 'river' && riverBeat === 'hollowRevealed') {
      await api.blendLight('overcast', 0);
      await api.changeWorld({ hollow: 1, glass: 1, flowFront: -HEALED }, 0);
      // a reload as the last word landed: the verse is whole
      if (this.state.stonesPlaced.length === WORD_STONE_COUNT) this.dispatch({ type: 'VERSE_MENDED' });
      if (this.state.verseMended) api.setZones([BANK]);
      return;
    }
    // the river is healed; a reload during the healing lands here and finishes it quietly
    await api.blendLight(this.state.chapter === 'grove' || this.state.chapter === 'river' ? 'morning' : 'golden', 0);
    await api.changeWorld({ hollow: 1, glass: 1, flowFront: HEALED, heal: { river: RIVER_HEAL_RADIUS } }, 0);
    this.dispatch({ type: 'RIVER_HEALED' });
    // she wears the guardian's clothes only once the three trials are behind her
    this.dispatch({ type: 'TRANSFORMED' });
    if (this.state.outfit === 'fairy') api.wear('fairy');
    // a reload between a trial and its gift: the power is simply hers
    for (const power of POWERS) this.dispatch({ type: 'POWER_EARNED', power });
    const pages = Object.fromEntries(this.state.pagesFound.map((p) => [`page${p}`, PAGE_HEAL_RADIUS]));
    if (this.state.chapter === 'grove') {
      await api.changeWorld({ heal: pages }, 0);
      this.enterGrove();
      return;
    }
    // the grove is whole again
    await api.changeWorld({ glass: 0, heal: { ...pages, grove: GROVE_HEAL_RADIUS } }, 0);
    if (this.state.chapter === 'meadow') {
      this.enterMeadow();
      return;
    }
    await api.changeWorld({ heal: { meadow: MEADOW_HEAL_RADIUS } }, 0);
    if (this.state.chapter === 'keeper') {
      await api.blendLight('night', 0);
      this.enterKeeper();
      return;
    }
    // the memories are free: the whole valley is alive, and it is dawn
    await api.changeWorld({ hollow: 0, heal: { valley: HEALED } }, 0);
    await api.blendLight('dawn', 0);
    api.setHoardLit(false);
    api.keeperPose('open');
    api.setGuide(GRANNY_SPOT);
    if (this.state.chapter === 'dawn') api.setZones([DAWN_ZONE]);
    else api.setZones([]);
    if (this.state.wander.wandering) await this.enterWander();
  }

  /**
   * Free roam (DECISIONS E23): from the credits, or the title menu once the story is finished. The healed valley in
   * morning light, every power, no mist and nothing asked of her; what is hidden is laid out.
   */
  async keepWandering() {
    await this.restored;
    if (this.state.chapter !== 'end') return;
    const first = this.dispatch({ type: 'WANDER_BEGAN' });
    if (!first && !this.state.wander.wandering) return;
    await this.ui.fade(true);
    await this.enterWander();
    await this.ui.fade(false);
  }

  private async enterWander() {
    const { api } = this;
    await api.blendLight('morning', 0);
    api.setGuide(null);
    api.setTracks([]);
    api.setLantern(false);
    api.setFireflies(false);
    this.wander.lay();
    api.setZones(this.wander.zones());
    this.showObjective();
  }

  /** Chapter 4: night, lantern, the next sign of his passing, then the den */
  private enterKeeper() {
    const { api } = this;
    api.setLantern(true);
    api.setFireflies(true);
    api.setTracks([...CLUES]);
    api.setGuide(null);
    api.setHoardLit(true);
    if (this.state.keeperBeat === 'tracking') {
      api.setZones([CLUE_ZONE(this.state.clues), DEN_APPROACH]);
      api.setLanternTarget(CLUES[this.state.clues]!);
      return;
    }
    api.keeperPose('turned');
    api.setLanternTarget(DEN);
    api.setZones([DEN_ZONE]);
  }

  private async sitWithKeeper() {
    if (this.busy || !this.dispatch({ type: 'DEN_JOURNAL_OPENED' })) return;
    const { api, ui, services } = this;
    this.busy = true;
    api.setControl(false);
    try {
      const entry = await ui.openJournal('den');
      if (!entry || !entry.text.trim()) {
        this.dispatch({ type: 'DEN_JOURNAL_CLOSED' });
        return;
      }
      const text = entry.text.trim();
      // the forest gives back an image from what she offered the river this morning
      const river = this.state.memories.find((m) => m.site === 'river')?.text ?? null;
      const reply = await services.askForest('den', text, null, river).catch(() => fallbackLine('den', river));
      const memory: Memory = { site: 'den', sense: null, text, reply, at: new Date().toISOString() };
      if (!this.dispatch({ type: 'DEN_MEMORY_OFFERED', memory })) return;
      services.keepMemory(memory);
      api.setZones([]);
      // her words go to him; the forest speaks for her; he opens his hands
      api.lightTo(DEN, 4);
      await api.wait(3);
      ui.say(reply, 9);
      await api.wait(2.5);
      api.keeperPose('open');
      api.motif('whole');
      await api.wait(1.5);
      await Promise.all([api.releaseMemories(9), api.changeWorld({ hollow: 0, heal: { valley: HEALED } }, 10), api.blendLight('dawn', 12), api.regard({ x: DEN.x, z: DEN.z + 6, height: 5 }, 11)]);
      api.setLantern(false);
      api.setFireflies(false);
      api.feeBee();
      this.dispatch({ type: 'MEMORIES_RELEASED' });
      api.setGuide(GRANNY_SPOT);
      api.setZones([DAWN_ZONE]);
    } finally {
      this.busy = false;
      api.setControl(true);
    }
  }

  /** Dawn: Granny as petals and light, her blessing, then what the river gives back */
  private async dawn() {
    if (this.busy || this.state.chapter !== 'dawn') return;
    const { api, ui } = this;
    this.busy = true;
    api.setControl(false);
    api.setZones([]);
    try {
      if (!this.state.blessed) api.grannyAppear(GRANNY_SPOT, 600);
      await api.wait(this.state.blessed ? 0 : 3);
      const choice = await ui.playEnding(this.state.blessed ? 'memory' : 'blessing', () => {
        this.dispatch({ type: 'GRANNY_BLESSED' });
        api.motif('whole');
        api.grannyAppear(GRANNY_SPOT, 4);
        api.feeBee();
      });
      this.dispatch({ type: 'STORY_ENDED' });
      if (choice === 'wander') {
        this.busy = false;
        await this.keepWandering();
      }
    } finally {
      this.busy = false;
      api.setControl(true);
    }
  }

  /** Chapter 3: one zone per animal, worded by what she can do there */
  private enterMeadow() {
    const puzzle = this.state.voices;
    if (!puzzle) return;
    this.api.setZones(ANIMALS.map((a) => ({ id: `animal-${a}`, ...MEADOW_ANIMALS[a], radius: 3.4, prompt: promptFor(puzzle, a) })));
    this.api.setCarrying(puzzle.carried !== null);
    this.ui.setCarried(puzzle.carried);
    // the chickadee waits in the meadow until a hint sends it to an animal
    this.api.setGuide(SITES.meadow);
  }

  private async meet(animal: Animal) {
    const before = this.state.voices;
    if (this.busy || this.state.chapter !== 'meadow' || !before) return;
    const { api, ui } = this;
    const { action } = interact(before, animal);
    this.dispatch({ type: 'ANIMAL_MET', animal });
    this.busy = true;
    try {
      if (action.kind !== 'restore') api.playVoice(action.voice);
      if (action.kind === 'take' || action.kind === 'listen') api.animalReact(animal, 'call');
      if (action.kind === 'refuse') {
        api.animalReact(animal, 'confused');
        if (action.hint) {
          ui.say(MEADOW_HINT, 6);
          api.setGuide(MEADOW_ANIMALS[action.hint]);
        }
      }
      if (action.kind === 'restore') {
        api.animalReact(animal, 'happy');
        api.setGuide(SITES.meadow);
        await api.wait(0.5);
        // it answers in its own voice at last
        api.playVoice(animal);
      }
      this.enterMeadow();
      await api.wait(0.9);
      if (this.state.voices && allRestored(this.state.voices)) await this.healMeadow();
    } finally {
      this.busy = false;
    }
  }

  private async healMeadow() {
    const { api } = this;
    api.setZones([]);
    for (const a of ANIMALS) {
      api.animalReact(a, 'happy');
      api.playVoice(a);
      await api.wait(0.7);
    }
    api.feeBee();
    api.motif('partial');
    await Promise.all([api.changeWorld({ heal: { meadow: MEADOW_HEAL_RADIUS } }, 7), api.blendLight('golden', 5)]);
    // the rest of the valley opens once the forest has changed her, as a moment of its own
    this.mistHeld = true;
    this.dispatch({ type: 'MEADOW_HEALED' });
    this.ui.announce(TRIALS.passed[2]);
    try {
      await this.nameHer();
    } finally {
      // whatever happened to the film or the moment, the mist never stays shut on an open level
      this.partHeldMist();
    }
    await api.blendLight('night', 8);
    this.enterKeeper();
  }

  /** if a level's opening did not get to part the mist, it parts now, plainly */
  private partHeldMist() {
    if (!this.mistHeld) return;
    this.mistHeld = false;
    this.api.setMistFront(mistFrontFor(this.state), 9);
  }

  /** the forest names her and changes her, and the rest of the valley opens */
  private async nameHer() {
    const { api } = this;
    await api.wait(3);
    // three trials passed: the forest gathers around her (a film, when the author has made one), names her, and we
    // watch it change her
    if (filmsAt('naming').length) {
      await this.ui.fade(true);
      await this.ui.playFilms('naming');
      void this.ui.fade(false);
    }
    this.ui.say(TRIALS.chosen, 10);
    api.motif('whole');
    await api.transform(11);
    this.dispatch({ type: 'TRANSFORMED' });
    this.earn('levitate');
    api.feeBee();
    await api.wait(1.5);
    // the day goes, and the last of the mist with it: whatever took the memories is still up the valley
    await Promise.all([api.blendLight('dusk', 6), this.openWay(CLUES[0]!)]);
  }

  /** Granny's book ends the evening: the films, then the trailhead */
  private async findGrannyBook() {
    if (this.busy || !this.dispatch({ type: 'GRANNY_BOOK_FOUND' })) return;
    const { api, ui } = this;
    this.busy = true;
    api.setControl(false);
    showNextStep(this.evening);
    try {
      await api.wait(1.2);
      await ui.fade(true);
      await ui.playFilms('opening');
      api.enterPlace('forest');
      await api.blendLight('morning', 0);
      await api.changeWorld({ hollow: 0, glass: 0, flowFront: HEALED }, 0);
      void ui.fade(false);
      await api.playShot('R3');
      this.arrival.begin();
    } finally {
      this.busy = false;
      api.setControl(true);
    }
  }

  /** Chapter 2: the trees still asking glow faintly, with the chickadee leading to the nearest one */
  private enterGrove() {
    const left = Array.from({ length: NOTE_PAGE_COUNT }, (_, i) => i).filter((p) => !this.state.pagesFound.includes(p));
    this.api.setMarkers(left.map((p) => ({ id: `page-${p}`, ...NOTE_PAGE_SPOTS[p]! })));
    this.api.setGuide(left.length ? NOTE_PAGE_SPOTS[left[0]!]! : SITES.meadow);
    this.grove.offer();
  }

  /** the second trial: a glass tree has taken the right thing from her and gives up its page */
  private async pageFound(page: number) {
    const { api, ui } = this;
    this.busy = true;
    api.setControl(false);
    try {
      api.removeMarker(`page-${page}`);
      this.enterGrove();
      // glass gives way around the page while she reads
      const thaw = api.changeWorld({ heal: { [`page${page}`]: PAGE_HEAL_RADIUS } }, 4);
      await ui.showPage(page, this.state.pagesFound.length);
      await thaw;
      if (this.state.pagesFound.length === NOTE_PAGE_COUNT) await this.healGrove();
    } finally {
      this.busy = false;
      api.setControl(true);
    }
  }

  private async healGrove() {
    const { api } = this;
    api.feeBee();
    api.motif('partial');
    await Promise.all([api.changeWorld({ glass: 0, heal: { grove: GROVE_HEAL_RADIUS } }, 7), api.blendLight('golden', 7), api.regard({ x: SITES.glassGrove.x, z: SITES.glassGrove.z, height: 6 }, 7)]);
    this.mistHeld = true;
    this.dispatch({ type: 'GROVE_HEALED' });
    this.ui.announce(TRIALS.passed[1]);
    this.earn('orb');
    await this.openWay(SITES.meadow);
    this.enterMeadow();
  }

  private async entered(id: string) {
    if (id === DAWN_ZONE.id) return this.dawn();
    if (id === DEN_APPROACH.id) {
      while (this.state.keeperBeat === 'tracking' && this.dispatch({ type: 'CLUE_FOUND', clue: this.state.clues })) continue;
      this.enterKeeper();
      return;
    }
    if (id.startsWith('clue-')) {
      if (!this.dispatch({ type: 'CLUE_FOUND', clue: Number(id.slice(5)) })) return;
      // a low knock somewhere ahead answers each sign she finds
      this.api.playVoice('deer');
      this.enterKeeper();
      return;
    }
    if (this.grove.entered(id)) return;
    if (atWatersEdge(id)) return this.reveal();
  }

  /**
   * The Hollowing is revealed (PRODUCT_SPEC §5.4): she has come to the water's edge and is looking at the creek. The
   * camera regards the water while it stops, then the colour goes, and the first trial is asked of her.
   */
  private async reveal() {
    if (this.busy || !this.dispatch({ type: 'ILLUSION_BROKEN' })) return;
    const { api, ui } = this;
    this.busy = true;
    api.setControl(false);
    api.setZones([]);
    this.arrival.end();
    try {
      // the water nearest her, wherever along the bend she reached it
      const z = api.whereIsSage()?.z ?? RIVER.z;
      api.motif('broken');
      await Promise.all([api.regard({ x: creekX(z), z, height: 0.2 }, REVEAL_SECONDS), this.forget(z)]);
      // the river's lost words were lying here all along, under the beauty
      this.stones.lay();
      // the first trial: she listens well enough to give the river back its own words, then offers her own
      ui.announce(TRIALS.names[0]);
      ui.say(RIVER_VERSE.ask, 8);
    } finally {
      this.busy = false;
      api.setControl(true);
    }
  }

  /**
   * The beauty was never real. Motion goes first: a stillness runs up the creek past her. Then colour: the Hollow is
   * the whole valley at once, held back by a ring of the old beauty that closes on the bend and is gone.
   */
  private async forget(z: number) {
    const { api } = this;
    await api.changeWorld({ flowFront: z + STILLING.metres }, 0);
    await api.changeWorld({ flowFront: z - STILLING.metres }, STILLING.seconds);
    await api.changeWorld({ hollow: 1, glass: 1, flowFront: -HEALED, heal: { river: DRAINING.fromRadius } }, 0);
    await Promise.all([api.changeWorld({ heal: { river: 0 } }, DRAINING.seconds), api.blendLight('overcast', DRAINING.seconds)]);
  }

  /** the last word is on its stone: the camera looks along the line while the verse stands whole, then the water waits */
  private async verseWhole() {
    const { api } = this;
    this.busy = true;
    try {
      await api.wait(1.2);
      await api.regard({ ...this.stones.middle, height: 0.3 }, 5);
      this.dispatch({ type: 'VERSE_MENDED' });
      api.setZones([BANK]);
    } finally {
      this.busy = false;
    }
  }

  private async interacted(id: string) {
    if (await this.wander.interact(id)) return;
    if (interactInShop(this.evening, id)) return;
    if (!this.busy && (await this.arrival.interact(id))) return;
    if (id === DONATION_BOX_ZONE.id) return this.findGrannyBook();
    const stones = this.busy ? 'no' : this.stones.interact(id);
    if (stones === 'done') return this.verseWhole();
    if (stones === 'yes') return;
    if (id.startsWith('page-') || id.startsWith('grove-')) {
      if (!this.busy) await this.grove.interact(id);
      return;
    }
    if (id.startsWith('animal-')) return this.meet(id.slice(7) as Animal);
    if (id === DEN_ZONE.id) return this.sitWithKeeper();
    if (id !== BANK.id || this.busy || this.state.chapter !== 'river' || this.state.riverBeat !== 'hollowRevealed' || !this.state.verseMended) return;
    const { api, ui, services } = this;
    this.busy = true;
    api.setControl(false);
    try {
      if (!this.dispatch({ type: 'JOURNAL_OPENED' })) return;
      const entry = await ui.openJournal('river');
      if (!entry) {
        this.dispatch({ type: 'JOURNAL_CLOSED' });
        return;
      }
      const text = entry.text.trim() || SAGE_RIVER_MEMORY.text;
      const reply = await services.askForest('river', text, entry.sense).catch(() => FOREST_FALLBACK.river);
      const memory: Memory = { site: 'river', sense: entry.sense, text, reply, at: new Date().toISOString() };
      if (!this.dispatch({ type: 'RIVER_MEMORY_OFFERED', memory })) return;
      services.keepMemory(memory);
      api.setZones([]);
      await this.healRiver(text, reply);
    } finally {
      this.busy = false;
      api.setControl(true);
    }
  }

  private async healRiver(text: string, reply: string) {
    const { api, ui } = this;
    // her words, the ones she wrote, go to the water; a few motes of light follow them down
    api.wordsTo(text, RIVER, WORDS_SECONDS);
    await api.wait(WORDS_SECONDS - 3);
    api.lightTo(RIVER, 3);
    await api.wait(3);
    // colour first, then motion, then sound: the flow starts upstream of the bend and runs down past her
    await api.changeWorld({ flowFront: RIVER.z - 70 }, 0);
    ui.say(reply, 9);
    await Promise.all([api.changeWorld({ flowFront: HEALED, heal: { river: RIVER_HEAL_RADIUS } }, 9), api.blendLight('morning', 9), api.regard({ x: RIVER.x, z: RIVER.z - 8, height: 0.5 }, 9)]);
    api.feeBee();
    api.motif('partial');
    this.mistHeld = true;
    this.dispatch({ type: 'RIVER_HEALED' });
    ui.announce(TRIALS.passed[0]);
    this.earn('listen');
    await api.wait(1.5);
    await this.openWay(SITES.glassGrove);
    this.grove.lay();
    this.enterGrove();
    // the second trial: the glass trees give up their pages only to one who knows the forest
    ui.announce(TRIALS.names[1]);
  }
}
