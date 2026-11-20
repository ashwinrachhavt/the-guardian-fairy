/**
 * Bigfoot's den (PRODUCT_SPEC §5.7): the old keeper sitting hunched at the foot of the cliff among the memories he
 * hoarded, each a small light held in glass. A primitive stand-in until a real model exists. He never threatens:
 * he turns to look, and at the end he opens his hands.
 */
import * as THREE from 'three/webgpu';
import { attribute, dot, float, hash, instanceIndex, min, mix, normalView, positionView, pow, saturate, sin, smoothstep, texture, time, uniform, uv, vec2, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../core/random';
import { DEN, HOARD_HEAPS } from '../world/valley/layout';
import type { Vec3Node } from '../core/tsl';

/**
 * Where each jar stands: heap by heap (HOARD_HEAPS), spiralling out from the middle of the heap, the middle ones a tier
 * or two up on the others; the rest stray a little way from him. Shuffled so both kinds of light mix in every heap.
 */
function hoardSpots(rand: () => number): { x: number; z: number; tier: number }[] {
  const spots: { x: number; z: number; tier: number }[] = [];
  for (const heap of HOARD_HEAPS) {
    for (let k = 0; k < heap.jars; k++) {
      const r = 0.2 * Math.sqrt(k + 0.4) + rand() * 0.05;
      const a = k * 2.4 + rand() * 0.3;
      // a heap against a stone is pushed up against it: its jars lie on the side away from the stone
      const back = heap.stone ? 0.35 : 0;
      spots.push({ x: DEN.x + heap.dx + Math.cos(a) * r, z: DEN.z + heap.dz + back + Math.sin(a) * r, tier: k < 2 ? 2 : k < 7 ? 1 : 0 });
    }
  }
  while (spots.length < JARS) {
    const a = rand() * Math.PI * 2;
    const r = 1.7 + rand() * 1.6;
    spots.push({ x: DEN.x + Math.cos(a) * r, z: DEN.z + Math.sin(a) * r * 0.8 - 0.5, tier: 0 });
  }
  for (let i = spots.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [spots[i], spots[j]] = [spots[j]!, spots[i]!];
  }
  return spots;
}

export type KeeperPose = 'hunched' | 'turned' | 'open';
/** how far the portrait turns either way from his own facing toward whoever looks at him (radians, about 55°) */
const PORTRAIT_TURN = 0.95;
const JARS = 110;
/** vertex tag read by the jar shader */
const GLASS = 0;
const CORE = 1;
const LID = 2;

/** one jar centred on its own origin: a small light inside, a glass body with a neck, a wax lid; core drawn first so the glass sits over it */
function jarGeometry(): THREE.BufferGeometry {
  const body = new THREE.LatheGeometry(
    [[0, 0], [0.06, 0], [0.085, 0.02], [0.093, 0.065], [0.09, 0.12], [0.07, 0.16], [0.045, 0.18], [0.043, 0.205]].map(([r, y]) => new THREE.Vector2(r, y)),
    14,
  );
  const lid = new THREE.LatheGeometry([[0.043, 0.2], [0.056, 0.205], [0.056, 0.235], [0.03, 0.245], [0, 0.245]].map(([r, y]) => new THREE.Vector2(r, y)), 14);
  const core = new THREE.SphereGeometry(0.036, 10, 8).scale(1, 1.15, 1).translate(0, 0.075, 0);
  const parts: THREE.BufferGeometry[] = [];
  for (const [geo, tag] of [[core, CORE], [body, GLASS], [lid, LID]] as const) {
    const g = geo.toNonIndexed();
    g.setAttribute('part', new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(tag), 1));
    parts.push(g);
  }
  const merged = mergeGeometries(parts);
  return merged.translate(0, -0.12, 0);
}

