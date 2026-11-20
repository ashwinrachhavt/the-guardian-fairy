/**
 * What an ember orb knocks loose where it lands outside a mission (SCOPE_PLAN §3, E21): a healed tree lets a few
 * leaves and rhododendron petals go from its crown, and a rhododendron thicket throws up a small burst of petals
 * that flutter back down into it. Leaves keep their own green; the only glow is the orb's (DESIGN_SYSTEM §4).
 * A fixed pool of sprites: nothing is allocated after construction. Reduced motion: fewer, falling straight.
 */
import * as THREE from 'three/webgpu';
import { abs, float, length, max, min, modelPosition, mix, smoothstep, uv, vec2, vec3 } from 'three/tsl';
import { mulberry32 } from '../core/random';
import { MOTE_COLORS } from './Motes';

const POOL = 48;
/** a falling leaf or petal settles to this speed (m/s) and rocks side to side as it goes */
const SETTLE_SPEED = 0.55;
const DRAG = 2.4;
const GRAVITY = 6;
/** the forest's own greens, as a leaf looks with the sun through it, and a turning one */
const LEAF_COLORS = [0x9fbd6a, 0x7e9b5c, 0xc8b45a] as const;
/** a petal of the Hollow: papery white, as the thickets' own blooms are there (DESIGN_SYSTEM §2) */
const PAPER = 0xd6dad8;

/**
 * a leaf drawn from nothing: two arcs meeting in points (a lens), a short stalk, and a darker midrib. In the sprite's
 * square, tip at the top. Returns the alpha and how much of the texel is midrib.
 */
function leafShape() {
  const p = uv().sub(0.5);
  const bulge = 0.5;
  const sides = max(length(p.sub(vec2(0.35, 0))), length(p.add(vec2(0.35, 0))));
  const blade = smoothstep(bulge, bulge - 0.025, sides);
  const stalk = smoothstep(0.018, 0.008, abs(p.x)).mul(smoothstep(-0.47, -0.45, p.y)).mul(smoothstep(-0.3, -0.34, p.y));
  const rib = smoothstep(0.016, 0.004, abs(p.x)).mul(smoothstep(-0.36, -0.3, p.y)).mul(smoothstep(0.32, 0.2, p.y));
  return { alpha: max(blade, stalk), rib };
}

type Kind = 'petal' | 'leaf';

export class OrbScatter {
  readonly group = new THREE.Group();
  reducedMotion: boolean;
  private readonly sprites: THREE.Sprite[] = [];
  private readonly kinds: Kind[] = [];
  private readonly age = new Float32Array(POOL).fill(Infinity);
  private readonly life = new Float32Array(POOL);
  private readonly size = new Float32Array(POOL);
  private readonly velocity = new Float32Array(POOL * 3);
  private readonly flutter = new Float32Array(POOL);
  private readonly rand = mulberry32(23);
  private nextPetal = 0;
  private nextLeaf = 1;
  private spawned = 0;
  private readonly petal: THREE.SpriteNodeMaterial;
  private readonly paper: THREE.SpriteNodeMaterial;

