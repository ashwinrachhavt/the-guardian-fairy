import type { Hide } from '@/engine/world/valley/layout';
import type { GroveObjectKind } from '@/engine/fx/GroveObjects';
import type { ClosingTask, Power, Powers } from './story/state';

/**
 * Listen (hold Q, SCOPE_PLAN §3): memory traces that glow ember while she listens and is near enough. Missions place
 * them and ask whether one is showing.
 */
export type TraceKind = 'grove' | 'wisp' | 'track' | 'mushroom' | 'thread';
/** a stretch of a thread: which way it runs (yaw, radians, 0 = +z) and how bright this stretch is (0..1) */
export type ThreadPiece = { yaw: number; fade: number };
export type ListenApi = {
  /** a trace at a point on the ground (or `y` metres above the world origin); the same id moves it. A 'thread' piece also says which way it runs */
  addTrace(id: string, position: { x: number; z: number; y?: number; thread?: ThreadPiece }, kind: TraceKind): void;
  removeTrace(id: string): void;
  /** the trace is glowing now: she is listening and it is within her reach */
  isRevealed(id: string): boolean;
  /** she is holding Listen (and has it) */
  isListening(): boolean;
};
/** what an ember orb met; `id` names it where it has a name (the animal, the jar's index, the tree's index) */
export type OrbTarget = 'glassTree' | 'tree' | 'rhodo' | 'animal' | 'water' | 'jar' | 'ground';
export type OrbHit = { point: { x: number; y: number; z: number }; target: OrbTarget; id: string | null };
export type OrbApi = {
  /** called for every orb that lands, after the world's own small reaction; returns a function that stops it */
  onHit(handler: (hit: OrbHit) => void): () => void;
};

/**
 * Everything the story may ask of the engine (TECH_SPEC §3). The Director talks only through this; the engine
 * never decides story. Durations are seconds of game time; the promises resolve when the change has finished.
 */
export type TimeOfDay = 'morning' | 'overcast' | 'golden' | 'dusk' | 'night' | 'dawn' | 'shop' | 'shopDusk';
/** what the bookstore can softly light to show the next thing to do */
export type ShopTarget = { kind: 'cart' } | { kind: 'gap'; book: number } | { kind: 'close'; task: ClosingTask } | { kind: 'donationBox' };
export type HealSite = 'river' | 'grove' | 'meadow' | 'valley' | `page${0 | 1 | 2 | 3 | 4}`;
export type OutfitName = 'forest' | 'bookstore' | 'fairy';
export type AnimalName = 'deer' | 'frog' | 'raven' | 'hummingbird';
/** `y`: only counts with her feet within a little of this height (a stone on a high rock is not reached from below it) */
export type Zone = { id: string; x: number; z: number; radius: number; prompt?: string; y?: number };
/** free roam's hidden things (DECISIONS E23) */
export type FindPlace = { id: string; kind: 'mushroom' | 'stone'; x: number; z: number };
/** where a find came to rest: out of any trunk, and on top of whatever rock is under it */
export type LaidFind = FindPlace & { y: number };
/**
 * The river's word-stones: where each lies on the bank with its word, the stepping stone each belongs on, and where
 * she stands on the bank to set one down.
 */
export type WordStoneLayout = { stones: readonly { x: number; z: number; word: string }[]; places: readonly { x: number; z: number }[]; stand: { x: number; z: number } };
/** where the engine found room for them: the valley's rocks fall differently on each quality tier */
export type WordStonesLaid = { stones: { x: number; z: number }[]; places: { x: number; z: number }[]; stand: { x: number; z: number } };
export type WorldChange = { hollow?: number; glass?: number; flowFront?: number; heal?: Partial<Record<HealSite, number>> };

