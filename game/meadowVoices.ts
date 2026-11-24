/**
 * The third trial in the world (SCOPE_PLAN §4, DECISIONS E20): the animals hold one another's voices, each wrong voice
 * a small wisp of light floating over the animal that holds it. Listen shows a faint thread of ember light from each
 * wisp toward the animal it belongs to. She catches a wisp (E at its animal) and sends it home with an ember orb: the
 * voice rides the orb to whatever animal it hits. The right one takes its voice back and lets go of the wrong one it
 * held, which comes to her; a wrong one is comically confused and the voice comes back to her, no penalty. The voice
 * puzzle's rules stay in puzzle/voices.ts and its state in the story (ANIMAL_MET); the Director owns the healing.
 */
import { MEADOW_HUNT } from '@/content/meadow';
import { OBJECTIVES } from '@/content/objectives';
import { ANIMALS_WANDERED, SITES } from '@/engine/world/valley/layout';
import type { EngineApi, OrbHit, Zone } from './EngineApi';
import { HintClock, type HintStage } from './hints';
import type { TracePlan } from './listenTraces';
import { allRestored, ANIMALS, initialVoices, interact, isRestored, type Animal, type VoiceAction, type VoicePuzzle } from './puzzle/voices';
import type { StoryEvent, StoryState } from './story/state';

/** a voice only ever leaves the animal that held it at the start, so that animal is where its wisp floats and its thread begins */
export function voiceOrigin(voice: Animal): Animal {
  const start = initialVoices().holding;
  return ANIMALS.find((a) => start[a] === voice)!;
}

/**
 * how far along the way home each piece of a thread lies (m from the animal holding the voice): close enough together
 * to read as one strand, and enough to point, not to arrive
 */
export const THREAD_MARKS = [0.9, 1.35, 1.8, 2.25, 2.7, 3.15, 3.6, 4.05, 4.5] as const;
/** a thread comes up out of the wisp, is brightest near it, and thins to nothing well short of the owner */
export const threadFade = (along: number) => Math.min(1, (along - 0.6) / 0.6) * Math.pow(Math.max(0, (4.95 - along) / 4.05), 1.3);
export const threadId = (voice: Animal, mark: number) => `thread-${voice}-${mark}`;

/** the voices not yet home, by the animal they belong to */
const unsettled = (p: VoicePuzzle): Animal[] => ANIMALS.filter((owner) => !isRestored(p, owner));

/**
 * What Listen shows in the meadow: for each voice still away from home, a short thread of light low over the ground from
 * the animal it was taken from toward its owner. It points the way and fades out long before it reaches the answer.
 */
export function voiceThreads(p: VoicePuzzle): TracePlan[] {
  return unsettled(p).flatMap((voice) => {
    const from = ANIMALS_WANDERED[voiceOrigin(voice)];
    const to = ANIMALS_WANDERED[voice];
    const d = Math.hypot(to.x - from.x, to.z - from.z);
    const yaw = Math.atan2(to.x - from.x, to.z - from.z);
    return THREAD_MARKS.map((along, k) => ({
      id: threadId(voice, k),
      x: from.x + ((to.x - from.x) / d) * along,
      z: from.z + ((to.z - from.z) / d) * along,
      kind: 'thread' as const,
      thread: { yaw, fade: threadFade(along) },
    }));
  });
}

/** the wisps floating in the meadow: one over each animal still holding a wrong voice */
export function wispsFloating(p: VoicePuzzle): { animal: Animal; voice: Animal }[] {
  return ANIMALS.flatMap((animal) => {
    const voice = p.holding[animal];
    return voice !== null && voice !== animal ? [{ animal, voice }] : [];
  });
}

export type SendResult = { puzzle: VoicePuzzle; action: VoiceAction | { kind: 'none' } | { kind: 'home'; animal: Animal } };

/**
 * An orb carrying her voice hits `animal`: the owner takes it back, any other animal still waiting is confused (a
 * miss), and one already home simply calls. With no voice in her hands an orb carries nothing.
 */
