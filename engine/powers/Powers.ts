/**
 * Sage's powers in the world (SCOPE_PLAN §3, DECISIONS E20): Listen (hold Q) and the ember orb (left click). It
 * gates each on what the story has given her, turns input into the effect, and gives the world its own small answer
 * to every orb. Missions use `traces` (ListenApi) and `orbs` (OrbApi) through EngineApi. Levitation lives in Player.
 */
import * as THREE from 'three/webgpu';
import type { OrbHit } from '@/game/EngineApi';
import { POWERS, type Power, type Powers as StoryPowers } from '@/game/story/state';
import type { Ambience } from '../audio/Ambience';
import type { Input } from '../core/Input';
import { GRADE } from '../core/grade';
import type { Motes } from '../fx/Motes';
import { OrbScatter } from '../fx/OrbScatter';
import type { WorldState } from '../world/WorldState';
import { EmberOrbs, type OrbProbe } from './EmberOrbs';
import { ListenTraces } from './ListenTraces';
import { LISTEN, listenReach, ORB, orbAt, orbLaunch, pickAimTarget, usablePowers } from './rules';

export type PowerHost = {
  groundAt(x: number, z: number): number;
  input: Input;
  ambience: Ambience;
  motes: Motes;
  world: WorldState;
  camera: THREE.Camera;
  /** she can act now: in the valley, her controls hers, nothing over the screen */
  canAct(): boolean;
  sage(): { position: THREE.Vector3; heading: number; transformed: boolean };
  probe: OrbProbe;
  /** Player.setLevitation: the powers decide when it is hers and how high */
  levitate(levitation: { enabled: boolean; ceilingMeters: number }): void;
  /** an orb landed here: any bird near enough takes fright (the chickadee hops off and comes back) */
  startle(at: THREE.Vector3): void;
  /**
   * Aim assist: write the mission targets an orb may be drawn to now (animals, unbroken jars, dark stretches, glass
   * trees) into `out`, reusing its vectors, and return how many there are.
   */
  aimTargets(out: THREE.Vector3[]): number;
};

/** a glass tree touched by an orb colours in this far around the touch, and the colour drains back over this long */
const GLASS_TOUCH = { radius: 2.8, seconds: 2.6 };
const NONE: StoryPowers = { listen: false, orb: false, levitate: false };

export class Powers {
  readonly traces: ListenTraces;
  readonly orbs: EmberOrbs;
  /** leaves and petals an orb knocks loose */
  readonly scatter: OrbScatter;
  /** 0..1 how far Listen has come in; the ambience reads it */
  listenLevel = 0;
  /** debug: hold Listen without the key */
  forceListen = false;
  private story: StoryPowers = NONE;
  private readonly granted = new Set<Power>();
  private wasHolding = false;
  /** how high levitation lifts her (DECISIONS E22): about 4 m, about 8 m after dawn */
  private ceilingMeters = 4;
  private touchLeft = 0;
  private readonly reducedMotion: MediaQueryList | null;
  private readonly hand = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private readonly eye = new THREE.Vector3();
  private readonly ray = new THREE.Vector3();
  private readonly targets: THREE.Vector3[] = [];
  private targetCount = 0;
  /** where an orb would go now: the mission target aim assist has, or where a straight cast comes down */
  readonly aimPoint = new THREE.Vector3();
  /** aim assist has a target (the reticle settles on it) */
  aimLocked = false;
  /** the orb is hers and she may act: the reticle shows */
  aimShown = false;

  constructor(private readonly host: PowerHost) {
    this.traces = new ListenTraces(host.groundAt);
    this.orbs = new EmberOrbs(host.probe);
    this.scatter = new OrbScatter(host.groundAt);
    this.reducedMotion = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  }

  /** what the scene draws for the powers */
  get objects(): THREE.Object3D[] {
    return [this.traces.group, this.orbs.group, this.scatter.group];
  }

