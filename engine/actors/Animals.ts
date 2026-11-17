/**
 * The four animals of the meadow (PRODUCT_SPEC §5.6), built from primitives until real models replace them.
 * Each idles in its own way and has two reactions: `happy` when it gets its voice back, and a comic `confused`
 * when offered the wrong one (the deer shakes its head, the frog puffs up, the raven tilts its head, the
 * hummingbird flies backward).
 */
import * as THREE from 'three/webgpu';
import { MEADOW_ANIMALS } from '../world/valley/layout';

export type AnimalId = keyof typeof MEADOW_ANIMALS;
export type Reaction = 'happy' | 'confused' | 'call';
type Part = THREE.Object3D;
type Rig = { root: THREE.Group; parts: Record<string, Part>; baseY: number };

const REACTION_SECONDS = 1.6;
const mat = (color: number, roughness = 0.85) => new THREE.MeshStandardNodeMaterial({ color, roughness });
const mesh = (geo: THREE.BufferGeometry, color: number) => {
  const m = new THREE.Mesh(geo, mat(color));
  m.castShadow = true;
  return m;
};
const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T => {
  o.position.set(x, y, z);
  return o;
};

function deer(): Rig {
  const root = new THREE.Group();
  const coat = 0x9a6b45;
  const body = at(mesh(new THREE.CapsuleGeometry(0.2, 0.62, 6, 12).rotateX(Math.PI / 2), coat), 0, 0.82, 0);
  const neck = new THREE.Group();
  neck.position.set(0, 0.95, 0.38);
  neck.add(at(mesh(new THREE.CapsuleGeometry(0.085, 0.34, 4, 10), coat), 0, 0.2, 0.06));
  const head = new THREE.Group();
  head.position.set(0, 0.46, 0.12);
  head.add(mesh(new THREE.SphereGeometry(0.1, 12, 10).scale(0.9, 0.95, 1.35), coat));
  head.add(at(mesh(new THREE.SphereGeometry(0.035, 8, 8), 0x2a1c14), 0, -0.02, 0.14));
  for (const s of [-1, 1]) {
    head.add(at(mesh(new THREE.ConeGeometry(0.035, 0.13, 6).rotateZ(-s * 0.5), coat), s * 0.09, 0.11, -0.03));
    head.add(at(mesh(new THREE.SphereGeometry(0.013, 6, 6), 0x111111), s * 0.07, 0.03, 0.07));
  }
  neck.add(head);
  neck.rotation.x = 0.35;
  for (const [x, z] of [[-0.12, 0.3], [0.12, 0.3], [-0.12, -0.3], [0.12, -0.3]] as const) {
    root.add(at(mesh(new THREE.CapsuleGeometry(0.038, 0.56, 4, 8), 0x7d573a), x, 0.33, z));
  }
  const tail = at(mesh(new THREE.SphereGeometry(0.05, 8, 8).scale(0.8, 1.2, 0.8), 0xf0e8dc), 0, 0.9, -0.42);
  root.add(body, neck, tail);
  return { root, parts: { neck, head, tail }, baseY: 0 };
}

function frog(): Rig {
  const root = new THREE.Group();
  const green = 0x5f8a3a;
  const body = at(mesh(new THREE.SphereGeometry(0.075, 14, 12).scale(1.1, 0.75, 1.3), green), 0, 0.055, 0);
  const throat = at(mesh(new THREE.SphereGeometry(0.04, 10, 10), 0xd9d6a0), 0, 0.04, 0.07);
  for (const s of [-1, 1]) {
    root.add(at(mesh(new THREE.SphereGeometry(0.022, 8, 8), green), s * 0.04, 0.105, 0.05));
    root.add(at(mesh(new THREE.SphereGeometry(0.012, 6, 6), 0x111111), s * 0.045, 0.112, 0.062));
    root.add(at(mesh(new THREE.SphereGeometry(0.04, 8, 8).scale(1, 0.6, 1.5), 0x4f7631), s * 0.085, 0.03, -0.04));
  }
  root.add(body, throat);
  root.scale.setScalar(1.8);
  return { root, parts: { body, throat }, baseY: 0 };
}

function bird(color: number, size: number, beak: number): Rig {
  const root = new THREE.Group();
  const body = mesh(new THREE.SphereGeometry(0.06, 12, 10).scale(1, 0.95, 1.5), color);
  const head = new THREE.Group();
  head.position.set(0, 0.06, 0.07);
  head.add(mesh(new THREE.SphereGeometry(0.04, 12, 10), color));
  head.add(at(mesh(new THREE.ConeGeometry(0.011, beak, 6).rotateX(Math.PI / 2), 0x1a1a1a), 0, 0, 0.04 + beak / 2));
  for (const s of [-1, 1]) head.add(at(mesh(new THREE.SphereGeometry(0.007, 6, 6), 0x0a0a0a), s * 0.026, 0.01, 0.028));
  const tail = at(mesh(new THREE.BoxGeometry(0.04, 0.006, 0.11), color), 0, 0.005, -0.13);
  const wing = (s: number) => {
    const w = mesh(new THREE.BoxGeometry(0.11, 0.006, 0.08), color);
    w.geometry.translate(0.055 * s, 0, 0);
    return at(w, 0.035 * s, 0.03, 0);
  };
  const wingL = wing(-1);
  const wingR = wing(1);
  root.add(body, head, tail, wingL, wingR);
  root.scale.setScalar(size);
  return { root, parts: { head, wingL, wingR }, baseY: 0 };
}

