/**
 * Chapter 4 in the world (SCOPE_PLAN §4, DECISIONS E20): every power at once. The keeper's trail shows only to one
 * who listens (hold Q): a sign of his passing counts once she has seen it glow and stood by it. Two stretches of the
 * trail are too dark even for that until she lights them with an ember orb. The den sits up on a ledge against the
 * falls that she can only rise to. After she has written to him, she breaks his jars open with orbs, and when enough
 * are open the Director plays the release. Mission state (what she has seen, what is lit, the jars) is local and
 * starts fresh on a reload; the story keeps only what counts (CLUE_FOUND, the den beats).
 */
import { OBJECTIVES } from '@/content/objectives';
import { CLUES, DEN, DEN_LEDGE, denLedgeDistance } from '@/engine/world/valley/layout';
import type { EngineApi, OrbHit, Zone } from './EngineApi';
import { HintClock, hintAtLeast, type HintStage } from './hints';
import { CLUE_COUNT, type StoryEvent, type StoryState } from './story/state';

/** the signs that lie in a dark stretch: Listen alone cannot find them until an orb has lit the place */
export const DARK_CLUES: readonly number[] = [2, 5];
/** a dark stretch around each of those signs (m) */
export const DARK_RADIUS = 9;
/** an orb landing this near a dark sign lights it (m), for this long (s) */
export const LIGHT_REACH = 6;
export const LIGHT_SECONDS = 30;
/** she has found a sign when she stands this near it, having seen it glow (m) */
export const FOUND_REACH = 3.2;
/** a player who has not pressed Q by then is told how (s, SCOPE_PLAN §2.3) */
export const LISTEN_NUDGE_SECONDS = 45;
/** how many of his jars she breaks before the rest let go of their own accord */
export const JARS_TO_OPEN = 6;
/** an orb that lands on the ledge this near a jar breaks it, so aiming is never a test of reflexes (m) */
export const JAR_REACH = 1.3;

export const darkPlaces = (): { x: number; z: number; radius: number }[] => DARK_CLUES.map((i) => ({ x: CLUES[i]!.x, z: CLUES[i]!.z, radius: DARK_RADIUS }));
export const trackId = (clue: number) => `track-${clue}`;

/** whether the sign `clue` can show under Listen now: in the light, or lit by an orb, or glowing as a last hint */
export function clueVisible(clue: number, litUntil: number, now: number, hint: HintStage): boolean {
  return !DARK_CLUES.includes(clue) || litUntil > now || hintAtLeast(hint, 'glow');
}

/** a sign counts once she is by it and has seen it (glowing under Listen, or shown to her as the last hint) */
export function clueFound(distance: number, seen: boolean, hint: HintStage): boolean {
  return distance <= FOUND_REACH && (seen || hintAtLeast(hint, 'glow'));
}

/** the dark signs an orb landing at `point` lights */
export function cluesLitBy(point: { x: number; z: number }, from: number): number[] {
  return DARK_CLUES.filter((i) => i >= from && Math.hypot(point.x - CLUES[i]!.x, point.z - CLUES[i]!.z) <= LIGHT_REACH);
}

/** within this far outside the ledge's edge she stands at its foot, where the guidance tells her to rise (m) */
export const LEDGE_FOOT_REACH = 4.5;
/** she has to walk this far from the ledge before its hint is told again (m) */
const LEDGE_FOOT_AWAY = 10;

/** she stands on the ground at the foot of the ledge, not on it */
export const atLedgeFoot = (x: number, z: number) => {
  const d = denLedgeDistance(x, z);
  return d > 0 && d <= LEDGE_FOOT_REACH;
};

/** the dark-stretch line still applies: she is inside the stretch around that sign and it is still unlit */
export const inDarkStretch = (distance: number, visible: boolean) => distance < DARK_RADIUS && !visible;

/** the jars are open enough that the rest let go */
export const jarsDone = (opened: number) => opened >= JARS_TO_OPEN;

/** on the ledge, where she sits with him (well inside the ledge's edge, so it cannot be reached from below) */
export const DEN_ZONE: Zone = { id: 'den', x: DEN.x + 2.3, z: DEN.z + 2.3, radius: 2.1, prompt: OBJECTIVES.sitWithKeeper };
/** once she stands on the ledge the trail counts as followed, every sign read or not */
export const DEN_APPROACH: Zone = { id: 'den-approach', x: DEN_LEDGE.x, z: DEN_LEDGE.z + 1.2, radius: 3.6 };
/** the front of the ledge, where the hints point when she is to rise to it */
const LEDGE_FRONT = { x: DEN_LEDGE.x + 1, z: DEN_LEDGE.z + DEN_LEDGE.halfZ - 1.2 };

const TICK = 0.25;

export type KeeperMission = {
  api: EngineApi;
  state(): StoryState;
  dispatch(event: StoryEvent): boolean;
  say(text: string, seconds: number): void;
  /** take a line said earlier off the screen, if it is still showing */
  unsay(text: string): void;
  setObjective(text: string | null): void;
  /** false while the lantern waits for Granny's lighter (game/keepsakes.ts) */
  lanternLit(): boolean;
  /** enough jars are open: the rest let go (the Director's release beat) */
  release(): Promise<void>;
};