export type EngineApi = {
  /** zones the player can enter; a zone with a prompt can be interacted with (E) */
  setZones(zones: Zone[]): void;
  onZoneEntered(handler: (id: string) => void): void;
  onInteract(handler: (id: string) => void): void;
  /** take or return control of Sage (journal open, authored moments) */
  setControl(enabled: boolean): void;
  blendLight(tod: TimeOfDay, seconds: number): Promise<void>;
  changeWorld(change: WorldChange, seconds: number): Promise<void>;
  wait(seconds: number): Promise<void>;
  wear(outfit: OutfitName): void;
  /** motes of light from Sage to a point on the ground */
  lightTo(target: { x: number; z: number }, seconds: number): void;
  /** her own words, in her handwriting, rise from in front of her and sink into the creek near `target` */
  wordsTo(text: string, target: { x: number; z: number }, seconds: number): void;
  /**
   * The forest changes her: the camera circles Sage, petals and embers rise around her, and the guardian's clothes
   * weave onto her piece by piece. Letterboxed, controls held. Resolves when the camera is back behind her.
   */
  transform(seconds: number): Promise<void>;
  /** petals spiralling up around Sage */
  petalSwirl(seconds: number): void;
  feeBee(): void;
  /** the forest speaks a recorded line (a file under /assets/voice); silent if sound has not started */
  speak(url: string): void;
  /** Granny's musical motif, as far as the forest can remember it */
  motif(stage: 'broken' | 'partial' | 'whole'): void;
  /** the bookstore and the forest are two places in one world; this moves Sage and the rules she walks by */
  enterPlace(place: 'bookstore' | 'forest'): void;
  /** bookstore: Sage lifts returned book 0..2 from the cart and carries it */
  takeBook(index: number): void;
  /** bookstore: slide returned book 0..2 onto its shelf (from her hands, or straight there when `instant`) */
  shelveBook(index: number, instant?: boolean): void;
  /** bookstore: turn the door sign, or switch off the reading lamp or the ceiling lights */
  closeUp(task: ClosingTask, instant?: boolean): void;
  /** bookstore: softly light the next thing to do, or nothing */
  highlight(target: ShopTarget | null): void;
  showGrannyBook(visible: boolean): void;
  /**
   * Chapter 1: lay the river's word-stones on the bank and the stepping stones at the bend, or take them away (null).
   * Returns where they came to rest: each word-stone on the clear ground nearest its spot, and the line of stepping
   * stones on the nearest stretch of water with no boulder in it. null when they are taken away.
   */
  setWordStones(layout: WordStoneLayout | null): WordStonesLaid | null;
  /** Chapter 1: Sage lifts word-stone 0..4 and carries it; a stone already in her hand goes back to where it lay */
  liftWordStone(index: number): void;
  /** Chapter 1: while she carries a word, the stepping stone of verse gap 0..4 glows as the place that waits for the next word; null: none */
  setWaitingStone(index: number | null): void;
  /** Chapter 1: a word-stone on the bank glows brightly to show her it comes next (null: none) */
  beckonWordStone(index: number | null): void;
  /** Chapters 1 and 2: what she holds out is gently refused: it stays in her hand, shivers, and a soft low knock sounds */
  refuseCarried(): void;
  /**
   * Chapter 2: lay the grove's answers: `lying` hidden in the valley (each beside the real prop nearest its spot and
   * north of `southLimit`, then on the nearest clear ground), `given` resting at the foot of the tree that took it.
   * Returns where the lying ones came to rest; null takes them all away.
   */
  setGroveObjects(layout: { lying: ({ kind: GroveObjectKind } & Hide)[]; southLimit: number; given: { kind: GroveObjectKind; x: number; z: number }[] } | null): { kind: GroveObjectKind; x: number; z: number }[] | null;
  /** Chapter 2: she picks one up and carries it; one already in her hand goes back to where it lay */
  liftGroveObject(kind: GroveObjectKind): void;
  /** Chapter 2: from her hand to the foot of the tree that took it */
  giveGroveObject(kind: GroveObjectKind, at: { x: number; z: number }): void;
  /** Chapter 2: the right answer glows brightly where it lies (null: none) */
  beckonGroveObject(kind: GroveObjectKind | null): void;
  /** Chapter 1: the word-stone goes to its stepping stone (from her hands, or straight there when `instant`) */
  placeWordStone(index: number, instant?: boolean): void;
  chickadeeAtWindow(): void;
  /** plays an in-engine shot and resolves when it ends */
  playShot(id: string): Promise<void>;
  /** Chapter 3 */
  playVoice(voice: AnimalName): void;
  animalReact(animal: AnimalName, reaction: 'happy' | 'confused' | 'call'): void;
  /** a wisp of light at Sage's shoulder while she carries a voice; a cast orb carries it off and it comes back if the orb finds no home */
  setCarrying(carrying: boolean): void;
  /** Chapter 3: the wrong voices, each a small wisp of light floating over the animal that holds it */
  setVoiceWisps(wisps: { animal: AnimalName; voice: AnimalName }[]): void;
  /** the animals are out in the valley where they wandered when their voices went (true), or at home in the meadow */
  setAnimalsWandered(wandered: boolean): void;
  /** Chapter 4 */
  setLantern(on: boolean): void;
  /** Granny's lighter: a spark and a small flame at Sage's hand; resolves when the flame has caught */
  strikeLighter(): Promise<void>;
  /** the memory lights hovering by the keeper's trail are exactly these (an empty list takes them away) */
  setMemoryLights(lights: { id: string; x: number; z: number }[]): void;
  /** one memory light comes to her hand and goes out there */
  takeMemoryLight(id: string): Promise<void>;
  /** a bark boat with a yellow flower is set on the creek from the bank at `from`; resolves when the water has carried it out of sight */
  launchBarkBoat(from: { x: number; z: number }): Promise<void>;
  /** the lantern burns brighter as she nears this point; null = steady */
  setLanternTarget(target: { x: number; z: number } | null): void;
  setFireflies(on: boolean): void;
  /** footprints on the ground at each point: faint, and glowing ember where Listen reaches them */
  setTracks(points: { x: number; z: number; yaw: number }[]): void;
  /** stretches of the night where her lantern gutters to almost nothing */
  setDarkPlaces(places: { x: number; z: number; radius: number }[]): void;
  /** an ember glow that stays where an orb landed, lighting the ground around it, for `seconds` */
  glowAt(at: { x: number; y: number; z: number }, seconds: number): void;
  /** the den: break the unbroken jar nearest `near`, if one is within `reach` m; its memory's light leaves it. false if none */
  breakJar(near: { x: number; y: number; z: number }, reach: number): boolean;
  keeperPose(pose: 'hunched' | 'turned' | 'open'): void;
  /** the keeper and his hoard are only there once the story has led her to them */
  showKeeper(visible: boolean): void;
  /**
   * A wall of mist across the valley at this z: she cannot walk past it and sees nothing beyond it. It moves to a new
   * place over `seconds` (the mist parting as a chapter opens); null takes it away.
   */
  setMistFront(z: number | null, seconds: number): void;
  /** called when she walks up against the mist (at most once every little while) */
  onMistTouched(handler: () => void): void;
  /**
   * Where the story wants her to go next, or null. With guidance on, embers rise there and the HUD and the map
   * point to it.
   */
  setWaypoint(at: { x: number; z: number } | null): void;
  waypoint(): { x: number; z: number } | null;
  /** the player's choice in settings: show the way (true) or let her find it (false) */
  setGuidance(on: boolean): void;
  /** the held memories leave their jars over `seconds` */
  releaseMemories(seconds: number): Promise<void>;
  /** light the hoard (true) or leave the jars dark (false, after the release) */
  setHoardLit(lit: boolean): void;
  /** Dawn: a figure of petals and light at a point, for `seconds` */
  grannyAppear(at: { x: number; z: number }, seconds: number): void;
  /** glowing things to find (note pages); remove one when it is picked up */
  setMarkers(markers: { id: string; x: number; z: number }[]): void;
  removeMarker(id: string): void;
  /** where the chickadee leads, or null to let it rest; `close` keeps it a few steps ahead, where she can watch it go */
  setGuide(target: { x: number; z: number } | null, close?: boolean): void;
  /** the chickadee flies up and away and is gone until it is given somewhere to lead again */
  dismissGuide(): void;
  /**
   * The arrival: the largest rhododendron bush or poplar within `reach` metres of a spot, with the radius she cannot
   * walk inside, or null if none grows there (the scatter differs by quality tier).
   */
  plantNear(plant: 'rhodo' | 'poplar', spot: { x: number; z: number }, reach: number): { x: number; z: number; radius: number } | null;
  /** a rhododendron bloom tucked into her hair (the arrival); it gives way to the guardian's flowers */
  wearBloom(on: boolean): void;
  /** small lights that keep rising at each point, `height` metres above the ground, to draw the eye to something optional */
  setSparkles(points: { x: number; z: number; height: number; color: 'rhodo' | 'ember' }[]): void;
  /**
   * A level opens: the camera rises over Sage and goes out toward the mist, which parts to `mistTo` (as setMistFront)
   * while it watches, and the chickadee flies from beside her into where the mist stood, toward `toward`. Letterboxed;
   * her controls are held. Resolves when the camera is back behind her.
   */
  openWay(toward: { x: number; z: number }, mistTo: number | null, seconds: number): Promise<void>;
  teleport(spot: string): void;
  /** put Sage at a point in the valley, facing another, with the camera behind her (a fade should hide it) */
  stand(at: { x: number; z: number }, facing: { x: number; z: number }): void;
  /** where Sage stands in the valley and the way she faces (model forward is (sin heading, 0, cos heading)); null indoors */
  whereIsSage(): { x: number; z: number; heading: number } | null;
  /**
   * An authored look: the camera lifts away from Sage to regard a point, holds, and returns behind her.
   * Letterboxed; her controls are held for the duration. Resolves when the camera is back.
   */
  regard(target: { x: number; z: number; height?: number }, seconds: number): Promise<void>;
  /** the powers the story has given her; the engine lets her use only these (DECISIONS E20) */
  setPowers(powers: Powers): void;
  /** a power is hers: light gathers around her and a soft chime, no words */
  powerEarned(power: Power): void;
  /** how high levitation lifts her once it is hers (m): about 4, about 8 after dawn (DECISIONS E22) */
  setLevitationCeiling(metres: number): void;
  /** free roam: lay the hidden things still to find; returns where each came to rest */
  setFinds(finds: readonly FindPlace[]): LaidFind[];
  /** she picks one up: it lifts away in a puff of petals and embers with a soft chime */
  pickFind(id: string): void;
  /**
   * Free roam's answers, light and sound only: a fairy ring of mushrooms and blooms opens around a point, or a
   * cairn of stones builds itself and glows. Animated, they resolve when finished; otherwise they are simply there.
   */
  showFairyRing(at: { x: number; z: number }, radius: number, animate: boolean): Promise<void>;
  showCairn(at: { x: number; z: number }, animate: boolean): Promise<void>;
  readonly listen: ListenApi;
  readonly orbs: OrbApi;
  /** stop the world's clock and her controls (the pause screen) */
  setPaused(paused: boolean): void;
  /** a film fills the screen: the world stops being drawn until it ends */
  setCovered(covered: boolean): void;
  setVolume(volume: number): void;
  /** 1 = default mouse-look speed */
  setSensitivity(multiplier: number): void;
  /** the title screen's slow orbit of the trailhead (true), or back to the follow camera (false) */
  titleView(on: boolean): void;
};
