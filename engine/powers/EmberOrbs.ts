/**
 * How an ember orb looks (SCOPE_PLAN §3): a ball of ember light on a soft arc from her hand, a short trail of where
 * it has been, and a bloom of light where it lands. The orbs, their trails and their flashes are three instanced
 * meshes. No light of its own: one more light in the scene is paid by every lit fragment, every frame, even when no
 * orb flies.
 */
import * as THREE from 'three/webgpu';
import { glowBall } from './glow';
import { lightInstances, showInstances, type Flight, type FrameView, type ProjectileLook } from './Projectiles';
import { EMBER, PROJECTILE_POOL } from './rules';

const TRAIL = 7;
const FLASH_SECONDS = 0.7;
const FLASHES = EMBER.pool * 2;

type Flash = { at: THREE.Vector3; t: number };

export class EmberOrbs implements ProjectileLook {
  readonly group = new THREE.Group();
  /** where each slot's orb has been, newest first */
  private readonly trail: { points: THREE.Vector3[]; length: number }[];
  private readonly flashes: Flash[] = Array.from({ length: FLASHES }, () => ({ at: new THREE.Vector3(), t: FLASH_SECONDS }));
  private readonly cores: THREE.InstancedMesh;
  private readonly halos: THREE.InstancedMesh;
  private readonly trails: THREE.InstancedMesh;
  private readonly matrix = new THREE.Matrix4();
  private readonly color = new THREE.Color();
  private readonly scale = new THREE.Vector3();
  private readonly upright = new THREE.Quaternion();

  constructor() {
    this.group.name = 'ember-orbs';
    this.trail = Array.from({ length: PROJECTILE_POOL }, () => ({ points: Array.from({ length: TRAIL }, () => new THREE.Vector3()), length: 0 }));
    this.cores = lightInstances(new THREE.IcosahedronGeometry(0.085, 2), glowBall('ember', 5, 1.2), EMBER.pool);
    this.halos = lightInstances(new THREE.IcosahedronGeometry(0.34, 2), glowBall('ember', 1.4, 3), EMBER.pool + FLASHES);
    this.trails = lightInstances(new THREE.IcosahedronGeometry(0.05, 1), glowBall('ember', 2.6, 1.6), EMBER.pool * TRAIL);
    this.group.add(this.cores, this.halos, this.trails);
  }

  launched(slot: number) {
    this.trail[slot]!.length = 0;
  }

  ended(_slot: number, flight: Flight, landed: boolean) {
    // one that met nothing goes out more quietly
    this.flashAt(flight.at, landed ? 0 : FLASH_SECONDS * 0.5);
  }

  /** a bloom of ember light at a point, as an orb gives when it lands (a power given, with reduced motion) */
  flashAt(at: THREE.Vector3, age = 0) {
    const flash = this.flashes.reduce((oldest, f) => (f.t > oldest.t ? f : oldest));
    flash.at.copy(at);
    flash.t = age;
  }

  update(dt: number, flights: readonly Flight[], _view: FrameView) {
    let cores = 0;
    let halos = 0;
    let trails = 0;
    flights.forEach((f, slot) => {
      if (!f.active || f.spec.kind !== 'ember') return;
      this.put(this.cores, cores++, f.at, 1, 1);
      this.put(this.halos, halos++, f.at, 1, 1);
      const trail = this.trail[slot]!;
      for (let k = 0; k < trail.length; k++) this.put(this.trails, trails++, trail.points[k]!, 1 - k / TRAIL, 0.8 * (1 - k / TRAIL));
      // this frame's place is the head of the next frame's trail
      const last = trail.points.pop()!;
      trail.points.unshift(last.copy(f.at));
      trail.length = Math.min(TRAIL, trail.length + 1);
    });
    // a landing blooms out and is gone
    for (const flash of this.flashes) {
      if (flash.t >= FLASH_SECONDS) continue;
      const k = flash.t / FLASH_SECONDS;
      this.put(this.halos, halos++, flash.at, 1 + k * 2.4, (1 - k) * (1 - k) * 1.6);
      flash.t += dt;
    }
    showInstances(this.cores, cores);
    showInstances(this.halos, halos);
    showInstances(this.trails, trails);
  }

  warmUp(at: THREE.Vector3 | null) {
    for (const mesh of [this.cores, this.halos, this.trails]) {
      if (at) this.put(mesh, 0, at, 1, 0.001);
      showInstances(mesh, at ? 1 : 0);
    }
  }

  private put(mesh: THREE.InstancedMesh, index: number, at: THREE.Vector3, size: number, brightness: number) {
    this.matrix.compose(at, this.upright, this.scale.setScalar(size));
    mesh.setMatrixAt(index, this.matrix);
    mesh.setColorAt(index, this.color.setScalar(brightness));
  }
}