const BUILD: Record<AnimalId, () => Rig> = {
  deer,
  frog,
  raven: () => bird(0x17181c, 2.6, 0.06),
  hummingbird: () => {
    const rig = bird(0x2f7d5a, 0.75, 0.085);
    rig.baseY = 1.25;
    return rig;
  },
};

export class Animals {
  readonly group = new THREE.Group();
  private readonly rigs = {} as Record<AnimalId, Rig>;
  private readonly reactions = new Map<AnimalId, { kind: Reaction; t: number }>();
  private time = 0;

  constructor(groundAt: (x: number, z: number) => number, lookAt: { x: number; z: number }) {
    this.group.name = 'animals';
    for (const id of Object.keys(MEADOW_ANIMALS) as AnimalId[]) {
      const spot = MEADOW_ANIMALS[id];
      const rig = BUILD[id]();
      rig.baseY += groundAt(spot.x, spot.z);
      rig.root.position.set(spot.x, rig.baseY, spot.z);
      rig.root.rotation.y = Math.atan2(lookAt.x - spot.x, lookAt.z - spot.z);
      rig.root.name = id;
      this.rigs[id] = rig;
      this.group.add(rig.root);
    }
  }

  react(id: AnimalId, kind: Reaction) {
    this.reactions.set(id, { kind, t: 0 });
  }

  update(dt: number) {
    this.time += dt;
    const t = this.time;
    for (const id of Object.keys(this.rigs) as AnimalId[]) {
      const rig = this.rigs[id];
      const { root, parts } = rig;
      const r = this.reactions.get(id);
      if (r) {
        r.t += dt;
        if (r.t >= REACTION_SECONDS) this.reactions.delete(id);
      }
      const k = r ? Math.sin((r.t / REACTION_SECONDS) * Math.PI) : 0;
      const confused = r?.kind === 'confused' ? k : 0;
      const lively = r && r.kind !== 'confused' ? k : 0;
      const spot = MEADOW_ANIMALS[id];
      root.position.set(spot.x, rig.baseY, spot.z);
      switch (id) {
        case 'deer':
          // grazing glance; shakes its head at the wrong voice; lifts its head and flicks its tail when glad
          parts.neck!.rotation.x = 0.35 + Math.sin(t * 0.4) * 0.12 - lively * 0.5;
          parts.head!.rotation.y = Math.sin(t * 0.7) * 0.25 + Math.sin(t * 22) * 0.5 * confused;
          parts.tail!.rotation.x = Math.sin(t * 9) * 0.5 * lively;
          root.position.y += Math.abs(Math.sin(t * 10)) * 0.08 * lively;
          break;
        case 'frog':
          parts.throat!.scale.setScalar(1 + Math.max(0, Math.sin(t * 3)) * 0.25 + lively * 0.6);
          parts.body!.scale.setScalar(1 + confused * 0.45);
          root.position.y += Math.abs(Math.sin(t * 7)) * 0.3 * lively;
          break;
        case 'raven':
          parts.head!.rotation.y = Math.sin(t * 0.9) > 0.7 ? 0.6 : -0.2;
          parts.head!.rotation.z = confused * 0.9;
          parts.wingL!.rotation.z = 1.3 - lively * 1.6 * Math.abs(Math.sin(t * 14));
          parts.wingR!.rotation.z = -1.3 + lively * 1.6 * Math.abs(Math.sin(t * 14));
          root.position.y += lively * 0.35;
          break;
        case 'hummingbird': {
          // hovers in a slow figure of eight; backs away from the wrong voice; loops when glad
          const flap = Math.sin(t * 90) * 1.1;
          parts.wingL!.rotation.z = -flap;
          parts.wingR!.rotation.z = flap;
          const back = new THREE.Vector3(-Math.sin(root.rotation.y), 0, -Math.cos(root.rotation.y));
          root.position.x += Math.sin(t * 0.9) * 0.35 + back.x * confused * 1.2;
          root.position.z += Math.sin(t * 1.8) * 0.18 + back.z * confused * 1.2;
          root.position.y += Math.sin(t * 2.3) * 0.08 + Math.sin(lively * Math.PI) * 0.6;
          break;
        }
      }
    }
  }
}