type Phase = 'tracking' | 'ledge' | 'jars' | 'none';

export class KeeperTrail {
  private readonly hints = new HintClock();
  /** signs she has seen glow under Listen */
  private readonly seen = new Set<number>();
  /** game time each dark sign stays lit until */
  private readonly litUntil = new Map<number, number>();
  private clock = 0;
  private listened = false;
  private nudged = false;
  private toldDark = new Set<number>();
  /** the dark sign whose line is on screen now, so it goes when she leaves that stretch */
  private darkShowing: number | null = null;
  /** the ledge's hint has been told on this approach to its foot */
  private toldLedge = false;
  private opened = 0;
  private releasing = false;
  private generation = 0;
  private placed = new Set<string>();
  private glowing = false;
  /** the signs ahead last shown, so the tracks are rebuilt only when a stretch is lit or goes dark */
  private shownAhead = '';

  constructor(private readonly mission: KeeperMission) {
    mission.api.orbs.onHit((hit) => this.orbHit(hit));
  }

  private get phase(): Phase {
    const { chapter, keeperBeat } = this.mission.state();
    if (chapter !== 'keeper') return 'none';
    if (keeperBeat === 'tracking') return 'tracking';
    if (keeperBeat === 'releasing') return 'jars';
    return 'ledge';
  }

  /** night on the trail as the story has it; starts the watch that counts signs and escalates help */
  enter() {
    const { api } = this.mission;
    api.setLantern(this.mission.lanternLit());
    api.setFireflies(true);
    api.setGuide(null);
    api.setHoardLit(true);
    this.show();
    void this.watch(++this.generation);
  }

  leave() {
    this.generation++;
    this.mission.api.setDarkPlaces([]);
    this.traces([]);
    this.unglow();
  }

  /** zones, tracks and the lantern's pull for the phase she is in */
  private show() {
    const { api, state } = this.mission;
    const phase = this.phase;
    const { clues } = state();
    this.showTracks();
    // the dark stretches matter only while she follows the trail (and so do the orb's pulls toward them)
    api.setDarkPlaces(phase === 'tracking' ? darkPlaces() : []);
    if (phase === 'tracking') {
      api.setZones([DEN_APPROACH]);
      api.setLanternTarget(CLUES[clues]!);
      return;
    }
    this.traces([]);
    api.keeperPose(phase === 'jars' ? 'open' : 'turned');
    api.setLanternTarget(DEN);
    api.setZones(phase === 'ledge' ? [DEN_ZONE] : []);
    if (phase === 'jars') this.mission.setObjective(OBJECTIVES.jars(this.opened, JARS_TO_OPEN));
  }

  /** the signs ahead of her that can show now */
  private visibleAhead(): number[] {
    const { clues } = this.mission.state();
    return CLUES.map((_, i) => i).filter((i) => i >= clues && clueVisible(i, this.litUntil.get(i) ?? 0, this.clock, this.hints.stage));
  }

  /** the footprints she could read now: every sign behind her, and the ones ahead that are not in the dark */
  private showTracks() {
    const { clues } = this.mission.state();
    const ahead = this.visibleAhead();
    this.shownAhead = ahead.join();
    this.mission.api.setTracks(this.phase === 'tracking' ? CLUES.filter((_, i) => i < clues || ahead.includes(i)) : [...CLUES]);
    this.traces(this.phase === 'tracking' ? ahead : []);
  }

  /** a Listen trace at each of `clues`, none elsewhere */
  private traces(clues: number[]) {
    const { api } = this.mission;
    const want = new Set(clues.map(trackId));
    for (const id of this.placed) if (!want.has(id)) api.listen.removeTrace(id);
    for (const i of clues) if (!this.placed.has(trackId(i))) api.listen.addTrace(trackId(i), CLUES[i]!, 'track');
    this.placed = want;
  }

  /** zones she walks into; false for the ones that are not the keeper's */
  entered(id: string): boolean {
    if (id !== DEN_APPROACH.id) return false;
    // she has found him, every sign read or not
    if (this.phase !== 'tracking') return true;
    while (this.mission.state().keeperBeat === 'tracking' && this.mission.dispatch({ type: 'CLUE_FOUND', clue: this.mission.state().clues })) continue;
    this.progress();
    this.show();
    return true;
  }

  /** she has written to him and he has opened his hands: now the jars */
  beginJars() {
    this.opened = 0;
    this.releasing = false;
    this.progress();
    this.show();
  }

