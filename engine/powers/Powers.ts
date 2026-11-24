/**
 * Sage's powers in the world (SCOPE_PLAN §3, DECISIONS E20): Listen (hold Q) and what a left click casts: an ember
 * orb from her hand, then, once she is the guardian, a bolt from her staff (`projectileFor`). It gates each on what
 * the story has given her, turns input into the effect, and gives the world its own small answer to every landing.
 * Missions use `traces` (ListenApi) and `orbs` (OrbApi) through EngineApi. Levitation lives in Player.
 */
import * as THREE from 'three/webgpu';
import type { OrbHit } from '@/game/EngineApi';
import { POWERS, type Power, type Powers as StoryPowers } from '@/game/story/state';
import type { Ambience } from '../audio/Ambience';
import type { PowerCue } from '../audio/powerCues';
import type { Input } from '../core/Input';
import { GRADE } from '../core/grade';
import type { Motes } from '../fx/Motes';
import { OrbScatter } from '../fx/OrbScatter';
import type { WorldState } from '../world/WorldState';
import { EmberOrbs } from './EmberOrbs';
import { ListenTraces } from './ListenTraces';
import { Projectiles, type FrameView, type OrbProbe } from './Projectiles';
import { LISTEN, launchVelocity, listenReach, lookToReach, pickAimTarget, projectileAt, projectileFor, usablePowers, type ProjectileKind, type ProjectileSpec } from './rules';
import { StaffBolts } from './StaffBolts';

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
  /** a cast landed here: any bird near enough takes fright (the chickadee hops off and comes back) */
  startle(at: THREE.Vector3): void;
  /**
   * Aim assist: write the mission targets a cast may be drawn to now (animals, unbroken jars, dark stretches, glass
   * trees within `range` of her) into `out`, reusing its vectors, and return how many there are.
   */
  aimTargets(out: THREE.Vector3[], range: number): number;
  /** the tip of her staff (world) written to `out`; false while she has none */
  staffTip(out: THREE.Vector3): boolean;
  /** her staff arm goes out with a bolt */
  thrustStaff(): void;
};

/** a glass tree touched by a cast colours in this far around the touch, and the colour drains back over this long */
const GLASS_TOUCH = { radius: 2.8, seconds: 2.6 };
const NONE: StoryPowers = { listen: false, orb: false, levitate: false };
/** the reticle's path is walked in strides of this (m) */
const AIM_STRIDE = 0.6;

/**
 * How each kind sounds and what its landing throws up. An orb settles with a soft thud and a few loose motes. A bolt
 * cracks on whatever it meets and has sparks of its own: at four a second, motes (a draw each) would crowd the frame.
 */
const ANSWERS: Record<ProjectileKind, { cast: PowerCue; impact: PowerCue | null; settle: PowerCue | null; motes: boolean }> = {
  ember: { cast: 'cast', impact: null, settle: 'land', motes: true },
  bolt: { cast: 'boltCast', impact: 'boltHit', settle: null, motes: false },
};

export class Powers {
  readonly traces: ListenTraces;
  readonly orbs: Projectiles;
  private readonly embers = new EmberOrbs();
  /** leaves and petals a landing knocks loose */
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
  /** where a cast leaves her: her hand, or the tip of her staff */
  private readonly hand = new THREE.Vector3();
  private readonly tip = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private readonly velocity = new THREE.Vector3();
  private readonly eye = new THREE.Vector3();
  private readonly ray = new THREE.Vector3();
  private readonly targets: THREE.Vector3[] = [];
  private targetCount = 0;
  private readonly view: FrameView;
  /** where a cast would go now: the mission target aim assist has, or where an unaided one comes down or goes out */
  readonly aimPoint = new THREE.Vector3();
  /** aim assist has a target (the reticle settles on it) */
  aimLocked = false;
  /** casting is hers and she may act: the reticle shows */
  aimShown = false;