  /** behind the loading screen: every power's effect shown faintly at `at`, so none builds its shader on first use; null after */
  warmUp(at: THREE.Vector3 | null) {
    this.traces.warmUp(at);
    this.orbs.warmUp(at);
    this.scatter.warmUp(at);
  }

  setStory(powers: StoryPowers) {
    this.story = powers;
    this.applyLevitation();
  }

  setLevitationCeiling(metres: number) {
    this.ceilingMeters = metres;
    this.applyLevitation();
  }

  private applyLevitation() {
    this.host.levitate({ enabled: this.usable().levitate, ceilingMeters: this.ceilingMeters });
  }

  /** debug and tests: a power without its trial ('all' for every one) */
  grant(power: Power | 'all') {
    for (const p of power === 'all' ? POWERS : [power]) this.granted.add(p);
    this.applyLevitation();
  }

  usable(): StoryPowers {
    return usablePowers(this.story, this.granted);
  }

  private get still() {
    return this.reducedMotion?.matches ?? false;
  }

  /** a power is hers: light gathers around her with a soft chime (a fade, with reduced motion) */
  earned() {
    const { position } = this.host.sage();
    this.host.ambience.power('earned');
    const chest = position.clone().setY(position.y + 1.1);
    this.orbs.flashAt(chest);
    if (this.still) return;
    this.host.motes.swirl(() => position, 46, 3.4, 'ember');
    this.host.motes.swirl(() => position, 18, 3.4, 'rhodo');
  }

  /**
   * Send an orb the way the camera looks, if she has the power and may act; false otherwise or while it recharges.
   * A mission target near the camera's ray draws it (aim assist), so aiming is never a test of reflexes.
   */
  cast(now: number): boolean {
    if (!this.usable().orb || !this.host.canAct()) return false;
    const target = this.assisted();
    if (target) return this.castToward(target, now);
    this.placeHand();
    this.host.camera.getWorldDirection(this.look);
    return this.send(now);
  }

  /** the mission target nearest the camera's ray, if one is near enough to it */
  private assisted(): THREE.Vector3 | null {
    this.targetCount = this.host.aimTargets(this.targets);
    if (this.targetCount === 0) return null;
    this.host.camera.getWorldPosition(this.eye);
    this.host.camera.getWorldDirection(this.ray);
    const i = pickAimTarget(this.eye, this.ray, this.host.sage().position, this.targets, ORB.assistRadians, ORB.assistRange, this.targetCount);
    return i >= 0 ? this.targets[i]! : null;
  }

  /** where the reticle goes: on the assisted target, or where a straight cast would come down */
  private updateAim() {
    this.aimShown = this.usable().orb && this.host.canAct();
    if (!this.aimShown) return;
    const target = this.assisted();
    this.aimLocked = target !== null;
    if (target) {
      this.aimPoint.copy(target);
      return;
    }
    this.placeHand();
    this.host.camera.getWorldDirection(this.look);
    const v = orbLaunch(this.look);
    // walk the straight arc until it meets the ground (or goes out), as an orb would
    for (let t = 0.05; t <= ORB.lifeSeconds; t += 0.05) {
      orbAt(this.hand, v, t, this.aimPoint);
      if (this.aimPoint.y <= this.host.groundAt(this.aimPoint.x, this.aimPoint.z)) break;
    }
  }

  /** debug and the on-foot bot: an orb aimed as a player would aim it to land on `target` */
  castToward(target: { x: number; y: number; z: number }, now: number): boolean {
    if (!this.usable().orb || !this.host.canAct()) return false;
    this.placeHand();
    const dx = target.x - this.hand.x;
    const dz = target.z - this.hand.z;
    const across = Math.max(Math.hypot(dx, dz), 1e-3);
    const rise = target.y - this.hand.y;
    const v2 = ORB.speed * ORB.speed;
    const reach = v2 * v2 - ORB.gravity * (ORB.gravity * across * across + 2 * rise * v2);
    // the low arc that lands there, or a long lob when it is out of reach
    const elevation = reach >= 0 ? Math.atan((v2 - Math.sqrt(reach)) / (ORB.gravity * across)) : Math.PI / 4;
    const look = elevation - ORB.lift;
    this.look.set((dx / across) * Math.cos(look), Math.sin(look), (dz / across) * Math.cos(look));
    return this.send(now);
  }

