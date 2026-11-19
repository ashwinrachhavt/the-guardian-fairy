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

export type Ground = {
  heightAt(x: number, z: number): number;
  /** the height she would stand at with her feet (a disc of `radius`) here: the terrain, or the top of a rock or log */
  standAt(x: number, z: number, radius: number): number;
  resolve(x: number, z: number, radius: number): { x: number; z: number };
  contains(x: number, z: number, margin: number): boolean;
};

/** one locomotion clip: its duration and the speed (m/s) its root motion was authored at */
export type ClipInfo = { duration: number; speed: number };

export const MOVEMENT = {
  walkSpeed: 2.4,
  runSpeed: 5.8,
  accelSeconds: 0.14,
  turnRate: 15,
  radius: 0.32,
  /** take-off speed and gravity: a hop of about 0.8 m that lasts about 0.7 s */
  jumpSpeed: 4.4,
  gravity: 12,
  /** the tallest ledge she walks straight up; anything higher has to be jumped onto */
  stepUp: 0.35,
  /** in the air she can only move onto what is already under her feet */
  airStepUp: 0.08,
  /** a drop deeper than this is a fall, not a step down */
  dropHeight: 0.45,
  /** the disc of her feet that looks for support, as a share of her radius */
  feetShare: 0.6,
};

/**
 * Trunks and thickets are walls at any height, so no gate can be jumped. Rocks, logs and stumps are solid: she walks
 * up the low ones, has to jump onto the taller ones, and falls when she steps off an edge.
 */
type Air = { grounded: boolean; vy: number; landing: number };
/** when the way ahead is too high, she slides along it: these turns (radians) are tried in order */
const SLIDE_TURNS = [0, 0.9, -0.9, 1.45, -1.45] as const;
const LAND_SECONDS = 0.35;
/** how long her arm takes to come up to carry, or to let go (s) */
const CARRY_SECONDS = 0.3;

type Locomotion = 'idle' | 'walk' | 'jog';
type AirClip = 'jump_start' | 'fall' | 'land';
const AIR_CLIPS: readonly AirClip[] = ['jump_start', 'fall', 'land'];
const LOCOMOTION: readonly Locomotion[] = ['idle', 'walk', 'jog'];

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
  private readonly airborne: Air = { grounded: true, vy: 0, landing: 0 };
  /** how much of the body the jump clips own, 0..1 */
  private airWeight = 0;

  private readonly body: THREE.MeshStandardMaterial;
  /** the guardian's layered clothes: built once, shown when she has become the forest's guardian */
  private readonly guardian: THREE.Object3D[];
  private readonly carryPose: CarryPose;
  private carrying = false;
  /** how far her arm has come up to carry, 0..1 */
  private carryAmount = 0;

  constructor(gltf: GLTF, clips: Record<string, ClipInfo>, look: { curls: number }) {
    const model = gltf.scene;
    const frame = headFrame(model);
    addGlasses(frame);
    addCurls(frame, look.curls);
    this.guardian = addGuardianClothes(model, frame);
    darkenBaseHair(model);
    this.body = findBodyMaterial(model);
    model.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
    });
    this.root.add(model);
    this.carryPose = new CarryPose(this.root, model);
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

  get position(): THREE.Vector3 {
    return this.root.position;
  }

  /** the heading as a camera yaw. Model forward is (sin h, 0, cos h); camera forward is (sin y, 0, -cos y). */
  get headingAsYaw(): number {
    return Math.PI - this.heading;
  }

  get inAir(): boolean {
    return !this.airborne.grounded;
  }

  place(x: number, z: number, yaw: number, ground: Ground) {
    this.root.position.set(x, ground.standAt(x, z, MOVEMENT.radius * MOVEMENT.feetShare), z);
    Object.assign(this.airborne, { grounded: true, vy: 0, landing: 0 });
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
    const air = this.airborne;
    const feet = MOVEMENT.radius * MOVEMENT.feetShare;
    const reach = pos.y + (air.grounded ? MOVEMENT.stepUp : MOVEMENT.airStepUp);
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
    if (intent.jump && air.grounded) Object.assign(air, { grounded: false, vy: MOVEMENT.jumpSpeed });
    if (!air.grounded) {
      pos.y += air.vy * dt;
      air.vy -= MOVEMENT.gravity * dt;
      if (pos.y <= support && air.vy <= 0) {
        pos.y = support;
        Object.assign(air, { grounded: true, vy: 0, landing: LAND_SECONDS });
        this.onStep?.(false);
      }
    } else {
      air.landing = Math.max(0, air.landing - dt);
      // stepping off an edge is a fall; anything gentler she eases onto
      if (support < pos.y - MOVEMENT.dropHeight) Object.assign(air, { grounded: false, vy: 0 });
      else pos.y += (support - pos.y) * (1 - Math.exp(-dt * 20));
    }
    this.root.rotation.y = this.heading;
    this.animate(dt);
  }

  private animate(dt: number) {
    const moving = smoothstep01(this.speed / (MOVEMENT.walkSpeed * 0.6));
    const running = smoothstep01((this.speed - MOVEMENT.walkSpeed) / (MOVEMENT.runSpeed - MOVEMENT.walkSpeed));
    // the jump clips: rising scrubs the take-off, falling holds the fall loop, landing plays the first part of `land`
    const { vy, landing } = this.airborne;
    const rising = this.inAir && vy > 0;
    const wantAir = this.inAir ? 1 : landing > 0 ? landing / LAND_SECONDS : 0;
    this.airWeight += (wantAir - this.airWeight) * (1 - Math.exp(-dt * 18));
    const airPart: Record<AirClip, number> = { jump_start: rising ? 1 : 0, fall: this.inAir && !rising ? 1 : 0, land: !this.inAir && landing > 0 ? 1 : 0 };
    const rise = 1 - Math.max(0, vy) / MOVEMENT.jumpSpeed;
    for (const name of AIR_CLIPS) {
      const a = this.air[name];
      a.setEffectiveWeight(this.airWeight * airPart[name]);
      const d = a.getClip().duration;
      if (name === 'jump_start') a.time = (0.35 + 0.4 * rise) * d;
      else if (name === 'fall') a.time = (a.time + dt) % d;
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
    this.mixer.update(dt);
    this.carryAmount = THREE.MathUtils.clamp(this.carryAmount + (this.carrying ? dt : -dt) / CARRY_SECONDS, 0, 1);
    this.carryPose.apply(smoothstep01(this.carryAmount) * ground);
  }
}
