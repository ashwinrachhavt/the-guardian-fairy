/**
 * Granny at dawn (author, 2026-11-17): a vast spirit of the forest, many times Sage's height, made of thousands of
 * small lights the colour of rhododendron and ember. She has a bowed head, shoulders, a robe that thins into the
 * mist, one hand raised with a light in it and the other cupping a great rhododendron bloom. No features are drawn
 * on her face (DECISIONS S14): she is a presence, not a portrait.
 */
import * as THREE from 'three/webgpu';
import { hash, instanceIndex, mix, positionLocal, sin, smoothstep, time, uniform, vec3 } from 'three/tsl';
import { mulberry32 } from '../core/random';

/** her height in metres */
export const SPIRIT_HEIGHT = 13;
const LIGHTS = 9000;
const BLOOM_LIGHTS = 900;

type Vec = [number, number, number];

export class GrannySpirit {
  readonly group = new THREE.Group();
  /** 0 = not there, 1 = fully gathered */
  readonly presence = uniform(0);
  private readonly lamp = new THREE.PointLight(0xf2c46d, 0, 60);
  private target = 0;

  constructor() {
    this.group.name = 'granny-spirit';
    this.group.visible = false;
    const rand = mulberry32(31);
    const points: Vec[] = [];
    const gauss = () => (rand() + rand() + rand() - 1.5) / 1.5;
    /** lights gathered toward the surface of an ellipsoid, so forms read as shells of light with soft insides */
    const shell = (count: number, c: Vec, r: Vec, keep?: (n: Vec) => boolean) => {
      for (let placed = 0; placed < count; ) {
        const n: Vec = [rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1];
        const len = Math.hypot(...n);
        if (len > 1 || len < 0.05) continue;
        const u: Vec = [n[0] / len, n[1] / len, n[2] / len];
        if (keep && !keep(u)) continue;
        const depth = 1 - rand() * rand() * 0.55;
        points.push([c[0] + u[0] * r[0] * depth, c[1] + u[1] * r[1] * depth, c[2] + u[2] * r[2] * depth]);
        placed++;
      }
    };
    /** a limb: shells strung along a line, thinner toward the end */
    const limb = (count: number, a: Vec, b: Vec, ra: number, rb: number) => {
      for (let i = 0; i < count; i++) {
        const t = rand();
        const r = ra + (rb - ra) * t;
        const ang = rand() * Math.PI * 2;
        const lift = (rand() * 2 - 1) * r;
        const ring = Math.sqrt(Math.max(0, r * r - lift * lift)) * (1 - rand() * rand() * 0.5);
        points.push([a[0] + (b[0] - a[0]) * t + Math.cos(ang) * ring, a[1] + (b[1] - a[1]) * t + lift, a[2] + (b[2] - a[2]) * t + Math.sin(ang) * ring]);
      }
    };

    // head, bowed a little toward whoever stands before her, in a cloud of curls
    shell(900, [0, 11.55, 0.55], [0.82, 1.05, 0.9]);
    shell(1100, [0, 11.75, 0.2], [1.35, 1.3, 1.3], (n) => n[2] < 0.35 || n[1] > 0.45);
    limb(160, [0, 10.6, 0.3], [0, 9.9, 0.1], 0.42, 0.5);
    // shoulders and a shawl
    shell(900, [0, 9.55, 0], [2.5, 0.8, 1.05]);
    // the robe: long folds of light that widen, thin and dissolve before they reach the ground
    for (let i = 0; i < 3300; i++) {
      const t = Math.pow(rand(), 0.8);
      const y = 9.4 - t * 9.4;
      const fold = Math.floor(rand() * 26);
      const ang = (fold / 26) * Math.PI * 2 + gauss() * 0.045;
      const w = 1.9 + t * 2.6 + Math.sin(fold * 2.4) * 0.18;
      if (rand() < t * t * 0.55) continue;
      points.push([Math.cos(ang) * w + gauss() * 0.06, y, Math.sin(ang) * w * 0.62 + gauss() * 0.06]);
    }
    // her right arm is raised, a light resting on its open hand
    limb(420, [2.3, 9.5, 0.2], [3.3, 7.7, 1.3], 0.55, 0.42);
    limb(380, [3.3, 7.7, 1.3], [2.5, 8.9, 2.9], 0.42, 0.3);
    shell(240, [2.5, 9.15, 3.05], [0.5, 0.16, 0.5]);
    shell(260, [2.5, 9.75, 3.05], [0.42, 0.42, 0.42]);
    // her left arm is lowered, the hand cupped
    limb(420, [-2.3, 9.5, 0.2], [-3.0, 6.9, 1.1], 0.55, 0.42);
    limb(380, [-3.0, 6.9, 1.1], [-2.2, 5.5, 2.7], 0.42, 0.3);
    // a slow halo of lights around all of her
    while (points.length < LIGHTS - BLOOM_LIGHTS) {
      const a = rand() * Math.PI * 2;
      const r = 3.2 + rand() * 4.2;
      points.push([Math.cos(a) * r, rand() * 14, Math.sin(a) * r * 0.7]);
    }
    points.length = LIGHTS - BLOOM_LIGHTS;
    // the rhododendron in her cupped hand: five wide petals and a bright heart
    const bloom: Vec = [-2.2, 5.9, 2.9];
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      for (let i = 0; i < 150; i++) {
        const t = Math.sqrt(rand());
        const spread = (rand() - 0.5) * (1 - t * 0.6) * 1.1;
        const x = Math.cos(a) * t * 1.15 - Math.sin(a) * spread * 0.5;
        const z = Math.sin(a) * t * 1.15 + Math.cos(a) * spread * 0.5;
        points.push([bloom[0] + x, bloom[1] + t * t * 0.55, bloom[2] + z]);
      }
    }
    while (points.length < LIGHTS) points.push([bloom[0] + gauss() * 0.22, bloom[1] + 0.1 + rand() * 0.35, bloom[2] + gauss() * 0.22]);

