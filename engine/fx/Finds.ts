/**
 * Free roam's hidden things (DECISIONS E23): little clusters of pale mushrooms with a faint ember glow at the gills,
 * and smooth river stones with a pink vein. Each kind is one instanced mesh, so all forty cost two draw calls. When
 * every one of a kind is found the valley answers with light and sound: a fairy ring of mushrooms and rhododendron
 * blooms opens around the sitting rock, and a cairn builds itself on the bank of the skipping pool and glows.
 * No words: the rewards are the author's to name.
 */
import * as THREE from 'three/webgpu';
import { attribute, dot, exp, mix, normalView, positionLocal, positionView, pow, saturate, sin, time, uniform, vec3 } from 'three/tsl';
import { mulberry32 } from '../core/random';
import type { WorldState } from '../world/WorldState';
import { buildGroveObject, join, revolved, settle, sheet, stalk, turned } from './GroveObjects';

export type FindKind = 'mushroom' | 'stone';
export type FindPlace = { id: string; kind: FindKind; x: number; y: number; z: number };

const TAU = Math.PI * 2;
const EMBER = new THREE.Color(0xf2c46d);
const RHODO = new THREE.Color(0xd98bb0);
const hex = (value: number) => new THREE.Color(value);
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** shown larger than life, as the grove's answers are, so the follow camera can see what they are */
const SHOWN = { mushroom: 2.8, stone: 2.4 } as const;
/** a find lifts and fades over this long when she picks it */
const PICK_SECONDS = 0.55;
const CAPACITY = 20;
/** finds farther from the camera than this are not drawn (m) */
const DRAW_REACH = 45;

/** one mushroom: a curved stem, a pale cap, and gills underneath that hold a little ember light */
function mushroom(rand: () => number, height: number, capRadius: number, lean: number): THREE.BufferGeometry {
  const CAP = hex(0xf0e6d2);
  const CROWN = hex(0xc8a679);
  const STEM = hex(0xe9dfcc);
  const GILL = hex(0xe9cfa0);
  const stemR = capRadius * 0.24;
  const bend = (t: number, out: THREE.Vector3) => out.set(Math.sin(lean) * height * t * t * 0.35, height * t, Math.cos(lean) * height * t * t * 0.35);
  const top = bend(1, new THREE.Vector3());
  const capH = capRadius * (0.55 + rand() * 0.25);
  const wobble = rand() * TAU;
  const stem = stalk(bend, (t) => stemR * (1.25 - 0.35 * t), (t, out) => out.copy(STEM).lerp(CROWN, (1 - t) * 0.25), 0.7, 5, 6);
  const cap = revolved(16, 7, (angle, v, out) => {
    const rim = 1 + 0.06 * Math.sin(angle * 3 + wobble) + 0.03 * Math.sin(angle * 7);
    out.r = capRadius * Math.sin((v * Math.PI) / 2) * rim;
    out.y = capH * Math.pow(Math.cos((v * Math.PI) / 2), 0.7) - capH * 0.12 * v;
  }, (_angle, v, out) => {
    out.c.copy(CROWN).lerp(CAP, smooth(0.05, 0.55, v));
    out.rough = 0.62;
    out.grain = 0;
  });
  // the underside, rim to stem: fine gills, the faint ember of the forest's memory caught in them
  const gills = revolved(16, 3, (angle, v, out) => {
    out.r = capRadius * 0.97 * (1 - v) + stemR * v;
    out.y = -capH * 0.12 + capH * 0.18 * v + 0.0015 * Math.sin(angle * 8);
  }, (_angle, v, out) => {
    out.c.copy(GILL);
    out.rough = 0.9;
    out.grain = 0.55 + 0.45 * (1 - v);
  });
  return join([stem, cap.translate(top.x, top.y, top.z), gills.translate(top.x, top.y, top.z)]);
}

/** a cluster of four or five, the tallest at the back, the smallest just breaking the litter */
export function mushroomClusterGeometry(seed = 3): THREE.BufferGeometry {
  const rand = mulberry32(seed);
  const parts: THREE.BufferGeometry[] = [];
  const sizes = [1, 0.86, 0.7, 0.56, 0.42];
  sizes.forEach((size, i) => {
    const a = i * 2.4 + rand() * 0.6;
    const r = i === 0 ? 0 : 0.034 + rand() * 0.026;
    const part = mushroom(rand, 0.075 * size, 0.032 * size, a + Math.PI);
    parts.push(turned(part, 0, rand() * TAU, 0, new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)));
  });
  return settle(join(parts));
}

