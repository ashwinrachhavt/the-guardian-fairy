/**
 * The Hollowing as GPU state (DESIGN_SYSTEM §2). Every world material reads these uniforms through hollowAt() and
 * glassAt(), so the story only tweens numbers: no material is rebuilt when the forest forgets or heals.
 */
import * as THREE from 'three/webgpu';
import { float, max, positionWorld, smoothstep, uniform, vec2 } from 'three/tsl';
import { NOTE_PAGE_SPOTS, SITES } from './valley/layout';
import type { FloatNode as Node, FloatUniform, Vec3Node } from '../core/tsl';

/** places a healing ring can start: the four chapter sites, plus one small ring per note page in the grove */
export const HEAL_SITES = ['river', 'grove', 'meadow', 'valley', 'page0', 'page1', 'page2', 'page3', 'page4'] as const;
export type HealSite = (typeof HEAL_SITES)[number];
export type WorldLook = 'illusion' | 'hollow' | 'restored';


/** where each healing ring starts (x, z) */
const HEAL_CENTERS: Record<HealSite, THREE.Vector2> = {
  river: new THREE.Vector2(SITES.riverBend.x, SITES.riverBend.z),
  grove: new THREE.Vector2(SITES.glassGrove.x, SITES.glassGrove.z),
  meadow: new THREE.Vector2(SITES.meadow.x, SITES.meadow.z),
  valley: new THREE.Vector2(SITES.falls.x, SITES.falls.z),
  ...(Object.fromEntries(NOTE_PAGE_SPOTS.map((p, i) => [`page${i}`, new THREE.Vector2(p.x, p.z)])) as Record<`page${0 | 1 | 2 | 3 | 4}`, THREE.Vector2>),
};
/** a healing ring's soft edge (m) */
const RING = 9;
/** radius at which a site counts as fully healed across the valley */
export const HEALED_RADIUS = 600;

export class WorldState {
  /** 0 = the forest looks alive (illusion or restored), 1 = fully hollow */
  readonly hollow = uniform(0);
  /** 0..1, how far the grove's trees have turned to glass */
  readonly glass = uniform(0);
  /** the creek runs where z < flowFront (healing travels downstream, toward +z) */
  readonly flowFront = uniform(HEALED_RADIUS);
  readonly healRadius = Object.fromEntries(HEAL_SITES.map((site) => [site, uniform(0)])) as Record<HealSite, FloatUniform>;
  /**
   * A small passing touch of life (an ember orb landing): x, z, radius (m) and how strongly it is there (0..1). It
   * heals like any ring while it lasts; the powers fade it out again.
   */
  readonly touch = uniform(new THREE.Vector4(0, 0, 0, 0));

  /** 0..1 healed at a world position: the max over every site's growing ring */
  healAt(p: Vec3Node): Node {
    let healed = float(0) as unknown as Node;
    for (const site of HEAL_SITES) {
      const c = HEAL_CENTERS[site];
      const d = vec2(p.x, p.z).sub(vec2(c.x, c.y)).length();
      const r = this.healRadius[site];
      healed = max(healed, smoothstep(r, r.sub(RING), d)) as unknown as Node;
    }
    const t = this.touch;
    const touched = smoothstep(t.z, t.z.mul(0.35), vec2(p.x, p.z).sub(t.xy).length()).mul(t.w);
    return max(healed, touched) as unknown as Node;
  }

  hollowAt(p: Vec3Node = positionWorld as unknown as Vec3Node): Node {
    return this.hollow.mul(this.healAt(p).oneMinus()) as unknown as Node;
  }

  /** glass is confined to the grove and fades out over 15 m past its edge */
  glassAt(p: Vec3Node = positionWorld as unknown as Vec3Node): Node {
    const g = HEAL_CENTERS.grove;
    const d = vec2(p.x, p.z).sub(vec2(g.x, g.y)).length();
    const inGrove = smoothstep(SITES.glassGrove.radius + 15, SITES.glassGrove.radius, d);
    return this.glass.mul(inGrove).mul(this.healAt(p).oneMinus()) as unknown as Node;
  }

  /** CPU mirrors of the shader rules, for audio and game logic */
  hollowAtPoint(x: number, z: number): number {
    return this.hollow.value * (1 - this.healedAtPoint(x, z));
  }

  /** CPU mirror of healAt, without the passing touch */
  private healedAtPoint(x: number, z: number): number {
    let healed = 0;
    for (const site of HEAL_SITES) {
      const c = HEAL_CENTERS[site];
      const r = this.healRadius[site].value;
      healed = Math.max(healed, 1 - THREE.MathUtils.smoothstep(Math.hypot(x - c.x, z - c.y), r - RING, r));
    }
    return healed;
  }

  /** CPU mirror of glassAt: how much a tree standing here is glass */
  glassAtPoint(x: number, z: number): number {
    const g = HEAL_CENTERS.grove;
    const inGrove = 1 - THREE.MathUtils.smoothstep(Math.hypot(x - g.x, z - g.y), SITES.glassGrove.radius, SITES.glassGrove.radius + 15);
    return this.glass.value * inGrove * (1 - this.healedAtPoint(x, z));
  }

  flowAtZ(z: number): number {
    return 1 - THREE.MathUtils.smoothstep(z, this.flowFront.value - 10, this.flowFront.value + 10);
  }

  /** jump to a look (debug, shots); the Director tweens these in play */
  setLook(look: WorldLook) {
    const healed = look === 'restored' ? HEALED_RADIUS : 0;
    this.hollow.value = look === 'hollow' ? 1 : 0;
    this.glass.value = look === 'hollow' ? 1 : 0;
    this.flowFront.value = look === 'hollow' ? -HEALED_RADIUS : HEALED_RADIUS;
    for (const site of HEAL_SITES) this.healRadius[site].value = healed;
  }
}
