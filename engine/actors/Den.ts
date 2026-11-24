/**
 * Bigfoot's den (PRODUCT_SPEC §5.7): the old keeper sitting hunched at the foot of the cliff among the memories he
 * hoarded, each a small light held in glass. He is a rigged figure (keeperFigure.ts) who sits and breathes. He never
 * threatens: he turns to look, and at the end he opens his hands.
 */
import * as THREE from 'three/webgpu';
import { attribute, dot, float, hash, instanceIndex, mix, mx_noise_float, normalView, normalWorld, positionLocal, positionView, pow, saturate, sin, smoothstep, time, uniform, vec3 } from 'three/tsl';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../core/random';
import { DEN, HOARD_HEAPS } from '../world/valley/layout';
import { KeeperFigure, type BoneTurns, type KeeperPose } from './keeperFigure';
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

export type { KeeperPose } from './keeperFigure';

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
  private pose: KeeperPose = 'hunched';
  private readonly seat = new THREE.Group();
  /** the keeper himself, once his model has loaded; until then only his seat and his hoard are there */
  private figure: KeeperFigure | null = null;

  constructor(groundAt: (x: number, z: number) => number) {
    this.group.name = 'den';
    const y = groundAt(DEN.x, DEN.z);
    // he faces down the valley, toward whoever comes up the trail
    this.seat.position.set(DEN.x, y, DEN.z);
    this.seat.rotation.y = 0.35;
    this.seat.add(seatStone());
    this.group.add(this.seat);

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

  /** seat the keeper once his model is loaded. `fine`: false on the low tier (he casts no shadow) */
  setFigure(model: THREE.Object3D, clips: readonly THREE.AnimationClip[], fine: boolean) {
    this.figure = new KeeperFigure(model, clips, fine);
    this.seat.add(this.figure.root);
  }

  /** dev only: turn named bones by hand, over whatever pose he is in (for finding a pose's angles) */
  tune(turns: BoneTurns) {
    this.figure?.tune(turns);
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
    this.figure?.update(dt, this.pose, viewer ? this.seat.worldToLocal(toSeat.copy(viewer)) : null);
    const light = this.group.getObjectByName('hoard-light') as THREE.PointLight;
    light.intensity = 3 * this.glow.value;
  }
}

const toSeat = new THREE.Vector3();

/** the low mossy stone he sits on: a worn boulder, flat enough on top to be sat on for a hundred years */
function seatStone(): THREE.Mesh {
  // welded, so the stone is shaded as one worn surface and not as facets
  const faceted = new THREE.IcosahedronGeometry(1, 5);
  faceted.deleteAttribute('normal');
  faceted.deleteAttribute('uv');
  const geometry = mergeVertices(faceted);
  const position = geometry.getAttribute('position') as THREE.BufferAttribute;
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    const lump = 1 + 0.12 * Math.sin(p.x * 3.1 + 1.7) * Math.sin(p.z * 2.7 + 0.4) + 0.07 * Math.sin(p.y * 5.3 + p.x * 4.1);
    // flattened on top where he sits
    position.setXYZ(i, p.x * lump * SEAT.halfWidth, Math.min(p.y * lump, 0.5) * SEAT.height, p.z * lump * SEAT.halfDepth);
  }
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 1 });
  const rock = vec3(0.075, 0.075, 0.07);
  const moss = vec3(0.06, 0.1, 0.04);
  material.colorNode = mix(rock, moss, smoothstep(0.35, 0.85, normalWorld.y)).mul(mx_noise_float(positionLocal.mul(9)).mul(0.25).add(0.85));
  const stone = new THREE.Mesh(geometry, material);
  // its flattened top stands at SEAT.height
  stone.position.set(0, SEAT.height * 0.5, SEAT.back);
  stone.receiveShadow = true;
  stone.name = 'keeper-seat';
  return stone;
}
/** the stone under him (m): its top is where the sitting clip puts his hips */
const SEAT = { halfWidth: 0.95, halfDepth: 0.7, height: 0.66, back: -0.45 };