export class Den {
  readonly group = new THREE.Group();
  /** 0..1: how brightly the held memories glow (0 after he lets them go) */
  readonly glow = uniform(1);
  readonly jarPositions: THREE.Vector3[] = [];
  /** where each jar is drawn: its mesh and instance, by its index in jarPositions */
  private readonly jarSlots: { mesh: THREE.InstancedMesh; index: number }[] = [];
  /** the jars she has broken open (by index in jarPositions) */
  readonly broken = new Set<number>();
  private readonly head: THREE.Group;
  private readonly arms: THREE.Group[] = [];
  private pose: KeeperPose = 'hunched';
  private amount = { turned: 0, open: 0 };
  private time = 0;
  private readonly keeper = new THREE.Group();
  /** the painted keeper, once his portraits have loaded: a tall card that always turns to face her */
  private portrait: THREE.Mesh | null = null;
  private readonly portraitMix = { turned: uniform(0), open: uniform(0) };
  /** 0 by day, 1 at night: how strongly the moon rims his outline (game sets it from the time of day) */
  readonly night = uniform(1);

  constructor(groundAt: (x: number, z: number) => number) {
    this.group.name = 'den';
    const y = groundAt(DEN.x, DEN.z);
    const fur = new THREE.MeshStandardNodeMaterial({ color: 0x3a2a1e, roughness: 1 });
    const moss = new THREE.MeshStandardNodeMaterial({ color: 0x4d5f33, roughness: 1 });
    const part = (geo: THREE.BufferGeometry, m = fur) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.castShadow = true;
      return mesh;
    };
    const keeper = this.keeper;
    keeper.position.set(DEN.x, y, DEN.z);
    // he faces down the valley, toward whoever comes up the trail
    keeper.rotation.y = 0.35;
    const torso = part(new THREE.CapsuleGeometry(0.62, 0.9, 8, 16));
    torso.position.set(0, 1.15, 0);
    torso.rotation.x = 0.45;
    const shoulders = part(new THREE.SphereGeometry(0.7, 14, 12).scale(1.25, 0.7, 0.9), moss);
    shoulders.position.set(0, 1.78, 0.12);
    this.head = new THREE.Group();
    this.head.position.set(0, 2.0, 0.42);
    this.head.add(part(new THREE.SphereGeometry(0.36, 14, 12).scale(1, 1.15, 1)));
    const brow = part(new THREE.SphereGeometry(0.2, 10, 8).scale(1.5, 0.5, 0.8));
    brow.position.set(0, 0.1, 0.27);
    this.head.add(brow);
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), new THREE.MeshStandardNodeMaterial({ color: 0x1a120c, roughness: 0.2, emissive: 0x2a2014 }));
      eye.position.set(s * 0.13, 0.02, 0.33);
      this.head.add(eye);
      const arm = new THREE.Group();
      arm.position.set(s * 0.78, 1.7, 0.15);
      const upper = part(new THREE.CapsuleGeometry(0.2, 1.0, 6, 10));
      upper.position.y = -0.55;
      const hand = part(new THREE.SphereGeometry(0.24, 10, 10).scale(1, 0.7, 1.2));
      hand.position.set(0, -1.2, 0.1);
      arm.add(upper, hand);
      this.arms.push(arm);
      keeper.add(arm);
      const leg = part(new THREE.CapsuleGeometry(0.27, 0.8, 6, 10).rotateX(Math.PI / 2));
      leg.position.set(s * 0.42, 0.3, 0.75);
      keeper.add(leg);
    }
    keeper.add(torso, shoulders, this.head);
    this.group.add(keeper);

    // the hoard: jars heaped against the stones behind him and at his sides, the last few strayed between
    const rand = mulberry32(17);
    const spots = hoardSpots(rand);
    const geo = jarGeometry();
    const ember = vec3(0.95, 0.77, 0.43);
    const rhodo = vec3(0.85, 0.55, 0.69);
    for (const [light, count] of [[ember, 75], [rhodo, JARS - 75]] as const) {
      const jars = new THREE.InstancedMesh(geo, this.jarMaterial(light), count);
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const euler = new THREE.Euler();
      for (let i = 0; i < count; i++) {
        const { x, z, tier } = spots.shift()!;
        const s = 0.7 + rand() * 0.9;
        const stack = tier * 0.24;
        // a few lie on their sides, the rest stand with a little lean
        const lying = rand() < 0.14;
        if (lying) euler.set(0, rand() * Math.PI * 2, (rand() < 0.5 ? 1 : -1) * (Math.PI / 2 + (rand() - 0.5) * 0.3), 'YXZ');
        else euler.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25, 'YXZ');
        q.setFromEuler(euler);
        const rest = lying ? 0.093 : 0.12;
        const p = new THREE.Vector3(x, groundAt(x, z) + rest * s + stack, z);
        m.compose(p, q, new THREE.Vector3(s, s, s));
        jars.setMatrixAt(i, m);
        this.jarPositions.push(p);
        this.jarSlots.push({ mesh: jars, index: i });
      }
      this.group.add(jars);
    }
    const hoardLight = new THREE.PointLight(0xf2c46d, 3, 16);
    hoardLight.position.set(DEN.x, y + 1.2, DEN.z + 2);
    hoardLight.name = 'hoard-light';
    this.group.add(hoardLight);
  }

  /** dark clear glass with a rim highlight, a wax lid and a small core of light that follows `glow` */
  private jarMaterial(light: Vec3Node): THREE.MeshStandardNodeMaterial {
    const part = attribute('part', 'float');
    const isCore = smoothstep(0.5, 1.5, part).mul(smoothstep(1.5, 0.5, part));
    const isLid = smoothstep(1.5, 2, part);
    const facing = saturate(dot(normalView, positionView.normalize().negate()));
    const rim = pow(facing.oneMinus(), 3);
    // each jar breathes a little out of step with its neighbours
    const breath = sin(time.mul(0.7).add(hash(instanceIndex).mul(6.283))).mul(0.15).add(0.85);
    const lit = this.glow.mul(breath);
    const m = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, roughness: 0.08, metalness: 0 });
    m.colorNode = mix(mix(vec3(0.02, 0.035, 0.04), light.mul(0.12), isCore), vec3(0.1, 0.06, 0.035), isLid);
    m.emissiveNode = light.mul(isCore.mul(lit).mul(facing.mul(facing).mul(1.0).add(0.2))).add(light.mul(rim.mul(lit).mul(0.1))).add(vec3(0.05, 0.07, 0.09).mul(rim).mul(isCore.oneMinus()).mul(0.5));
    m.roughnessNode = mix(float(0.08), float(0.75), isLid);
    m.opacityNode = mix(float(0.3).add(rim.mul(0.5)), float(1), saturate(isCore.add(isLid)));
    return m;
  }

  /**
   * Replace the stand-in with the keeper as the author's reference sheet shows him: three portraits of the same
   * seated figure (hunched, turned to look, hands open), cross-faded as his pose changes.
   */
  setPortraits(maps: Record<KeeperPose, THREE.Texture>) {
    // seated he is still taller than she is standing
    const height = 3.1;
    // soft-edged: blended, not cut, so the card's border never shows (critic 2026-11-21); depth still written
    const material = new THREE.MeshStandardNodeMaterial({ roughness: 1, transparent: true, alphaTest: 0.04, side: THREE.DoubleSide });
    const { turned, open } = this.portraitMix;
    const pick = (at: Parameters<typeof texture>[1] = uv()) => {
      const [h, t, o] = [texture(maps.hunched, at), texture(maps.turned, at), texture(maps.open, at)];
      return { rgb: mix(mix(h.rgb, t.rgb, turned), o.rgb, open), a: mix(mix(h.a, t.a, turned), o.a, open) };
    };
    const here = pick();
    // the photograph is lit like a sunny day; take it down and draw some colour out, so the scene's own light (moon,
    // lantern, the hoard) does the lighting and he sits in the night like everything else
    const luma = dot(here.rgb, vec3(0.2126, 0.7152, 0.0722));
    const albedo = mix(vec3(luma), here.rgb, 0.78).mul(0.62);
    // a fringe of the cut-out is often a lighter halo: fade it into the dark first
    const inside = smoothstep(0.35, 0.95, here.a);
    material.colorNode = albedo.mul(inside.mul(0.6).add(0.4));
    // the outline: where the figure ends within a few texels, a cool moon rim (and a little ember from the jars below)
    const step = 2.5 / 1024;
    const around = min(min(pick(uv().add(vec2(step, 0))).a, pick(uv().sub(vec2(step, 0))).a), min(pick(uv().add(vec2(0, step))).a, pick(uv().sub(vec2(0, step))).a));
    const edge = saturate(here.a.sub(around).mul(2.2));
    const low = smoothstep(0.45, 0.05, uv().y);
    material.emissiveNode = mix(vec3(0.62, 0.71, 0.85), vec3(0.95, 0.77, 0.43), low).mul(edge).mul(mix(float(0.12), float(0.55), this.night));
    // soft at the bottom too, so he settles into the ground rather than standing on a line
    material.opacityNode = smoothstep(0.08, 0.7, here.a).mul(smoothstep(0.0, 0.025, uv().y));
    const card = new THREE.Mesh(new THREE.PlaneGeometry(height, height).translate(0, height / 2 - 0.06, 0), material);
    card.position.copy(this.keeper.position);
    card.castShadow = true;
    card.renderOrder = 1;
    card.name = 'keeper-portrait';
    this.portrait = card;
    this.group.add(card);
    this.keeper.visible = false;
  }

  /** break open the unbroken jar nearest `near`, if one is within `reach` m: it is gone, and its place is returned */
  breakJar(near: { x: number; y: number; z: number }, reach: number): THREE.Vector3 | null {
    let best = -1;
    let bestD = reach * reach;
    this.jarPositions.forEach((p, i) => {
      if (this.broken.has(i)) return;
      const d = (p.x - near.x) ** 2 + (p.y - near.y) ** 2 + (p.z - near.z) ** 2;
      if (d <= bestD) {
        bestD = d;
        best = i;
      }
    });
    const slot = this.jarSlots[best];
    if (!slot) return null;
    this.broken.add(best);
    slot.mesh.setMatrixAt(slot.index, new THREE.Matrix4().makeScale(0, 0, 0));
    slot.mesh.instanceMatrix.needsUpdate = true;
    return this.jarPositions[best]!;
  }

  setPose(pose: KeeperPose) {
    this.pose = pose;
  }

  update(dt: number, viewer?: THREE.Vector3) {
    this.time += dt;
    const ease = (current: number, target: number) => current + (target - current) * (1 - Math.exp(-dt * 1.6));
    this.amount.turned = ease(this.amount.turned, this.pose === 'hunched' ? 0 : 1);
    this.amount.open = ease(this.amount.open, this.pose === 'open' ? 1 : 0);
    // slow breathing; head down until he notices her, then lifted
    this.head.rotation.x = 0.55 - this.amount.turned * 0.6 + Math.sin(this.time * 0.8) * 0.03;
    this.head.rotation.y = this.amount.turned * -0.25;
    this.arms.forEach((arm, i) => {
      const s = i === 0 ? -1 : 1;
      arm.rotation.x = -0.5 - this.amount.open * 0.7;
      arm.rotation.z = s * (0.12 + this.amount.open * 0.85);
    });
    this.portraitMix.turned.value = this.amount.turned;
    this.portraitMix.open.value = this.amount.open;
    if (this.portrait && viewer) {
      // he turns to her, but only so far either way from where he faces: a card is never seen edge-on
      const toViewer = Math.atan2(viewer.x - this.portrait.position.x, viewer.z - this.portrait.position.z);
      const off = Math.atan2(Math.sin(toViewer - this.keeper.rotation.y), Math.cos(toViewer - this.keeper.rotation.y));
      this.portrait.rotation.y = this.keeper.rotation.y + THREE.MathUtils.clamp(off, -PORTRAIT_TURN, PORTRAIT_TURN);
    }
    const light = this.group.getObjectByName('hoard-light') as THREE.PointLight;
    light.intensity = 3 * this.glow.value;
  }
}