  constructor(private readonly groundAt: (x: number, z: number) => number) {
    this.group.name = 'orb-scatter';
    this.reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const oval = (stretch: [number, number]) => uv().sub(0.5).mul(vec2(...stretch)).length().oneMinus().clamp(0, 1);
    // each sprite turns as it falls: its angle follows where it is, so no two tumble together
    const tumble = modelPosition.x.mul(3.1).add(modelPosition.y.mul(2.3)).add(modelPosition.z.mul(1.7));
    const petalOf = (hex: number, glow: number) => {
      const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false });
      const c = new THREE.Color(hex);
      m.colorNode = vec3(c.r, c.g, c.b).mul(glow);
      m.opacityNode = oval([2.6, 1.7]).mul(1.6).clamp(0, 0.92);
      m.rotationNode = tumble;
      return m;
    };
    const petal = petalOf(MOTE_COLORS.rhodo, 1.3);
    this.paper = petalOf(PAPER, 0.85);
    this.petal = petal;
    const leafCut = leafShape();
    const leaves = LEAF_COLORS.map((hex) => {
      const leaf = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, alphaTest: 0.02 });
      const c = new THREE.Color(hex);
      leaf.colorNode = mix(vec3(c.r, c.g, c.b).mul(0.95), vec3(c.r, c.g, c.b).mul(0.6), leafCut.rib.mul(0.6));
      leaf.opacityNode = min(leafCut.alpha, float(0.96));
      leaf.rotationNode = tumble;
      return leaf;
    });
    // even slots are petals, odd slots leaves, so each kind has a pool of its own
    for (let i = 0; i < POOL; i++) {
      const kind: Kind = i % 2 === 0 ? 'petal' : 'leaf';
      const sprite = new THREE.Sprite(kind === 'petal' ? petal : leaves[(i >> 1) % leaves.length]!);
      sprite.visible = false;
      sprite.frustumCulled = false;
      this.sprites.push(sprite);
      this.kinds.push(kind);
      this.group.add(sprite);
    }
  }

  /**
   * a healed tree, struck at `at`: a few leaves and petals let go from its crown and drift down around the trunk.
   * `hollow` (0..1) is how hollow the ground is there: that share of the petals are papery white.
   */
  shake(at: THREE.Vector3, hollow = 0) {
    const leaves = this.reducedMotion ? 4 : 12;
    const petals = this.reducedMotion ? 1 : 5;
    const top = Math.max(at.y + 1.5, this.groundAt(at.x, at.z) + 3.2);
    for (let n = 0; n < leaves + petals; n++) {
      const r = this.rand;
      const a = r() * Math.PI * 2;
      const d = 0.4 + r() * 1.8;
      this.spawn(n < leaves ? 'leaf' : 'petal', at.x + Math.cos(a) * d, top + r() * 1.6, at.z + Math.sin(a) * d, 0, -0.2 - r() * 0.3, 0, r() * 0.5, 1, hollow);
    }
  }

  /** a thicket, struck at `at`: a little burst of petals out of its top, fluttering back down into it; `hollow` as for `shake` */
  bloom(at: THREE.Vector3, hollow = 0) {
    const petals = this.reducedMotion ? 4 : 14;
    for (let n = 0; n < petals; n++) {
      const r = this.rand;
      const a = r() * Math.PI * 2;
      const out = this.reducedMotion ? 0 : 0.6 + r() * 1.1;
      const up = this.reducedMotion ? 0 : 2.2 + r() * 1.8;
      this.spawn('petal', at.x + Math.cos(a) * 0.2, at.y + 0.1, at.z + Math.sin(a) * 0.2, Math.cos(a) * out, up, Math.sin(a) * out, r() * 0.15, 1.35, hollow);
    }
  }

  private spawn(kind: Kind, x: number, y: number, z: number, vx: number, vy: number, vz: number, delay: number, grow = 1, hollow = 0) {
    const i = kind === 'petal' ? this.nextPetal : this.nextLeaf;
    if (kind === 'petal') this.nextPetal = (this.nextPetal + 2) % POOL;
    else this.nextLeaf = (this.nextLeaf + 2) % POOL;
    this.spawned++;
    const r = this.rand;
    const sprite = this.sprites[i]!;
    sprite.position.set(x, y, z);
    sprite.visible = false;
    if (kind === 'petal') sprite.material = r() < hollow ? this.paper : this.petal;
    const v = i * 3;
    this.velocity[v] = vx;
    this.velocity[v + 1] = vy;
    this.velocity[v + 2] = vz;
    this.flutter[i] = r() * Math.PI * 2;
    this.size[i] = (0.11 + r() * 0.05) * grow;
    this.life[i] = 3.2 + r() * 1.6;
    // a negative age holds it back until its turn
    this.age[i] = -delay;
  }

  update(dt: number) {
    for (let i = 0; i < POOL; i++) {
      const sprite = this.sprites[i]!;
      if (this.age[i]! >= this.life[i]!) continue;
      const age = (this.age[i] = this.age[i]! + dt);
      if (age < 0) continue;
      const k = age / this.life[i]!;
      if (k >= 1) {
        sprite.visible = false;
        continue;
      }
      sprite.visible = true;
      const v = i * 3;
      const p = sprite.position;
      // up fast, then down slowly: gravity with drag toward the settling speed
      const vy = this.velocity[v + 1]!;
      this.velocity[v + 1] = vy > -SETTLE_SPEED ? vy - GRAVITY * dt : vy + (-SETTLE_SPEED - vy) * (1 - Math.exp(-dt * DRAG));
      const keep = Math.exp(-dt * DRAG);
      this.velocity[v] = this.velocity[v]! * keep;
      this.velocity[v + 2] = this.velocity[v + 2]! * keep;
      p.x += this.velocity[v]! * dt;
      p.y += this.velocity[v + 1]! * dt;
      p.z += this.velocity[v + 2]! * dt;
      if (!this.reducedMotion) {
        const f = this.flutter[i]!;
        const sway = Math.sin(age * (this.kinds[i] === 'leaf' ? 3.2 : 4.6) + f) * 0.5 * dt;
        p.x += sway * Math.cos(f);
        p.z += sway * Math.sin(f);
      }
      // on the ground it lies a moment, then fades
      const floor = this.groundAt(p.x, p.z) + 0.03;
      if (p.y < floor) {
        p.y = floor;
        this.velocity[v] = this.velocity[v + 1] = this.velocity[v + 2] = 0;
        this.age[i] = Math.max(age, this.life[i]! * 0.82);
      }
      const fade = Math.min(1, k * 10) * Math.min(1, (1 - k) * 5);
      sprite.scale.setScalar(this.size[i]! * fade + 0.004);
    }
  }

  /** behind the loading screen: show one of each kind at `at` so their shaders are built before the first orb lands; null hides them */
  warmUp(at: THREE.Vector3 | null) {
    const firsts = [...new Map(this.sprites.map((s, i) => [s.material, i])).values()];
    // the papery petal is worn by no sprite until the Hollow needs it: lend it to a spare petal slot to build it too
    const spare = this.sprites[POOL - 2]!;
    spare.material = at ? this.paper : this.petal;
    firsts.push(POOL - 2);
    for (const i of firsts) {
      const sprite = this.sprites[i]!;
      sprite.visible = at !== null;
      if (at) sprite.position.copy(at);
      sprite.scale.setScalar(0.004);
    }
  }

  /** how many leaves and petals have been let go since the start (debug and checks) */
  get count(): number {
    return this.spawned;
  }
}