/** a smooth river stone with a thin rhododendron-pink vein through it, the vein faintly lit */
export function veinStoneGeometry(): THREE.BufferGeometry {
  const SLATE = hex(0x6a7275);
  const WARM = hex(0x8a8073);
  const DEEP = hex(0x4c5458);
  const dir = new THREE.Vector3();
  const band = new THREE.Vector3(0.7, 0.42, 0.58).normalize();
  const geo = sheet(40, 22, true, (u, v, out) => {
    const polar = v * Math.PI;
    dir.set(Math.sin(polar) * Math.cos(u * TAU), Math.cos(polar), -Math.sin(polar) * Math.sin(u * TAU));
    const worn = 1 + 0.08 * Math.sin(dir.x * 2.3 + 0.4) + 0.06 * Math.sin(dir.z * 3.1 + dir.y * 1.5 + 1) + 0.03 * Math.sin(dir.x * 6 + dir.z * 5);
    const flat = Math.sign(dir.y) * Math.pow(Math.abs(dir.y), 1.3);
    out.p.set(dir.x * 0.048, flat * 0.022, dir.z * 0.036).multiplyScalar(worn);
    const across = dir.dot(band) + 0.04 * Math.sin(dir.y * 7 + dir.x * 5);
    const vein = 1 - smooth(0.02, 0.07, Math.abs(across - 0.05));
    const patch = 0.5 + 0.5 * Math.sin(dir.x * 3.1 + dir.z * 2.4 + 2) * Math.sin(dir.z * 3.7 - dir.y * 2);
    out.c.copy(SLATE).lerp(WARM, patch * 0.45).lerp(DEEP, (1 - patch) * 0.35).lerp(RHODO, vein * 0.85);
    out.rough = THREE.MathUtils.lerp(0.55, 0.4, vein);
    out.grain = vein;
  });
  return settle(turned(geo, 0.05, 0.3, -0.04));
}

/** vertex paint, with `grain` as how much of the glow colour a point gives off, and a thin ember edge */
function findMaterial(glow: THREE.Color, level: THREE.UniformNode<'float', number>): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide });
  m.colorNode = attribute('color', 'vec3');
  m.roughnessNode = attribute('rough', 'float');
  const edge = pow(saturate(dot(normalView, positionView.normalize().negate())).oneMinus(), 2.5);
  const breath = sin(time.mul(1.3)).mul(0.18).add(0.82);
  m.emissiveNode = vec3(glow.r, glow.g, glow.b).mul(attribute('grain', 'float')).mul(level).mul(breath).add(vec3(EMBER.r, EMBER.g, EMBER.b).mul(edge).mul(0.14));
  return m;
}

type Slot = { id: string; kind: FindKind; at: THREE.Vector3; yaw: number; size: number; picked: number | null };
/** a reward's pieces: where each settles, how big, and when (s after it begins) it arrives */
type Piece = { at: THREE.Vector3; yaw: number; tilt: number; size: number; delay: number };
type Reward = { mesh: THREE.InstancedMesh; extra: THREE.InstancedMesh | null; pieces: Piece[]; extraPieces: Piece[]; glow: THREE.UniformNode<'float', number>; clock: number | null; litGlow: number; rise: number };

const scratch = { m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), p: new THREE.Vector3(), s: new THREE.Vector3() };
function setInstance(mesh: THREE.InstancedMesh, i: number, at: THREE.Vector3, yaw: number, size: number, tilt = 0) {
  scratch.e.set(tilt, yaw, tilt * 0.6, 'YXZ');
  scratch.q.setFromEuler(scratch.e);
  scratch.m.compose(at, scratch.q, scratch.s.setScalar(Math.max(size, 1e-4)));
  mesh.setMatrixAt(i, scratch.m);
}

export class Finds {
  readonly group = new THREE.Group();
  private readonly mushrooms: THREE.InstancedMesh;
  private readonly stones: THREE.InstancedMesh;
  private slots: Slot[] = [];
  /** where the camera was at the last cull, and the seconds until the next */
  private readonly viewer = new THREE.Vector3();
  private recull = 0;
  private readonly ring: Reward;
  private readonly cairn: Reward;
  /** a soft band of light on the ground along the fairy ring, there once it has opened */
  private readonly halo: THREE.Mesh;
  private readonly haloRadius = uniform(2.5);

