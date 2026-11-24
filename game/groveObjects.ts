/**
 * The second trial in the world (DECISIONS E17): each glass tree asks its riddle, and she answers by bringing the right
 * thing from the forest floor. The five things are hidden across the valley; she carries one at a time to a tree; the right one
 * makes the tree give up its page, and a wrong one is gently refused and stays in her hand. The Director owns what a
 * found page does (the thaw, Granny's page, the grove healing).
 */
import { OBJECTIVES } from '@/content/objectives';
import { GROVE_RIDDLES, RIDDLE_TEXT } from '@/content/trials';
import type { GroveObjectKind } from '@/engine/fx/GroveObjects';
import { GROVE_HIDES, GROVE_HIDE_SOUTH_LIMIT, NOTE_PAGE_SPOTS, SITES } from '@/engine/world/valley/layout';
import type { EngineApi, Zone } from './EngineApi';
import { NOTE_PAGE_COUNT, type StoryEvent, type StoryState } from './story/state';

/**
 * What answers each tree's riddle (by page 0..4): the river's riddle a river stone, the tree's an acorn, the echo's a
 * feather (a bird's voice, lent back), the footsteps' a fern frond (the trail's own edge), the memory's a bloom.
 */
export const GROVE_ANSWERS: readonly GroveObjectKind[] = ['stone', 'acorn', 'feather', 'frond', 'bloom'];
/** after this many wrong things offered to one tree, the right one glows */
export const REFUSALS_BEFORE_GLOW = 2;
/**
 * this long after she first heard a tree's riddle with nothing right brought, the tree says where to look. Soon: the
 * answers lie the valley's length away, so the place is the clue she sets out with, not a rescue
 */
export const WHERE_HINT_SECONDS = 20;
/**
 * and this long after, the answer itself glows and guidance points to it (never stuck, SCOPE_PLAN §2.3). Long enough
 * to walk to the farthest hiding place and search it (150 m is about a minute at a walk) before the hunt is given away
 */
export const RIDDLE_HINT_SECONDS = 240;
/** while another tree's answer is glowing, a riddle's own turn to glow waits and looks again this often */
const GLOW_RETRY_SECONDS = 5;

/** how many wrong things each tree (by page) has refused so far */
export type GroveTries = Readonly<Record<number, number>>;
export type GroveOffer = { verdict: 'accept'; tries: GroveTries } | { verdict: 'refuse'; tries: GroveTries; glow: GroveObjectKind | null };

/** she holds `object` out to the tree by `page`: it takes the right one, refuses any other, and after two refusals shows her the right one */
export function offerToTree(tries: GroveTries, page: number, object: GroveObjectKind): GroveOffer {
  if (GROVE_ANSWERS[page] === object) return { verdict: 'accept', tries };
  const refused = (tries[page] ?? 0) + 1;
  return { verdict: 'refuse', tries: { ...tries, [page]: refused }, glow: refused >= REFUSALS_BEFORE_GLOW ? GROVE_ANSWERS[page]! : null };
}

/** the things still lying in the grove: not given to a tree already, and not the one in her hand */
export function objectsLying(pagesFound: readonly number[], carried: GroveObjectKind | null): GroveObjectKind[] {
  return GROVE_ANSWERS.filter((kind, page) => !pagesFound.includes(page) && kind !== carried);
}

/** the trees still asking (their pages not yet given up) */
export const treesAsking = (pagesFound: readonly number[]) => Array.from({ length: NOTE_PAGE_COUNT }, (_, i) => i).filter((p) => !pagesFound.includes(p));

/** where a given answer rests: at the foot of its tree, a step toward the grove's middle */
export function givenSpot(page: number): { x: number; z: number } {
  const tree = NOTE_PAGE_SPOTS[page]!;
  const dx = SITES.glassGrove.x - tree.x;
  const dz = SITES.glassGrove.z - tree.z;
  const d = Math.max(Math.hypot(dx, dz), 1e-6);
  return { x: tree.x + (dx / d) * 0.9, z: tree.z + (dz / d) * 0.9 };
}

export const OBJECT_NAMES: Readonly<Record<GroveObjectKind, string>> = { feather: 'feather', acorn: 'acorn', frond: 'fern frond', stone: 'river stone', bloom: 'bloom' };
const objectZoneId = (kind: GroveObjectKind) => `grove-${kind}`;
const treeZoneId = (page: number) => `page-${page}`;
const askZoneId = (page: number) => `tree-ask-${page}`;
/** Listen shows a faint trace under each thing still lying on the grove floor (SCOPE_PLAN §4) */
const traceId = (kind: GroveObjectKind) => `grove-${kind}`;
const RIDDLE_SECONDS = 11;
const WHERE_SECONDS = 11;