export function sendVoice(p: VoicePuzzle, animal: Animal): SendResult {
  if (p.carried === null) return { puzzle: p, action: { kind: 'none' } };
  if (isRestored(p, animal)) return { puzzle: p, action: { kind: 'home', animal } };
  return interact(p, animal);
}

/** E at an animal: she catches its wrong voice when her hands are empty; otherwise she only hears what it has now */
export function catchVoice(p: VoicePuzzle, animal: Animal): 'catch' | 'hear' {
  const held = p.holding[animal];
  return p.carried === null && held !== null && held !== animal ? 'catch' : 'hear';
}

/** what the help points to: the owner of the voice in her hands, else the next animal with a wisp to catch */
export function meadowAnswer(p: VoicePuzzle): Animal | null {
  if (p.carried !== null) return p.carried;
  return wispsFloating(p)[0]?.animal ?? null;
}

/** the forest's approved hint for the meadow (specs/AI_FOREST_VOICE.md), said when the right animal starts to glow */
const MEADOW_HINT = 'Each voice wants to go home. Listen to who is missing theirs.';

const voiceOf = (p: VoicePuzzle, animal: Animal): Animal => (isRestored(p, animal) ? animal : (p.holding[animal] ?? animal));
const zoneId = (animal: Animal) => `animal-${animal}`;
const nearId = (animal: Animal) => `animal-near-${animal}`;
/** an animal's zone is a little wider than the animal; the hint glow rises from its feet */
const ANIMAL_REACH = 3.4;
/** coming this near a wandered animal, she hears the voice it has now: that is how she knows she has found one (m) */
export const ANIMAL_EARSHOT = 16;
const NUDGE_SECONDS = 6;
const WHERE_SECONDS = 10;
/**
 * The animals are the valley's length apart, and a voice in her hands means a walk of up to 140 m (a minute at a
 * walk): the wait for help runs at half speed while she carries one, so help comes to one who is lost, not one walking.
 */
const CARRYING_HINT_RATE = 0.5;
const HOME_ZONE = 'meadow-home';
/** once every voice is home the animals gather in the meadow when she comes this near its middle (m) */
export const MEADOW_GATHER_RADIUS = SITES.meadow.radius + 14;

/** the animals she has caught a voice from or sent one home to, for the map: an animal changes what it holds only when she has been to it */
export function animalsMet(p: VoicePuzzle): Animal[] {
  const start = initialVoices().holding;
  return ANIMALS.filter((a) => p.holding[a] !== start[a]);
}

/** where the compass points in the meadow chapter: the one to catch from while her hands are empty, nothing while she works out where a voice belongs */
export function meadowWaypoint(p: VoicePuzzle): { x: number; z: number } | null {
  if (allRestored(p)) return SITES.meadow;
  const next = p.carried === null ? meadowAnswer(p) : null;
  return next ? ANIMALS_WANDERED[next] : null;
}

export type MeadowMission = {
  api: EngineApi;
  state(): StoryState;
  dispatch(event: StoryEvent): boolean;
  say(text: string, seconds: number): void;
  setObjective(text: string | null): void;
  /** the voice she carries, shown as words and a picture so it never depends on hearing */
  setCarried(voice: Animal | null): void;
  /** every animal has its own voice again and they are gathered in the meadow with her (ANIMAL_MET has been dispatched for the last one) */
  healed(): Promise<void>;
};

export class MeadowVoices {
  private busy = false;
  private readonly hints = new HintClock();
  /** the animal glowing as the answer (after two misses, or a long wait) */
  private glowing: Animal | null = null;
  private lastNudge = -Infinity;
  private clock = 0;
  /** a new run of the hint loop replaces the old one */
  private generation = 0;
  private gathered = false;

  constructor(private readonly mission: MeadowMission) {
    mission.api.orbs.onHit((hit) => this.orbHit(hit));
  }

  private get puzzle(): VoicePuzzle | null {
    const s = this.mission.state();
    return s.chapter === 'meadow' ? s.voices : null;
  }

  /** the animals where the story has them: out in the valley while their voices are lost, at home in the meadow otherwise */
  settle() {
    const p = this.puzzle;
    this.gathered = false;
    this.mission.api.setAnimalsWandered(p !== null && !allRestored(p));
  }