  constructor(private readonly host: PowerHost) {
    this.traces = new ListenTraces(host.groundAt);
    this.orbs = new Projectiles(host.probe, { ember: this.embers, bolt: new StaffBolts() });
    this.scatter = new OrbScatter(host.groundAt);
    this.view = { camera: host.camera, still: false, staffTip: null };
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

  /** what a click casts now */
  private get spec(): ProjectileSpec {
    return projectileFor(this.host.sage().transformed);
  }

  /** a power is hers: light gathers around her with a soft chime (a fade, with reduced motion) */
  earned() {
    const { position } = this.host.sage();
    this.host.ambience.power('earned');
    const chest = position.clone().setY(position.y + 1.1);
    this.embers.flashAt(chest);
    if (this.still) return;
    this.host.motes.swirl(() => position, 46, 3.4, 'ember');
    this.host.motes.swirl(() => position, 18, 3.4, 'rhodo');
  }

  /**
   * Cast the way the camera looks, if she has the power and may act; false otherwise or while it recharges. A
   * mission target near the camera's ray draws it (aim assist), so aiming is never a test of reflexes.
   */
  cast(now: number): boolean {
    if (!this.usable().orb || !this.host.canAct()) return false;
    const spec = this.spec;
    const target = this.assisted(spec);
    if (target) return this.castAt(target, now);
    this.placeLaunch(spec);
    this.host.camera.getWorldDirection(this.look);
    return this.send(spec, now);
  }

  /** the mission target nearest the camera's ray, if one is near enough to it */
  private assisted(spec: ProjectileSpec): THREE.Vector3 | null {
    this.targetCount = this.host.aimTargets(this.targets, spec.assistRange);
    if (this.targetCount === 0) return null;
    this.host.camera.getWorldPosition(this.eye);
    this.host.camera.getWorldDirection(this.ray);
    const i = pickAimTarget(this.eye, this.ray, this.host.sage().position, this.targets, spec.assistRadians, spec.assistRange, this.targetCount);
    return i >= 0 ? this.targets[i]! : null;
  }

  /** where the reticle goes: on the assisted target, or where an unaided cast would come down or go out */
  private updateAim() {
    this.aimShown = this.usable().orb && this.host.canAct();
    if (!this.aimShown) return;
    const spec = this.spec;
    const target = this.assisted(spec);
    this.aimLocked = target !== null;
    if (target) {
      this.aimPoint.copy(target);
      return;
    }
    this.placeLaunch(spec);
    this.host.camera.getWorldDirection(this.look);
    launchVelocity(spec, this.look, this.velocity);
    // walk its path until it meets the ground (or goes out), as the cast would
    const stride = AIM_STRIDE / spec.speed;
    for (let t = stride; t <= spec.lifeSeconds; t += stride) {
      projectileAt(spec, this.hand, this.velocity, t, this.aimPoint);
      if (this.aimPoint.y <= this.host.groundAt(this.aimPoint.x, this.aimPoint.z)) break;
    }
  }

  /** debug and the on-foot bot: a cast aimed as a player would aim it to reach `target` */
  castToward(target: { x: number; y: number; z: number }, now: number): boolean {
    if (!this.usable().orb || !this.host.canAct()) return false;
    return this.castAt(target, now);
  }

  /** a cast that reaches `target`, whether or not the power is hers (debug and captures) */
  castAt(target: { x: number; y: number; z: number }, now: number): boolean {
    const spec = this.spec;
    this.placeLaunch(spec);
    lookToReach(spec, this.hand, target, this.look);
    return this.send(spec, now);
  }

  /** where it leaves her: just in front of her right shoulder, or the tip of her staff */
  private placeLaunch(spec: ProjectileSpec) {
    if (spec.from === 'staff' && this.host.staffTip(this.hand)) return;
    const { position, heading } = this.host.sage();
    this.hand.set(position.x + Math.sin(heading) * 0.35 - Math.cos(heading) * 0.22, position.y + 1.35, position.z + Math.cos(heading) * 0.35 + Math.sin(heading) * 0.22);
  }

  private send(spec: ProjectileSpec, now: number): boolean {
    if (!this.orbs.cast(spec, this.hand, this.look, now, this.still)) return false;
    this.host.ambience.power(ANSWERS[spec.kind].cast);
    if (spec.from === 'staff') this.host.thrustStaff();
    return true;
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
    this.view.still = this.still;
    this.view.staffTip = this.host.staffTip(this.tip) ? this.tip : null;
    this.orbs.update(dt, this.view, this.react);
    this.scatter.update(dt);
    if (this.touchLeft > 0) {
      this.touchLeft = Math.max(0, this.touchLeft - dt);
      world.touch.value.w = Math.min(1, (this.touchLeft / GLASS_TOUCH.seconds) * 1.6);
    }
  }

  /** the world's own answer to a landing, whatever a mission makes of it */
  private readonly react = (hit: OrbHit, spec: ProjectileSpec) => {
    const { ambience, motes, world } = this.host;
    const answer = ANSWERS[spec.kind];
    // its own point: the bird, the scatter and the motes each keep it for a while
    const at = new THREE.Vector3(hit.point.x, hit.point.y, hit.point.z);
    this.host.startle(at);
    if (answer.impact) ambience.power(answer.impact);
    const settle = () => answer.settle && ambience.power(answer.settle);
    const swirl = (count: number, seconds: number, color: 'ember' | 'rhodo') => {
      if (answer.motes && !this.still) motes.swirl(() => at, count, seconds, color);
    };
    switch (hit.target) {
      case 'glassTree':
        ambience.power('glass');
        world.touch.value.set(at.x, at.z, GLASS_TOUCH.radius, 1);
        this.touchLeft = GLASS_TOUCH.seconds;
        swirl(10, 1.6, 'rhodo');
        break;
      case 'water':
        ambience.power('water');
        swirl(12, 1.2, 'ember');
        break;
      case 'jar':
        ambience.power('glass');
        break;
      case 'tree':
        // a healed tree: a few leaves and petals shaken loose from its crown
        settle();
        this.scatter.shake(at, world.hollowAtPoint(at.x, at.z));
        swirl(4, 0.9, 'ember');
        break;
      case 'rhodo':
        // a thicket answers with a little burst of its own blossom
        settle();
        this.scatter.bloom(at, world.hollowAtPoint(at.x, at.z));
        swirl(10, 1.4, 'rhodo');
        break;
      case 'animal':
      case 'ground':
        settle();
        swirl(5, 1, 'ember');
        break;
    }
  };
}
