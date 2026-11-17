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
  walkSpeed: 1.9,
  runSpeed: 4.6,
  accelSeconds: 0.14,
  turnRate: 15,
  radius: 0.32,
};

type Locomotion = 'idle' | 'walk' | 'jog';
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

  place(x: number, z: number, yaw: number, ground: Ground) {
    this.root.position.set(x, ground.heightAt(x, z), z);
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
    pos.set(fixed.x, pos.y + (groundY - pos.y) * (1 - Math.exp(-dt * 20)), fixed.z);
    this.root.rotation.y = this.heading;
    this.animate(dt);
  }

  private animate(dt: number) {
    const moving = smoothstep01(this.speed / (MOVEMENT.walkSpeed * 0.6));
    const running = smoothstep01((this.speed - MOVEMENT.walkSpeed) / (MOVEMENT.runSpeed - MOVEMENT.walkSpeed));
    const weights: Record<Locomotion, number> = { idle: 1 - moving, walk: moving * (1 - running), jog: moving * running };
    const stride = this.strides.walk * (1 - running) + this.strides.jog * running;
    const before = this.phase;
    this.phase = (this.phase + (dt * this.speed) / stride) % 1;
    if (this.speed > 0.4 && Math.floor(before * 2) !== Math.floor(this.phase * 2)) this.onStep?.(running > 0.5);
    for (const name of LOCOMOTION) {
      const a = this.actions[name];
      a.setEffectiveWeight(weights[name]);
      if (name !== 'idle') a.time = this.phase * a.getClip().duration;
    }
    this.mixer.update(dt);
  }
}