export type GroveMission = {
  api: EngineApi;
  state(): StoryState;
  dispatch(event: StoryEvent): boolean;
  say(text: string, seconds: number): void;
  /** the tree by `page` has taken its answer and given up its page (PAGE_FOUND is dispatched) */
  pageFound(page: number): Promise<void>;
  /** the waypoint may have changed without the story changing */
  waypointChanged(): void;
};

export class GroveTrees {
  /** the thing in her hand (not story state: a reload puts it back where it lay) */
  private carried: GroveObjectKind | null = null;
  private tries: GroveTries = {};
  /** the right thing glowing for her after two refusals, and the tree it is for */
  private glowing: { kind: GroveObjectKind; page: number } | null = null;
  /** the last tree whose riddle she heard */
  private listened: number | null = null;
  /** trees whose riddle she has heard (each starts its own wait for a hint once) */
  private readonly heard = new Set<number>();
  /** where each came to rest on the ground (the engine's answer) */
  private lying: Partial<Record<GroveObjectKind, { x: number; z: number }>> = {};

  constructor(private readonly mission: GroveMission) {}

  get carrying(): GroveObjectKind | null {
    return this.carried;
  }

  /** put the things in the grove as the story has them: answered ones at their trees, the rest lying; none before the grove opens */
  lay() {
    const { api, state } = this.mission;
    const { chapter } = state();
    this.carried = null;
    if (this.glowing) this.stopShowing();
    if (chapter === 'bookstore' || chapter === 'river') {
      api.setGroveObjects(null);
      return;
    }
    if (chapter !== 'grove') this.traces([]);
    // once the grove is healed every tree has had its answer
    const pagesFound = chapter === 'grove' ? state().pagesFound : treesAsking([]);
    const laid = api.setGroveObjects({
      lying: objectsLying(pagesFound, null).map((kind) => ({ kind, ...GROVE_HIDES[kind] })),
      southLimit: GROVE_HIDE_SOUTH_LIMIT,
      given: pagesFound.map((page) => ({ kind: GROVE_ANSWERS[page]!, ...givenSpot(page) })),
    });
    for (const p of laid ?? []) this.lying[p.kind] = { x: p.x, z: p.z };
    this.traces(objectsLying(pagesFound, null));
    this.offer();
  }

  /** the Listen traces: exactly one under each of `lying`, where it rests */
  private traces(lying: readonly GroveObjectKind[]) {
    const { api } = this.mission;
    for (const kind of GROVE_ANSWERS) {
      const at = this.lying[kind];
      if (lying.includes(kind) && at) api.listen.addTrace(traceId(kind), at, 'grove');
      else api.listen.removeTrace(traceId(kind));
    }
  }

  /** zones for what she can do now: trees to listen to or offer to, things to pick up (or swap for) */
  offer() {
    const { api, state } = this.mission;
    if (state().chapter !== 'grove') return;
    const { pagesFound } = state();
    const held = this.carried;
    const asking = treesAsking(pagesFound);
    const trees: Zone[] = asking.map((p) => ({ id: treeZoneId(p), ...NOTE_PAGE_SPOTS[p]!, radius: 2.3, prompt: held ? OBJECTIVES.offerObject(OBJECT_NAMES[held]) : OBJECTIVES.listenTree }));
    const near: Zone[] = asking.map((p) => ({ id: askZoneId(p), ...NOTE_PAGE_SPOTS[p]!, radius: 4.5 }));
    const things: Zone[] = objectsLying(pagesFound, held).map((kind) => ({ id: objectZoneId(kind), ...this.lying[kind]!, radius: 1.5, prompt: OBJECTIVES.liftObject(OBJECT_NAMES[kind]) }));
    api.setZones([...trees, ...things, ...near]);
  }

  /** where guidance points: the right thing once it glows, else the tree she last listened to while she carries something */
  waypoint(): { x: number; z: number } | null {
    const asking = treesAsking(this.mission.state().pagesFound);
    if (this.glowing) return this.carried === this.glowing.kind ? NOTE_PAGE_SPOTS[this.glowing.page]! : (this.lying[this.glowing.kind] ?? null);
    if (this.carried !== null && this.listened !== null && asking.includes(this.listened)) return NOTE_PAGE_SPOTS[this.listened]!;
    const next = asking[0];
    return next === undefined ? null : NOTE_PAGE_SPOTS[next]!;
  }

