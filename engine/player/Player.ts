/**
 * Sage's body: movement with weight, ground following, collision, and locomotion animation.
 * Walk and run clips share one stride phase (as in Island's Player.ts, MIT) so planted feet don't slide
 * when the blend changes speed.
 */
import * as THREE from 'three/webgpu';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { Intent } from '../core/Input';
import { addCurls, addGlasses, darkenBaseHair, findBodyMaterial, headFrame } from './appearance';

export type Ground = {
  heightAt(x: number, z: number): number;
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
};

/** a jump never lifts her over anything: walls, logs and thickets still block her sideways, so no gate can be skipped */
type Air = { height: number; vy: number; landing: number };
const LAND_SECONDS = 0.35;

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
  private readonly airborne: Air = { height: 0, vy: 0, landing: 0 };
  /** how much of the body the jump clips own, 0..1 */
  private airWeight = 0;

  private readonly body: THREE.MeshStandardMaterial;

  constructor(gltf: GLTF, clips: Record<string, ClipInfo>, look: { curls: number }) {
    const model = gltf.scene;
    const frame = headFrame(model);
    addGlasses(frame);
    addCurls(frame, look.curls);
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
  wear(texture: THREE.Texture) {
    this.body.map = texture;
    this.body.needsUpdate = true;
  }

  get position(): THREE.Vector3 {
    return this.root.position;
  }

  /** the heading as a camera yaw. Model forward is (sin h, 0, cos h); camera forward is (sin y, 0, -cos y). */
  get headingAsYaw(): number {
    return Math.PI - this.heading;
  }

  get inAir(): boolean {
    return this.airborne.height > 0 || this.airborne.vy > 0;
  }

  place(x: number, z: number, yaw: number, ground: Ground) {
    this.root.position.set(x, ground.heightAt(x, z), z);
    Object.assign(this.airborne, { height: 0, vy: 0, landing: 0 });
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
    let nx = pos.x + Math.sin(this.heading) * this.speed * dt;
    let nz = pos.z + Math.cos(this.heading) * this.speed * dt;
    if (!ground.contains(nx, nz, 2)) {
      nx = pos.x;
      nz = pos.z;
    }
    const fixed = ground.resolve(nx, nz, MOVEMENT.radius);
    const groundY = ground.heightAt(fixed.x, fixed.z);
    const air = this.airborne;
    if (intent.jump && !this.inAir) air.vy = MOVEMENT.jumpSpeed;
    if (this.inAir) {
      air.height += air.vy * dt;
      air.vy -= MOVEMENT.gravity * dt;
      if (air.height <= 0) {
        Object.assign(air, { height: 0, vy: 0, landing: LAND_SECONDS });
        this.onStep?.(false);
      }
    } else air.landing = Math.max(0, air.landing - dt);
    // in the air she rides the ground plus her height; on the ground she eases onto it
    const settledY = pos.y + (groundY - pos.y) * (1 - Math.exp(-dt * 20));
    pos.set(fixed.x, air.height > 0 ? groundY + air.height : settledY, fixed.z);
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
    this.mixer.update(dt);
  }
}