  /** just in front of her right shoulder */
  private placeHand() {
    const { position, heading } = this.host.sage();
    this.hand.set(position.x + Math.sin(heading) * 0.35 - Math.cos(heading) * 0.22, position.y + 1.35, position.z + Math.cos(heading) * 0.35 + Math.sin(heading) * 0.22);
  }

  private send(now: number): boolean {
    if (!this.orbs.cast(this.hand, this.look, now)) return false;
    this.host.ambience.power('cast');
    return true;
  }

  /** send an orb to land on `target` (debug and captures): from her hand, on the arc that reaches it */
  castAt(target: THREE.Vector3, now: number): boolean {
    const { position, heading } = this.host.sage();
    this.hand.set(position.x + Math.sin(heading) * 0.35 - Math.cos(heading) * 0.22, position.y + 1.35, position.z + Math.cos(heading) * 0.35 + Math.sin(heading) * 0.22);
    return this.orbs.throwTo(this.hand, target, now);
  }

  update(dt: number, elapsed: number) {
    const { input, ambience, world } = this.host;
    const usable = this.usable();
    const can = this.host.canAct();
    const holding = can && usable.listen && (input.held('KeyQ') || this.forceListen);
    if (holding && !this.wasHolding) ambience.power('listenIn');
    this.wasHolding = holding;
    const step = dt / LISTEN.fadeSeconds;
    this.listenLevel = THREE.MathUtils.clamp(this.listenLevel + (holding ? step : -step), 0, 1);
    GRADE.listen.value = this.listenLevel * this.listenLevel * (3 - 2 * this.listenLevel);
    const sage = this.host.sage();
    this.traces.update(dt, elapsed, sage.position, this.listenLevel, listenReach(sage.transformed), sage.transformed, this.still);
    if (can && usable.orb && input.hit('MouseLeft')) this.cast(elapsed);
    this.updateAim();
    this.orbs.update(dt, (hit) => this.answer(hit));
    this.scatter.update(dt);
    if (this.touchLeft > 0) {
      this.touchLeft = Math.max(0, this.touchLeft - dt);
      world.touch.value.w = Math.min(1, (this.touchLeft / GLASS_TOUCH.seconds) * 1.6);
    }
  }

  /** the world's own answer to an orb, whatever a mission makes of it */
  private answer(hit: OrbHit) {
    const { ambience, motes, world } = this.host;
    const at = new THREE.Vector3(hit.point.x, hit.point.y, hit.point.z);
    this.host.startle(at);
    switch (hit.target) {
      case 'glassTree':
        ambience.power('glass');
        world.touch.value.set(at.x, at.z, GLASS_TOUCH.radius, 1);
        this.touchLeft = GLASS_TOUCH.seconds;
        if (!this.still) motes.swirl(() => at, 10, 1.6, 'rhodo');
        break;
      case 'water':
        ambience.power('water');
        if (!this.still) motes.swirl(() => at, 12, 1.2, 'ember');
        break;
      case 'jar':
        ambience.power('glass');
        break;
      case 'tree':
        // a healed tree: a few leaves and petals shaken loose from its crown
        ambience.power('land');
        this.scatter.shake(at, world.hollowAtPoint(at.x, at.z));
        if (!this.still) motes.swirl(() => at, 4, 0.9, 'ember');
        break;
      case 'rhodo':
        // a thicket answers with a little burst of its own blossom
        ambience.power('land');
        this.scatter.bloom(at, world.hollowAtPoint(at.x, at.z));
        if (!this.still) motes.swirl(() => at, 10, 1.4, 'rhodo');
        break;
      case 'animal':
      case 'ground':
        ambience.power('land');
        if (!this.still) motes.swirl(() => at, 5, 1, 'ember');
        break;
    }
  }
}