  private orbHit(hit: OrbHit) {
    const phase = this.phase;
    const { api } = this.mission;
    if (phase === 'tracking') {
      const lit = cluesLitBy(hit.point, this.mission.state().clues);
      const inDark = darkPlaces().some((d) => Math.hypot(hit.point.x - d.x, hit.point.z - d.z) <= d.radius);
      if (inDark) api.glowAt(hit.point, LIGHT_SECONDS);
      for (const i of lit) this.litUntil.set(i, this.clock + LIGHT_SECONDS);
      if (lit.length) this.showTracks();
      return;
    }
    if (phase !== 'jars' || this.releasing) return;
    if (hit.target !== 'jar' && hit.target !== 'ground') return;
    if (!api.breakJar(hit.point, JAR_REACH)) return;
    this.opened++;
    this.progress();
    this.mission.setObjective(OBJECTIVES.jars(this.opened, JARS_TO_OPEN));
    if (!jarsDone(this.opened)) return;
    this.releasing = true;
    this.mission.setObjective(null);
    void this.mission.release();
  }

  private progress() {
    const helped = this.hints.stage !== 'none';
    this.hints.progress();
    this.unglow();
    if (helped) this.mission.api.setGuide(null);
  }

  /** the watch: signs seen and found, the dark stretches, and help as the wait grows */
  private async watch(generation: number) {
    while (generation === this.generation && this.phase !== 'none') {
      await this.mission.api.wait(TICK);
      this.clock += TICK;
      if (this.phase === 'tracking') this.followTrail();
      if (this.phase === 'tracking' || this.phase === 'ledge') this.guideAtLedge();
      const stage = this.hints.tick(TICK);
      if (stage) this.help(stage);
    }
  }

  private followTrail() {
    const { api, state } = this.mission;
    const where = api.whereIsSage();
    if (!where) return;
    if (api.listen.isListening()) this.listened = true;
    const clue = state().clues;
    if (clue >= CLUE_COUNT) return;
    const at = CLUES[clue]!;
    if (api.listen.isRevealed(trackId(clue))) this.seen.add(clue);
    // a lit stretch goes dark again: its sign hides until it is lit once more
    if (this.visibleAhead().join() !== this.shownAhead) this.showTracks();
    const distance = Math.hypot(where.x - at.x, where.z - at.z);
    const dark = DARK_CLUES.includes(clue) && inDarkStretch(distance, clueVisible(clue, this.litUntil.get(clue) ?? 0, this.clock, this.hints.stage));
    if (dark && !this.toldDark.has(clue)) {
      this.toldDark.add(clue);
      this.darkShowing = clue;
      this.mission.say(OBJECTIVES.darkStretch, 7);
    }
    // out of the stretch, or lit: the line no longer applies
    if (!dark && this.darkShowing !== null) this.clearDarkLine();
    if (!this.nudged && !this.listened && this.hints.seconds >= LISTEN_NUDGE_SECONDS) {
      this.nudged = true;
      this.mission.setObjective(OBJECTIVES.listenForTrail);
      this.mission.say(OBJECTIVES.listenForTrail, 7);
    }
    if (!clueFound(distance, this.seen.has(clue), this.hints.stage)) return;
    if (!this.mission.dispatch({ type: 'CLUE_FOUND', clue })) return;
    // a low knock somewhere ahead answers each sign she finds
    api.playVoice('deer');
    this.progress();
    this.show();
  }

  private clearDarkLine() {
    this.darkShowing = null;
    this.mission.unsay(OBJECTIVES.darkStretch);
  }

  /** at the foot of the ledge the guidance says one thing: rise */
  private guideAtLedge() {
    const where = this.mission.api.whereIsSage();
    if (!where) return;
    if (!atLedgeFoot(where.x, where.z)) {
      if (denLedgeDistance(where.x, where.z) > LEDGE_FOOT_AWAY) this.toldLedge = false;
      return;
    }
    if (this.toldLedge) return;
    this.toldLedge = true;
    if (this.darkShowing !== null) this.clearDarkLine();
    this.mission.setObjective(OBJECTIVES.toTheKeeper);
    this.mission.say(OBJECTIVES.ledgeHint, 8);
  }

  /** where the help points now */
  private answer(): { x: number; z: number } | null {
    const phase = this.phase;
    if (phase === 'tracking') return CLUES[this.mission.state().clues] ?? null;
    if (phase === 'ledge') return LEDGE_FRONT;
    if (phase === 'jars') return { x: DEN.x + 1.5, z: DEN.z + 2.5 };
    return null;
  }

  private help(stage: HintStage) {
    const at = this.answer();
    if (!at) return;
    const { api } = this.mission;
    const phase = this.phase;
    if (stage === 'chickadee') api.setGuide(at, true);
    if (stage === 'line') {
      const line = phase === 'tracking' ? OBJECTIVES.trackingHint : phase === 'ledge' ? OBJECTIVES.ledgeHint : OBJECTIVES.jarsHint;
      this.mission.setObjective(line);
      this.mission.say(line, 8);
    }
    if (stage === 'glow') {
      this.glowing = true;
      api.setSparkles([{ ...at, height: phase === 'jars' ? DEN_LEDGE.rise + 0.2 : 0.15, color: 'ember' }]);
      api.setWaypoint(at);
      // the sign in the dark shows now, lit or not
      if (phase === 'tracking') this.showTracks();
    }
  }

  private unglow() {
    if (!this.glowing) return;
    this.glowing = false;
    this.mission.api.setSparkles([]);
  }
}