  /** the chapter as the story has it: zones, wisps, the voice in her hands; starts the wait for help */
  enter() {
    const p = this.puzzle;
    if (!p) return;
    this.settle();
    if (allRestored(p)) {
      this.callHome();
      return;
    }
    this.show(p);
    this.mission.api.setGuide(SITES.meadow);
    void this.watch(++this.generation);
  }

  /** the hunt is done with: no wisps, no glow, no help */
  leave() {
    this.generation++;
    this.mission.api.setVoiceWisps([]);
    this.unglow();
  }

  /** what the line at the top says in this chapter */
  objective(): string {
    const p = this.puzzle;
    if (p && allRestored(p)) return OBJECTIVES.meadowHome;
    return p?.carried ? OBJECTIVES.carrying(p.carried) : OBJECTIVES.listen;
  }

  /** where guidance points: the glowing answer once help has come to that, else `meadowWaypoint` */
  waypoint(): { x: number; z: number } | null {
    const p = this.puzzle;
    if (!p) return SITES.meadow;
    return this.glowing ? ANIMALS_WANDERED[this.glowing] : meadowWaypoint(p);
  }

  private show(p: VoicePuzzle) {
    const { api } = this.mission;
    const at: Zone[] = ANIMALS.map((a) => ({ id: zoneId(a), ...ANIMALS_WANDERED[a], radius: ANIMAL_REACH, prompt: catchVoice(p, a) === 'catch' ? OBJECTIVES.catchVoice : OBJECTIVES.hearAnimal(a) }));
    const near: Zone[] = ANIMALS.map((a) => ({ id: nearId(a), ...ANIMALS_WANDERED[a], radius: ANIMAL_EARSHOT }));
    api.setZones([...at, ...near]);
    api.setVoiceWisps(wispsFloating(p));
    api.setCarrying(p.carried !== null);
    this.mission.setCarried(p.carried);
    api.setWaypoint(this.waypoint());
  }

  /** walking into earshot of an animal, or back into the meadow when every voice is home; false for zones that are not the meadow's */
  entered(id: string): boolean {
    if (id === HOME_ZONE) {
      void this.gather();
      return true;
    }
    if (!id.startsWith('animal-near-')) return false;
    const animal = id.slice('animal-near-'.length) as Animal;
    const p = this.puzzle;
    if (!p || this.busy || !ANIMALS.includes(animal)) return true;
    this.mission.api.animalReact(animal, 'call');
    this.mission.api.playVoice(voiceOf(p, animal));
    return true;
  }

  /** E at an animal; false for zones that are not the meadow's */
  interact(id: string): boolean {
    if (!id.startsWith('animal-')) return false;
    const animal = id.slice('animal-'.length) as Animal;
    const p = this.puzzle;
    if (!p || this.busy || !ANIMALS.includes(animal)) return true;
    const { api } = this.mission;
    api.animalReact(animal, 'call');
    if (catchVoice(p, animal) === 'catch') {
      const voice = p.holding[animal]!;
      api.playVoice(voice);
      this.mission.dispatch({ type: 'ANIMAL_MET', animal });
      this.progress();
      this.show(this.puzzle!);
      this.sayWhere();
      return true;
    }
    api.playVoice(voiceOf(p, animal));
    // she holds the voice out by hand: it will not go that way
    if (p.carried !== null && this.clock - this.lastNudge > NUDGE_SECONDS) {
      this.lastNudge = this.clock;
      this.mission.say(OBJECTIVES.sendByOrb, NUDGE_SECONDS);
    }
    return true;
  }

  /** a voice has just come into her hands: whose it is and where that one went */
  private sayWhere() {
    const carried = this.puzzle?.carried;
    if (carried) this.mission.say(MEADOW_HUNT.where[carried], WHERE_SECONDS);
  }

  private orbHit(hit: OrbHit) {
    if (hit.target !== 'animal' || !hit.id) return;
    const p = this.puzzle;
    const animal = hit.id as Animal;
    if (!p || this.busy || !ANIMALS.includes(animal)) return;
    void this.send(p, animal);
  }

