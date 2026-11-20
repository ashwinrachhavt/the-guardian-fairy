/**
 * The soft wisp under Sage's feet while she levitates or glides: rhododendron petals and ember motes that slip away
 * below her and fade (SCOPE_PLAN §3; DESIGN_SYSTEM §4: the only magic colours). No wings.
 * A fixed pool of sprites: nothing is allocated after construction. Reduced motion keeps a few motes that fall
 * straight and fade, with no flutter.
 */
import * as THREE from 'three/webgpu';
import { uv, vec2, vec3 } from 'three/tsl';
import { mulberry32 } from '../core/random';
import { MOTE_COLORS } from './Motes';

const POOL = 56;
/** new petals and motes per second while she floats */
const RATE = { full: 40, reduced: 8 } as const;
/** every this many is a petal; the rest are ember motes */
const PETAL_EVERY = 3;

export class LevitationWisp {
  readonly group = new THREE.Group();
  /** fewer motes, falling straight, when the player asked for less motion */
  reducedMotion: boolean;
  private readonly sprites: THREE.Sprite[] = [];
  private readonly age = new Float32Array(POOL).fill(Infinity);
  private readonly life = new Float32Array(POOL);
  private readonly size = new Float32Array(POOL);
  private readonly velocity = new Float32Array(POOL * 3);
  private readonly flutter = new Float32Array(POOL);
  private readonly rand = mulberry32(17);
  private next = 0;
  private owed = 0;
  private spawned = 0;

  constructor() {
    this.group.name = 'levitation-wisp';
    this.reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const soft = uv().sub(0.5).length().mul(2).oneMinus().clamp(0, 1);
    const mote = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const ember = new THREE.Color(MOTE_COLORS.ember);
    mote.colorNode = vec3(ember.r, ember.g, ember.b).mul(2);
    mote.opacityNode = soft.mul(soft);
    // a petal: a soft oval, less glow than the motes so it reads as a thing and not a light
    const petal = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false });
    const pink = new THREE.Color(MOTE_COLORS.rhodo);
    petal.colorNode = vec3(pink.r, pink.g, pink.b).mul(1.35);
    const oval = uv().sub(0.5).mul(vec2(2.6, 1.7)).length().oneMinus().clamp(0, 1);
    petal.opacityNode = oval.mul(1.6).clamp(0, 0.9);
    for (let i = 0; i < POOL; i++) {
      const sprite = new THREE.Sprite(i % PETAL_EVERY === 0 ? petal : mote);
      sprite.visible = false;
      sprite.frustumCulled = false;
      this.sprites.push(sprite);
      this.group.add(sprite);
    }
  }

  /** `feet` is where she is (her root); `floating` is whether she is levitating or gliding */
  update(dt: number, feet: THREE.Vector3, floating: boolean) {
    if (floating) {
      this.owed += dt * (this.reducedMotion ? RATE.reduced : RATE.full);
      while (this.owed >= 1) {
        this.owed -= 1;
        this.spawn(feet);
      }
    } else this.owed = 0;
    for (let i = 0; i < POOL; i++) {
      const sprite = this.sprites[i]!;
      if (this.age[i]! >= this.life[i]!) {
        sprite.visible = false;
        continue;
      }
      const age = (this.age[i] = this.age[i]! + dt);
      const k = age / this.life[i]!;
      if (k >= 1) {
        sprite.visible = false;
        continue;
      }
      const v = i * 3;
      const p = sprite.position;
      p.x += this.velocity[v]! * dt;
      p.y += this.velocity[v + 1]! * dt;
      p.z += this.velocity[v + 2]! * dt;
      if (!this.reducedMotion) {
        // petals rock side to side as they settle; motes curl a little
        const sway = Math.sin(age * 5 + this.flutter[i]!) * (i % PETAL_EVERY === 0 ? 0.35 : 0.12) * dt;
        p.x += sway * Math.cos(this.flutter[i]!);
        p.z += sway * Math.sin(this.flutter[i]!);
      }
      const fade = Math.min(1, k * 8) * (1 - k) * (1 - k);
      sprite.scale.setScalar(this.size[i]! * fade + 0.004);
    }
  }

  private spawn(feet: THREE.Vector3) {
    const i = this.next;
    this.next = (this.next + 1) % POOL;
    this.spawned++;
    const r = this.rand;
    const petal = i % PETAL_EVERY === 0;
    const angle = r() * Math.PI * 2;
    const radius = 0.08 + r() * 0.28;
    const sprite = this.sprites[i]!;
    sprite.position.set(feet.x + Math.cos(angle) * radius, feet.y - 0.05 - r() * 0.15, feet.z + Math.sin(angle) * radius);
    sprite.visible = true;
    const spread = this.reducedMotion ? 0 : 0.35;
    const v = i * 3;
    this.velocity[v] = Math.cos(angle) * spread * r();
    this.velocity[v + 1] = petal ? -0.35 - r() * 0.3 : -0.6 - r() * 0.6;
    this.velocity[v + 2] = Math.sin(angle) * spread * r();
    this.flutter[i] = r() * Math.PI * 2;
    this.size[i] = petal ? 0.09 + r() * 0.05 : 0.04 + r() * 0.04;
    this.life[i] = petal ? 1.6 + r() * 0.8 : 0.9 + r() * 0.6;
    this.age[i] = 0;
  }

  /** behind the loading screen: show a petal and a mote at `at` so their shaders are built before she first floats; null hides them */
  warmUp(at: THREE.Vector3 | null) {
    for (let i = 0; i < PETAL_EVERY - 1; i++) {
      const sprite = this.sprites[i]!;
      sprite.visible = at !== null && this.age[i]! >= this.life[i]!;
      if (at) sprite.position.copy(at);
      sprite.scale.setScalar(0.004);
    }
  }

  /** how many have been let go since the start (debug and checks) */
  get count(): number {
    return this.spawned;
  }
}