  /** walking up to a tree: it asks its riddle (once per approach) */
  entered(id: string): boolean {
    if (!id.startsWith('tree-ask-')) return false;
    const page = Number(id.slice('tree-ask-'.length));
    if (this.mission.state().chapter === 'grove' && !this.mission.state().pagesFound.includes(page)) this.ask(page);
    return true;
  }

  /** `again`: she asks a tree she has already heard, so it says where to look */
  private ask(page: number, again = false) {
    const riddle = GROVE_RIDDLES[page];
    if (!riddle) return;
    this.listened = page;
    if (again && this.heard.has(page)) this.mission.say(riddle.where, WHERE_SECONDS);
    else this.mission.say(`${RIDDLE_TEXT.heading}: “${riddle.ask}”`, RIDDLE_SECONDS);
    this.mission.waypointChanged();
    if (!this.heard.has(page)) {
      this.heard.add(page);
      void this.hintLater(page);
    }
  }

  /** never stuck: a riddle left unanswered a long while shows her its answer */
  private async hintLater(page: number) {
    const unanswered = () => this.mission.state().chapter === 'grove' && !this.mission.state().pagesFound.includes(page);
    await this.mission.api.wait(WHERE_HINT_SECONDS);
    // not while she already carries its answer back, and not over another tree's words
    if (unanswered() && this.listened === page && this.carried !== GROVE_ANSWERS[page]) this.mission.say(GROVE_RIDDLES[page]!.where, WHERE_SECONDS);
    await this.mission.api.wait(RIDDLE_HINT_SECONDS - WHERE_HINT_SECONDS);
    // one answer glows at a time: this one takes its turn when the other has been found
    while (unanswered() && this.glowing) await this.mission.api.wait(GLOW_RETRY_SECONDS);
    if (unanswered()) this.showAnswer(page);
  }

  private showAnswer(page: number) {
    const kind = GROVE_ANSWERS[page]!;
    this.glowing = { kind, page };
    this.mission.api.beckonGroveObject(kind);
    // embers keep rising from it, so it calls from across the grove
    const at = this.lying[kind];
    if (at) this.mission.api.setSparkles([{ ...at, height: 0.15, color: 'ember' }]);
    this.mission.waypointChanged();
  }

  private stopShowing() {
    this.glowing = null;
    this.mission.api.beckonGroveObject(null);
    this.mission.api.setSparkles([]);
  }

  /** E on a tree or a thing; false for zones that are not the grove's */
  async interact(id: string): Promise<boolean> {
    const { api, state } = this.mission;
    if (state().chapter !== 'grove') return false;
    if (id.startsWith('grove-')) {
      const kind = id.slice('grove-'.length) as GroveObjectKind;
      if (!GROVE_ANSWERS.includes(kind) || !objectsLying(state().pagesFound, this.carried).includes(kind)) return true;
      // lifting another puts the one in her hand back where it lay
      api.liftGroveObject(kind);
      this.carried = kind;
      this.traces(objectsLying(state().pagesFound, kind));
      // the embers stay where the answer lay only while it lies there
      if (this.glowing) api.setSparkles(this.glowing.kind === kind ? [] : [{ ...this.lying[this.glowing.kind]!, height: 0.15, color: 'ember' }]);
      this.offer();
      this.mission.waypointChanged();
      return true;
    }
    if (!id.startsWith('page-')) return false;
    const page = Number(id.slice('page-'.length));
    if (state().pagesFound.includes(page)) return true;
    if (this.carried === null) {
      this.ask(page, true);
      return true;
    }
    const held = this.carried;
    const result = offerToTree(this.tries, page, held);
    this.tries = result.tries;
    this.listened = page;
    if (result.verdict === 'refuse') {
      api.refuseCarried();
      this.mission.say(RIDDLE_TEXT.wrong, 4);
      if (result.glow) this.showAnswer(page);
      else this.mission.waypointChanged();
      return true;
    }
    if (!this.mission.dispatch({ type: 'PAGE_FOUND', page })) return true;
    api.giveGroveObject(held, givenSpot(page));
    this.carried = null;
    if (this.glowing?.kind === held) this.stopShowing();
    this.offer();
    await this.mission.pageFound(page);
    return true;
  }
}