  private async send(p: VoicePuzzle, animal: Animal) {
    const { api } = this.mission;
    const { action } = sendVoice(p, animal);
    if (action.kind === 'none' || action.kind === 'take' || action.kind === 'listen') return;
    if (action.kind === 'home') {
      api.animalReact(animal, 'call');
      api.playVoice(animal);
      return;
    }
    this.mission.dispatch({ type: 'ANIMAL_MET', animal });
    this.busy = true;
    try {
      if (action.kind === 'refuse') {
        api.playVoice(action.voice);
        api.animalReact(animal, 'confused');
        if (action.hint) {
          this.mission.say(MEADOW_HINT, 6);
          this.glow(action.hint);
        }
      } else {
        api.animalReact(animal, 'happy');
        this.progress();
        await api.wait(0.5);
        // it answers in its own voice at last
        api.playVoice(animal);
      }
      const now = this.puzzle;
      if (now) this.show(now);
      await api.wait(0.9);
      const after = this.mission.state().voices;
      if (this.mission.state().chapter === 'meadow' && after && allRestored(after)) {
        this.leave();
        this.callHome();
      } else if (action.kind === 'restore') {
        this.sayWhere();
      }
    } finally {
      this.busy = false;
    }
  }

  /**
   * Every voice is its own again: the animals go home, and the meadow heals when she is there to see it. The last
   * voice can go home anywhere in the valley, so she is asked back; standing in the meadow already, it happens at once.
   */
  private callHome() {
    const { api } = this.mission;
    const sage = api.whereIsSage();
    api.setCarrying(false);
    this.mission.setCarried(null);
    api.setZones([{ id: HOME_ZONE, x: SITES.meadow.x, z: SITES.meadow.z, radius: MEADOW_GATHER_RADIUS }]);
    if (sage && Math.hypot(sage.x - SITES.meadow.x, sage.z - SITES.meadow.z) < MEADOW_GATHER_RADIUS) return;
    this.mission.say(MEADOW_HUNT.home, WHERE_SECONDS);
    this.mission.setObjective(OBJECTIVES.meadowHome);
    api.setGuide(SITES.meadow, true);
    api.setWaypoint(SITES.meadow);
  }

  private async gather() {
    const p = this.puzzle;
    if (this.gathered || !p || !allRestored(p)) return;
    this.gathered = true;
    this.mission.api.setAnimalsWandered(false);
    await this.mission.healed();
  }

  /** progress: the wait for help starts again and any glow goes */
  private progress() {
    this.hints.progress();
    this.unglow();
  }

  private glow(animal: Animal) {
    const { api } = this.mission;
    this.glowing = animal;
    api.setSparkles([{ ...ANIMALS_WANDERED[animal], height: 0.2, color: 'ember' }]);
    api.setGuide(ANIMALS_WANDERED[animal], true);
    api.setWaypoint(ANIMALS_WANDERED[animal]);
  }

  private unglow() {
    if (this.glowing === null) return;
    this.glowing = null;
    this.mission.api.setSparkles([]);
  }

  /** the wait for help, in game seconds, while the hunt lasts */
  private async watch(generation: number) {
    while (generation === this.generation && this.puzzle) {
      await this.mission.api.wait(1);
      this.clock += 1;
      if (this.busy) continue;
      const stage = this.hints.tick(this.puzzle?.carried ? CARRYING_HINT_RATE : 1);
      if (stage) this.help(stage);
    }
  }

  private help(stage: HintStage) {
    const p = this.puzzle;
    const answer = p ? meadowAnswer(p) : null;
    if (!p || !answer) return;
    const { api } = this.mission;
    if (stage === 'chickadee') api.setGuide(ANIMALS_WANDERED[answer], true);
    if (stage === 'line') {
      const line = p.carried === null ? OBJECTIVES.meadowCatchHint : MEADOW_HUNT.where[p.carried];
      this.mission.say(line, WHERE_SECONDS);
    }
    if (stage === 'glow') this.glow(answer);
  }
}
