/**
 * The meadow's wrong voices (SCOPE_PLAN §4): each a small wisp of rhododendron light that floats and wanders a little
 * over the animal holding it, so she can see where a voice is before she hears it. Two instanced meshes (a bright core
 * and a soft halo) carry every wisp, plus the one at her shoulder or riding an orb, which the game places itself.
 */
import * as THREE from 'three/webgpu';
import { glowBall } from '../powers/glow';

const CAPACITY = 4;
/** how high a wisp floats over the ground at its animal (m) */
const FLOAT = 1.75;

export class VoiceWisps {
  readonly group = new THREE.Group();
  private readonly cores: THREE.InstancedMesh;
  private readonly halos: THREE.InstancedMesh;
  private wisps: { x: number; y: number; z: number; phase: number }[] = [];
  private time = 0;
  private readonly matrix = new THREE.Matrix4();
  private readonly at = new THREE.Vector3();
  private readonly scale = new THREE.Vector3();
  private readonly still = new THREE.Quaternion();

  constructor(private readonly groundAt: (x: number, z: number) => number) {
    this.group.name = 'voice-wisps';
    this.cores = this.instanced(new THREE.IcosahedronGeometry(0.07, 2), glowBall('rhodo', 4, 1.2));
    this.halos = this.instanced(new THREE.IcosahedronGeometry(0.22, 2), glowBall('rhodo', 1.1, 2.8));
  }

  private instanced(geometry: THREE.BufferGeometry, material: THREE.Material) {
    const mesh = new THREE.InstancedMesh(geometry, material, CAPACITY);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < CAPACITY; i++) mesh.setColorAt(i, new THREE.Color(1, 1, 1));
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    this.group.add(mesh);
    return mesh;
  }

  /** one wisp over each of these spots (an animal holding a voice that is not its own) */
  set(spots: { x: number; z: number }[]) {
    if (spots.length > CAPACITY) throw new Error(`VoiceWisps: more than ${CAPACITY} wisps`);
    this.wisps = spots.map((s, i) => ({ x: s.x, y: this.groundAt(s.x, s.z) + FLOAT, z: s.z, phase: i * 1.9 }));
  }

  /** `still`: reduced motion, the wisps hold their place and only breathe */
  update(dt: number, still: boolean) {
    this.time += dt;
    const t = this.time;
    this.wisps.forEach((w, i) => {
      const drift = still ? 0 : 1;
      this.at.set(w.x + Math.sin(t * 0.9 + w.phase) * 0.35 * drift, w.y + Math.sin(t * 1.7 + w.phase) * 0.12 * drift, w.z + Math.cos(t * 0.7 + w.phase) * 0.35 * drift);
      const breath = 1 + Math.sin(t * 2.3 + w.phase) * 0.12;
      this.matrix.compose(this.at, this.still, this.scale.setScalar(breath));
      this.cores.setMatrixAt(i, this.matrix);
      this.halos.setMatrixAt(i, this.matrix);
    });
    this.cores.count = this.halos.count = this.wisps.length;
    this.cores.instanceMatrix.needsUpdate = true;
    this.halos.instanceMatrix.needsUpdate = true;
  }
}