  constructor(world: WorldState) {
    this.group.name = 'finds';
    const mushroomGeo = mushroomClusterGeometry();
    const stoneGeo = veinStoneGeometry();
    const instanced = (geo: THREE.BufferGeometry, material: THREE.Material, count: number, name: string) => {
      const mesh = new THREE.InstancedMesh(geo, material, count);
      mesh.name = name;
      mesh.count = 0;
      // small enough that their shadow is lost in the litter's; the shadow passes stay as they were
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      // the instances span the valley: culling by the first one's bounds would hide them all
      mesh.frustumCulled = false;
      this.group.add(mesh);
      return mesh;
    };
    this.mushrooms = instanced(mushroomGeo, findMaterial(EMBER, uniform(0.55)), CAPACITY, 'finds-mushrooms');
    this.stones = instanced(stoneGeo, findMaterial(RHODO, uniform(0.35)), CAPACITY, 'finds-stones');
    const ringGlow = uniform(0);
    const cairnGlow = uniform(0);
    const bloom = buildGroveObject('bloom', world);
    this.ring = { mesh: instanced(mushroomGeo, findMaterial(EMBER, ringGlow), CAPACITY, 'fairy-ring'), extra: instanced(bloom.geometry, bloom.material as THREE.Material, 12, 'fairy-ring-blooms'), pieces: [], extraPieces: [], glow: ringGlow, clock: null, litGlow: 2.2, rise: 0.25 };
    this.cairn = { mesh: instanced(stoneGeo, findMaterial(RHODO, cairnGlow), 12, 'cairn'), extra: null, pieces: [], extraPieces: [], glow: cairnGlow, clock: null, litGlow: 3.2, rise: 1.6 };
    const haloMaterial = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const across = positionLocal.xz.length().sub(this.haloRadius).div(0.55);
    const band = exp(across.mul(across).negate());
    const shimmer = sin(time.mul(0.9).add(positionLocal.x.mul(2.1)).add(positionLocal.z.mul(1.7))).mul(0.15).add(0.85);
    haloMaterial.colorNode = mix(vec3(RHODO.r, RHODO.g, RHODO.b), vec3(EMBER.r, EMBER.g, EMBER.b), sin(positionLocal.x.mul(1.3).add(positionLocal.z)).mul(0.5).add(0.5)).mul(band).mul(shimmer).mul(ringGlow).mul(0.32);
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(9, 9, 36, 36).rotateX(-Math.PI / 2), haloMaterial);
    this.halo.name = 'fairy-ring-halo';
    this.halo.visible = false;
    this.halo.renderOrder = 2;
    this.group.add(this.halo);
    for (const r of [this.ring, this.cairn]) {
      r.mesh.visible = false;
      if (r.extra) r.extra.visible = false;
    }
  }

  /** the finds still hidden in the valley (found ones are simply not given) */
  lay(places: readonly FindPlace[]) {
    const rand = mulberry32(17);
    this.slots = places.map((p) => ({ id: p.id, kind: p.kind, at: new THREE.Vector3(p.x, p.y, p.z), yaw: rand() * TAU, size: SHOWN[p.kind] * (0.85 + rand() * 0.3), picked: null }));
    this.redraw();
  }

  /** where a find stands, if it is still there */
  where(id: string): THREE.Vector3 | null {
    return this.slots.find((s) => s.id === id && s.picked === null)?.at ?? null;
  }

  /** she picks it: it lifts a little and is gone */
  pick(id: string) {
    const slot = this.slots.find((s) => s.id === id);
    if (slot && slot.picked === null) slot.picked = 0;
  }

  private redraw() {
    for (const kind of ['mushroom', 'stone'] as const) {
      const mesh = kind === 'mushroom' ? this.mushrooms : this.stones;
      let n = 0;
      for (const s of this.slots) {
        if (s.kind !== kind || (s.picked !== null && s.picked >= PICK_SECONDS)) continue;
        // too far to be seen: not drawn at all (they are a hand high)
        if (s.at.distanceToSquared(this.viewer) > DRAW_REACH * DRAW_REACH) continue;
        const k = s.picked === null ? 0 : s.picked / PICK_SECONDS;
        scratch.p.copy(s.at).setY(s.at.y + Math.sin(k * Math.PI * 0.5) * 0.35);
        setInstance(mesh, n++, scratch.p, s.yaw + k * 2, s.size * (1 - k * k));
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /**
   * The fairy ring: her twenty mushrooms in a ring around `at`, with rhododendron blooms between, `radius` metres
   * out. `heightAt` sets each on the ground. Animated, they come up one by one around the ring over `seconds`.
   */
  showRing(at: { x: number; z: number }, radius: number, heightAt: (x: number, z: number) => number, animate: boolean, seconds: number) {
    const rand = mulberry32(23);
    const around = (i: number, n: number, r: number, size: number, delayShare: number): Piece => {
      const a = (i / n) * TAU + rand() * 0.08;
      const x = at.x + Math.cos(a) * r;
      const z = at.z + Math.sin(a) * r;
      return { at: new THREE.Vector3(x, heightAt(x, z) - 0.01, z), yaw: rand() * TAU, tilt: 0, size, delay: delayShare * seconds * (i / n) };
    };
    this.ring.pieces = Array.from({ length: CAPACITY }, (_, i) => around(i, CAPACITY, radius + (rand() - 0.5) * 0.3, SHOWN.mushroom * (1.15 + rand() * 0.45), 0.8));
    this.ring.extraPieces = Array.from({ length: 12 }, (_, i) => around(i + 0.5, 12, radius + 0.35, 3.4 + rand() * 0.8, 0.8)).map((p) => ({ ...p, delay: p.delay + 0.25 }));
    this.haloRadius.value = radius;
    // the band lies on the ground as it falls away toward the water, a hand above it
    const base = heightAt(at.x, at.z);
    const grid = this.halo.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < grid.count; i++) grid.setY(i, heightAt(at.x + grid.getX(i), at.z + grid.getZ(i)) - base + 0.1);
    grid.needsUpdate = true;
    this.halo.position.set(at.x, base, at.z);
    this.halo.visible = true;
    this.begin(this.ring, animate);
  }

  /**
   * The cairn: stones stacked on the bank at `at`, largest at the foot. Animated, each rises from the bank and
   * settles on the one below, then the whole cairn lights from within.
   */
  showCairn(at: { x: number; z: number }, groundY: number, animate: boolean, seconds: number) {
    const rand = mulberry32(31);
    const sizes = [8.2, 7.4, 6.6, 5.8, 5.0, 4.3, 3.6, 3.0, 2.4];
    // the vein stone is 4.4 cm high at size 1; each nests a little into the one below
    let y = groundY - 0.05;
    this.cairn.pieces = sizes.map((size, i) => {
      const piece = { at: new THREE.Vector3(at.x + (rand() - 0.5) * 0.06, y, at.z + (rand() - 0.5) * 0.06), yaw: rand() * TAU, tilt: (rand() - 0.5) * 0.08, size, delay: (seconds * 0.75 * i) / sizes.length };
      y += 0.044 * size * 0.86;
      return piece;
    });
    this.begin(this.cairn, animate);
  }

  private begin(reward: Reward, animate: boolean) {
    reward.mesh.visible = true;
    if (reward.extra) reward.extra.visible = true;
    reward.mesh.count = reward.pieces.length;
    if (reward.extra) reward.extra.count = reward.extraPieces.length;
    reward.clock = animate ? 0 : Infinity;
    this.drawReward(reward);
  }

  /** each piece arrives (rising into place) at its delay; the glow comes once every piece is home */
  private drawReward(reward: Reward) {
    const t = reward.clock ?? 0;
    const place = (mesh: THREE.InstancedMesh, pieces: Piece[]) => {
      pieces.forEach((p, i) => {
        const k = Math.min(1, Math.max(0, (t - p.delay) / 0.8));
        const ease = 1 - Math.pow(1 - k, 3);
        scratch.p.copy(p.at).setY(p.at.y - (1 - ease) * reward.rise);
        setInstance(mesh, i, scratch.p, p.yaw + (1 - ease) * 1.5, p.size * (reward.rise > 1 ? 1 : ease), p.tilt);
      });
      mesh.instanceMatrix.needsUpdate = true;
    };
    place(reward.mesh, reward.pieces);
    if (reward.extra) place(reward.extra, reward.extraPieces);
    const last = Math.max(...reward.pieces.map((p) => p.delay), ...reward.extraPieces.map((p) => p.delay)) + 0.8;
    reward.glow.value = reward.litGlow * smooth(last, last + 2, t);
  }

  /** the pieces of a reward that have just come home since the last frame (for a sound or motes each) */
  arrivals(which: 'ring' | 'cairn', dt: number): THREE.Vector3[] {
    const reward = which === 'ring' ? this.ring : this.cairn;
    const t = reward.clock;
    if (t === null || !Number.isFinite(t)) return [];
    return reward.pieces.filter((p) => p.delay + 0.8 <= t && p.delay + 0.8 > t - dt).map((p) => p.at);
  }

  update(dt: number, viewer: THREE.Vector3) {
    this.recull -= dt;
    if (this.recull <= 0) {
      this.recull = 0.5;
      this.viewer.copy(viewer);
      this.redraw();
    }
    let moving = false;
    for (const s of this.slots) {
      if (s.picked === null || s.picked >= PICK_SECONDS) continue;
      s.picked += dt;
      moving = true;
    }
    if (moving) this.redraw();
    for (const reward of [this.ring, this.cairn]) {
      if (reward.clock === null || !Number.isFinite(reward.clock)) continue;
      reward.clock += dt;
      this.drawReward(reward);
      if (reward.clock > 30) {
        reward.clock = Infinity;
        this.drawReward(reward);
      }
    }
  }

  dispose() {
    this.halo.geometry.dispose();
    (this.halo.material as THREE.Material).dispose();
    for (const mesh of [this.mushrooms, this.stones, this.ring.mesh, this.cairn.mesh]) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
  }
}