    const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const seed = hash(instanceIndex);
    const phase = seed.mul(6.283);
    const inBloom = instanceIndex.greaterThanEqual(LIGHTS - BLOOM_LIGHTS);
    // each light gathers at its own moment, so she forms out of the air and does not switch on
    const here = smoothstep(seed.mul(0.6), seed.mul(0.6).add(0.4), this.presence);
    const twinkle = sin(time.mul(1.3).add(phase.mul(5))).mul(0.3).add(0.7);
    const drift = vec3(sin(time.mul(0.5).add(phase)), sin(time.mul(0.37).add(phase.mul(1.7))), sin(time.mul(0.43).add(phase.mul(2.3)))).mul(0.09);
    // positionLocal already carries the instance's place and size here, so only the drift is added
    material.positionNode = positionLocal.add(drift);
    const ember = vec3(0.95, 0.77, 0.43);
    const rhodo = vec3(0.85, 0.5, 0.67);
    const warmWhite = vec3(1, 0.93, 0.82);
    const body = mix(mix(ember, warmWhite, hash(instanceIndex.add(191)).mul(0.6)), rhodo, smoothstep(0.5, 0.8, hash(instanceIndex.add(311))));
    material.colorNode = inBloom.select(mix(rhodo, warmWhite, hash(instanceIndex.add(57)).mul(0.35)).mul(1.5), body).mul(twinkle).mul(here).mul(0.58);

    const lights = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), material, LIGHTS);
    const m = new THREE.Matrix4();
    points.forEach((p, i) => {
      const size = 0.028 + rand() * 0.045;
      lights.setMatrixAt(i, m.makeScale(size, size, size).setPosition(p[0], p[1], p[2]));
    });
    lights.frustumCulled = false;
    this.lamp.position.set(0, 8, 3);
    const bloomLamp = new THREE.PointLight(0xd98bb0, 0, 30);
    bloomLamp.name = 'bloom-lamp';
    bloomLamp.position.set(...bloom);
    this.group.add(lights, this.lamp, bloomLamp);
  }

  /** stand her at a point on the ground, turned to face `toward` */
  appear(at: THREE.Vector3, toward: THREE.Vector3) {
    this.group.position.copy(at);
    this.group.rotation.y = Math.atan2(toward.x - at.x, toward.z - at.z);
    this.group.visible = true;
    this.target = 1;
  }

  leave() {
    this.target = 0;
  }

  update(dt: number) {
    if (!this.group.visible) return;
    // she gathers over a few seconds and lets go a little faster
    const rate = this.target > this.presence.value ? 0.22 : 0.4;
    this.presence.value = THREE.MathUtils.clamp(this.presence.value + Math.sign(this.target - this.presence.value) * rate * dt, 0, 1);
    this.lamp.intensity = this.presence.value * 25;
    (this.group.getObjectByName('bloom-lamp') as THREE.PointLight).intensity = this.presence.value * 18;
    if (this.target === 0 && this.presence.value === 0) this.group.visible = false;
  }
}
