/**
 * Sage's body: movement with weight, ground following, collision, and locomotion animation.
 * Walk and run clips share one stride phase (as in Island's Player.ts, MIT) so planted feet don't slide
 * when the blend changes speed.
 */
import * as THREE from 'three/webgpu';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { addGuardianClothes } from './guardian';
import type { Intent } from '../core/Input';
import { addCurls, addGlasses, darkenBaseHair, findBodyMaterial, headFrame } from './appearance';
import { CarryPose } from './carryPose';
import { FloatPose } from './floatPose';
import { buildStaff, type Staff } from './staff';
import { StaffPose } from './staffPose';
import { NO_LEVITATION, VERTICAL, isAirborne, stepVertical, verticalSpeed, type Body, type Levitation, type VerticalKind } from './movement';

export type Ground = {
  heightAt(x: number, z: number): number;
  /** the height she would stand at with her feet (a disc of `radius`) here: the terrain, or the top of a rock or log */
  standAt(x: number, z: number, radius: number): number;
  resolve(x: number, z: number, radius: number): { x: number; z: number };
  contains(x: number, z: number, margin: number): boolean;
  /** the highest her feet may rise at this spot (rock overhead); absent where the sky is open */
  roofAt?(x: number, z: number): number;
};

/** one locomotion clip: its duration and the speed (m/s) its root motion was authored at */
export type ClipInfo = { duration: number; speed: number };

export const MOVEMENT = {
  walkSpeed: 2.4,
  runSpeed: 5.8,
  accelSeconds: 0.14,
  turnRate: 15,
  radius: 0.32,
  jumpSpeed: VERTICAL.jumpSpeed,
  /** the tallest ledge she walks straight up; anything higher has to be jumped onto */
  stepUp: 0.35,
  /** in the air she can only move onto what is already under her feet */
  airStepUp: 0.08,
  /** the disc of her feet that looks for support, as a share of her radius */
  feetShare: 0.6,
};

/**
 * Trunks and thickets are walls at any height, so no gate can be jumped. Rocks, logs and stumps are solid: she walks
 * up the low ones, has to jump onto the taller ones, and falls when she steps off an edge.
 */
/** when the way ahead is too high, she slides along it: these turns (radians) are tried in order */
const SLIDE_TURNS = [0, 0.9, -0.9, 1.45, -1.45] as const;
const LAND_SECONDS = VERTICAL.landSeconds;
/** the fall clip runs this much slower while she floats, so hovering reads as weightless */
const FLOAT_CLIP_RATE = 0.35;
/** while she floats the idle carries her body, so she hangs upright and calm; the float pose shapes her limbs */
const FLOAT_AIR_WEIGHT = 0.12;
/** how quickly the float pose comes and goes (s, time constant) */
const FLOAT_POSE_SECONDS = 0.25;
/** hovering, she bobs gently (m, s per breath); gliding, the bob fades as she sinks */
const HOVER_BOB = { meters: 0.05, seconds: 2.6 };
/** how long her arm takes to come up to carry, or to let go (s) */
const CARRY_SECONDS = 0.3;
/** how long her left arm takes to close on the staff once it is hers (s) */
const STAFF_SECONDS = 0.4;
/** the staff's light flares as a bolt leaves it, by this much, and settles over this long (s) */
const STAFF_FLARE = { level: 3, seconds: 0.3 };

type Locomotion = 'idle' | 'walk' | 'jog';
type AirClip = 'jump_start' | 'fall' | 'land';
const AIR_CLIPS: readonly AirClip[] = ['jump_start', 'fall', 'land'];
const LOCOMOTION: readonly Locomotion[] = ['idle', 'walk', 'jog'];

/** below this a part of her model casts no shadow (the face's small pieces, a few to a hundred triangles each) */
const SHADOW_MIN_TRIANGLES = 300;
const triangleCount = (g: THREE.BufferGeometry) => (g.index?.count ?? g.attributes.position?.count ?? 0) / 3;

const smoothstep01 = (v: number) => {
  const t = THREE.MathUtils.clamp(v, 0, 1);
  return t * t * (3 - 2 * t);
};

export class Player {
  readonly root = new THREE.Group();
  heading = 0;
  speed = 0;
  private phase = 0;
  /** called on each footfall (two per stride) */
  onStep: ((running: boolean) => void) | null = null;
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions: Record<Locomotion, THREE.AnimationAction>;
  private readonly strides: { walk: number; jog: number };
  private readonly air: Record<AirClip, THREE.AnimationAction>;
  /** her height and vertical state (movement.ts); `root.position.y` follows it */
  private readonly motion: Body = { y: 0, vertical: { kind: 'grounded', landing: 0 } };
  private readonly levitation: Levitation = { ...NO_LEVITATION };
  /** how much of the body the jump clips own, 0..1 */
  private airWeight = 0;

  private readonly body: THREE.MeshStandardMaterial;
  /** the guardian's layered clothes and, last, her staff: built once, shown when she has become the forest's guardian */
  private readonly guardian: THREE.Object3D[];
  private readonly staff: Staff;
  private readonly staffPose: StaffPose;
  /** how far her left hand has closed on the staff, 0..1 */
  private staffAmount = 0;
  /** seconds since a bolt last left the staff */
  private sinceBolt = Infinity;
  private readonly staffTipAt = new THREE.Vector3();
  private readonly carryPose: CarryPose;
  private carrying = false;
  /** how far her arm has come up to carry, 0..1 */
  private carryAmount = 0;
  private readonly floatPose: FloatPose;
  /** how much she is floating, 0..1, eased */
  private floatAmount = 0;
  /** how much of the hover's bob she has, 0..1, eased */
  private bobAmount = 0;
  private bobClock = 0;
  private readonly model: THREE.Object3D;

  constructor(gltf: GLTF, clips: Record<string, ClipInfo>, look: { curls: number; staffShadow: boolean }) {
    const model = gltf.scene;
    const frame = headFrame(model);
    addGlasses(frame);
    addCurls(frame, look.curls);
    const clothes = addGuardianClothes(model, frame);
    darkenBaseHair(model);
    this.body = findBodyMaterial(model);
    model.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      // eyes, teeth, lashes and brows sit inside her silhouette: each would be one more skinned draw in the shadow pass
      mesh.castShadow = triangleCount(mesh.geometry) >= SHADOW_MIN_TRIANGLES;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
    });
    this.root.add(model);
    this.carryPose = new CarryPose(this.root, model);
    this.floatPose = new FloatPose(this.root, model);
    this.staffPose = new StaffPose(this.root, model);
    this.staff = buildStaff(look.staffShadow);
    this.staff.mesh.visible = false;
    this.staffPose.grip.add(this.staff.mesh);
    // woven on last: the forest dresses her, then puts the staff in her hand
    this.guardian = [...clothes, this.staff.mesh];
    this.model = model;
    this.mixer = new THREE.AnimationMixer(model);
    const action = (name: Locomotion) => {
      const clip = gltf.animations.find((a) => a.name === name);
      if (!clip) throw new Error(`character is missing the "${name}" clip`);
      const a = this.mixer.clipAction(clip);
      a.play();
      a.setEffectiveWeight(name === 'idle' ? 1 : 0);
      if (name !== 'idle') a.timeScale = 0;
      return a;
    };
    this.actions = { idle: action('idle'), walk: action('walk'), jog: action('jog') };
    const airAction = (name: AirClip) => {
      const clip = gltf.animations.find((a) => a.name === name);
      if (!clip) throw new Error(`character is missing the "${name}" clip`);
      const a = this.mixer.clipAction(clip);
      a.play();
      a.setEffectiveWeight(0);
      a.timeScale = 0;
      return a;
    };
    this.air = { jump_start: airAction('jump_start'), fall: airAction('fall'), land: airAction('land') };
    const stride = (name: 'walk' | 'jog') => {
      const info = clips[name];
      if (!info) throw new Error(`no clip info for "${name}"`);
      return info.speed * info.duration;
    };
    this.strides = { walk: stride('walk'), jog: stride('jog') };
  }

  /** swap the body albedo for an outfit painted on the same UV layout */
  wear(texture: THREE.Texture, guardian = false) {
    for (const piece of this.guardian) piece.visible = guardian;
    this.body.map = texture;
    this.body.needsUpdate = true;
  }

  /** how many of the guardian's pieces are showing (0 = none): they arrive one by one as the forest changes her */
  revealGuardian(count: number) {
    this.guardian.forEach((piece, i) => (piece.visible = i < count));
  }

  get guardianPieces(): number {
    return this.guardian.length;
  }

  /**
   * Hold her right hand cupped in front of her waist (over idle, walk and run; a jump takes the arm back until she
   * lands), or let the arm go back to the clips.
   */
  setCarrying(on: boolean) {
    this.carrying = on;
  }

  /**
   * Follows her right palm at unit scale: +Y out of the palm, +Z along the fingers. Parent a carried thing to it.
   * It follows the hand whether or not she is carrying.
   */
  get handAnchor(): THREE.Object3D {
    return this.carryPose.anchor;
  }

  /** the tip of her staff as her pose last left it (world) written to `out`; false while she has no staff */
  staffTip(out: THREE.Vector3): boolean {
    if (!this.staff.mesh.visible) return false;
    out.copy(this.staffTipAt);
    return true;
  }

  /** a bolt leaves the staff: her arm goes out with it and its light flares */
  thrustStaff() {
    this.sinceBolt = 0;
    this.staffPose.thrust();
  }

  get position(): THREE.Vector3 {
    return this.root.position;
  }

  /** the heading as a camera yaw. Model forward is (sin h, 0, cos h); camera forward is (sin y, 0, -cos y). */
  get headingAsYaw(): number {
    return Math.PI - this.heading;
  }

  /** how much she is floating (levitating or gliding), 0..1, eased: the camera pulls back by it */
  get floating(): number {
    return this.floatAmount;
  }

  get inAir(): boolean {
    return isAirborne(this.motion.vertical);
  }

  /** grounded, jumping, falling, levitating or gliding */
  get movementState(): VerticalKind {
    return this.motion.vertical.kind;
  }

  /**
   * The forest's gift of levitation (E22): while it is on, holding Space in the air lifts her to `ceilingMeters`
   * above what is under her, and letting go glides her down. Off, Space is a plain hop.
   */
  setLevitation(next: Levitation) {
    this.levitation.enabled = next.enabled;
    this.levitation.ceilingMeters = Math.max(0, next.ceilingMeters);
  }

  place(x: number, z: number, yaw: number, ground: Ground) {
    this.root.position.set(x, ground.standAt(x, z, MOVEMENT.radius * MOVEMENT.feetShare), z);
    this.motion.y = this.root.position.y;
    this.motion.vertical = { kind: 'grounded', landing: 0 };
    this.heading = Math.PI - yaw;
    this.speed = 0;
    this.root.rotation.y = this.heading;
  }

  update(dt: number, intent: Intent, cameraYaw: number, ground: Ground) {
    const fx = Math.sin(cameraYaw);
    const fz = -Math.cos(cameraYaw);
    const rx = Math.cos(cameraYaw);
    const rz = Math.sin(cameraYaw);
    const dx = fx * intent.moveY + rx * intent.moveX;
    const dz = fz * intent.moveY + rz * intent.moveX;
    const input = Math.min(1, Math.hypot(dx, dz));
    if (input > 1e-3) {
      const want = Math.atan2(dx, dz);
      const diff = Math.atan2(Math.sin(want - this.heading), Math.cos(want - this.heading));
      this.heading += diff * (1 - Math.exp(-dt * MOVEMENT.turnRate));
    }
    const target = input * (intent.run ? MOVEMENT.runSpeed : MOVEMENT.walkSpeed);
    this.speed += (target - this.speed) * (1 - Math.exp(-dt / (MOVEMENT.accelSeconds / 3)));
    if (this.speed < 0.01 && target === 0) this.speed = 0;

    const pos = this.root.position;
    const feet = MOVEMENT.radius * MOVEMENT.feetShare;
    // sideways, every state meets the same walls: trunks, thickets, the mist and the valley's edge stop her at any height
    const reach = pos.y + (this.inAir ? MOVEMENT.airStepUp : MOVEMENT.stepUp);
    const step = this.speed * dt;
    let support = ground.standAt(pos.x, pos.z, feet);
    if (step > 0) {
      for (const turn of SLIDE_TURNS) {
        const h = this.heading + turn;
        const len = step * Math.cos(turn);
        const nx = pos.x + Math.sin(h) * len;
        const nz = pos.z + Math.cos(h) * len;
        if (!ground.contains(nx, nz, 2)) continue;
        const fixed = ground.resolve(nx, nz, MOVEMENT.radius);
        const there = ground.standAt(fixed.x, fixed.z, feet);
        if (there > reach) continue;
        pos.x = fixed.x;
        pos.z = fixed.z;
        support = there;
        break;
      }
    }
    const wasAirborne = this.inAir;
    this.motion.y = pos.y;
    stepVertical(this.motion, { dt, jumpPressed: intent.jump, jumpHeld: intent.jumpHeld, support, levitation: this.levitation, roof: ground.roofAt?.(pos.x, pos.z) });
    pos.y = this.motion.y;
    if (wasAirborne && !this.inAir) this.onStep?.(false);
    this.root.rotation.y = this.heading;
    this.animate(dt);
  }

  private animate(dt: number) {
    const floating = this.motion.vertical.kind === 'levitating' || this.motion.vertical.kind === 'gliding';
    // floating, her legs do not walk: she drifts in the idle pose whatever her speed
    const moving = floating ? 0 : smoothstep01(this.speed / (MOVEMENT.walkSpeed * 0.6));
    const running = smoothstep01((this.speed - MOVEMENT.walkSpeed) / (MOVEMENT.runSpeed - MOVEMENT.walkSpeed));
    // the jump clips: rising scrubs the take-off, falling holds the fall loop, landing plays the first part of `land`;
    // levitating and gliding hold the fall loop, slowed so she floats
    const state = this.motion.vertical;
    const vy = verticalSpeed(state);
    const landing = state.kind === 'grounded' ? state.landing : 0;
    const rising = state.kind === 'jumping';
    const wantAir = floating ? FLOAT_AIR_WEIGHT : this.inAir ? 1 : landing > 0 ? landing / LAND_SECONDS : 0;
    this.airWeight += (wantAir - this.airWeight) * (1 - Math.exp(-dt * 18));
    const airPart: Record<AirClip, number> = { jump_start: rising ? 1 : 0, fall: this.inAir && !rising ? 1 : 0, land: !this.inAir && landing > 0 ? 1 : 0 };
    const rise = 1 - Math.max(0, vy) / MOVEMENT.jumpSpeed;
    for (const name of AIR_CLIPS) {
      const a = this.air[name];
      a.setEffectiveWeight(this.airWeight * airPart[name]);
      const d = a.getClip().duration;
      if (name === 'jump_start') a.time = (0.35 + 0.4 * rise) * d;
      else if (name === 'fall') a.time = (a.time + dt * (floating ? FLOAT_CLIP_RATE : 1)) % d;
      else a.time = (1 - landing / LAND_SECONDS) * 0.45 * d;
    }
    const ground = 1 - this.airWeight;
    const weights: Record<Locomotion, number> = { idle: (1 - moving) * ground, walk: moving * (1 - running) * ground, jog: moving * running * ground };
    const stride = this.strides.walk * (1 - running) + this.strides.jog * running;
    const before = this.phase;
    this.phase = (this.phase + (dt * this.speed) / stride) % 1;
    if (this.speed > 0.4 && !this.inAir && Math.floor(before * 2) !== Math.floor(this.phase * 2)) this.onStep?.(running > 0.5);
    for (const name of LOCOMOTION) {
      const a = this.actions[name];
      a.setEffectiveWeight(weights[name]);
      if (name !== 'idle') a.time = this.phase * a.getClip().duration;
    }
    this.carryPose.release();
    this.floatPose.release();
    this.staffPose.release();
    this.mixer.update(dt);
    this.carryAmount = THREE.MathUtils.clamp(this.carryAmount + (this.carrying ? dt : -dt) / CARRY_SECONDS, 0, 1);
    const carry = smoothstep01(this.carryAmount);
    this.floatAmount += ((floating ? 1 : 0) - this.floatAmount) * (1 - Math.exp(-dt / FLOAT_POSE_SECONDS));
    const held = this.staff.mesh.visible;
    this.staffAmount = THREE.MathUtils.clamp(this.staffAmount + (held ? dt : -dt) / STAFF_SECONDS, 0, 1);
    const staff = smoothstep01(this.staffAmount);
    const float = smoothstep01(this.floatAmount);
    this.floatPose.apply(dt, float, { left: 1 - staff, right: 1 - carry });
    this.carryPose.apply(carry * ground);
    this.staffPose.apply(dt, staff, running * moving, float);
    this.sinceBolt += dt;
    this.staff.level.value = 1 + STAFF_FLARE.level * Math.max(0, 1 - this.sinceBolt / STAFF_FLARE.seconds) ** 2;
    if (held) this.staff.tip.getWorldPosition(this.staffTipAt);
    // the bob rides on the model, not on her height: the vertical state stays exact
    this.bobAmount += ((state.kind === 'levitating' ? 1 : 0) - this.bobAmount) * (1 - Math.exp(-dt / 0.6));
    this.bobClock = (this.bobClock + dt) % HOVER_BOB.seconds;
    this.model.position.y = Math.sin((this.bobClock / HOVER_BOB.seconds) * Math.PI * 2) * HOVER_BOB.meters * this.bobAmount;
  }
}
