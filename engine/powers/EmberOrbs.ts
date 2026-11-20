/**
 * Ember orbs (SCOPE_PLAN §3): a ball of ember light sent from her hand on a soft arc. It is sampled finely along its
 * path and lands on the first thing it meets; every landing is told to whoever listens (missions) after the world's
 * own small reaction. The orbs, their trails and their flashes are three instanced meshes. No light of its own: one
 * more light in the scene is paid by every lit fragment, every frame, even when no orb flies.
 */
import * as THREE from 'three/webgpu';
import type { OrbApi, OrbHit, OrbTarget } from '@/game/EngineApi';
import { glowBall } from './glow';
import { ORB, orbAt, orbLaunch, orbReady } from './rules';

/** what is at a point on an orb's path, if anything solid */
export type OrbProbe = (at: THREE.Vector3) => { target: OrbTarget; id: string | null } | null;

type Flight = { from: THREE.Vector3; velocity: THREE.Vector3; t: number; at: THREE.Vector3; trail: THREE.Vector3[] };
type Flash = { at: THREE.Vector3; t: number };

const TRAIL = 7;
const FLASH_SECONDS = 0.7;

export class EmberOrbs implements OrbApi {
  readonly group = new THREE.Group();
  private readonly flights: Flight[] = [];
  private readonly flashes: Flash[] = [];
  private readonly handlers = new Set<(hit: OrbHit) => void>();
  private readonly cores: THREE.InstancedMesh;
  private readonly halos: THREE.InstancedMesh;
  private readonly trails: THREE.InstancedMesh;
  private lastCast = -Infinity;
  private readonly matrix = new THREE.Matrix4();
  private readonly color = new THREE.Color();
  private readonly sample = new THREE.Vector3();
  private readonly scale = new THREE.Vector3();
  private readonly still = new THREE.Quaternion();
  /** the most recent landing (debug) */
  lastHit: OrbHit | null = null;

  constructor(private readonly probe: OrbProbe) {
    this.group.name = 'ember-orbs';
    this.cores = this.instanced(new THREE.IcosahedronGeometry(0.085, 2), glowBall('ember', 5, 1.2), ORB.pool);
    this.halos = this.instanced(new THREE.IcosahedronGeometry(0.34, 2), glowBall('ember', 1.4, 3), ORB.pool * 3);
    this.trails = this.instanced(new THREE.IcosahedronGeometry(0.05, 1), glowBall('ember', 2.6, 1.6), ORB.pool * TRAIL);
  }

  private instanced(geometry: THREE.BufferGeometry, material: THREE.Material, count: number) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < count; i++) mesh.setColorAt(i, new THREE.Color(0, 0, 0));
    mesh.instanceColor?.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    this.group.add(mesh);
    return mesh;
  }

  onHit(handler: (hit: OrbHit) => void) {
    this.handlers.add(handler);
    return () => void this.handlers.delete(handler);
  }

  /** send one from `from` the way the camera looks (`look`, unit); false while the last one is too recent */
  cast(from: THREE.Vector3, look: THREE.Vector3, now: number): boolean {
    if (!orbReady(now, this.lastCast)) return false;
    this.lastCast = now;
    if (this.flights.length >= ORB.pool) this.flights.shift();
    const v = orbLaunch(look);
    this.flights.push({ from: from.clone(), velocity: new THREE.Vector3(v.x, v.y, v.z), t: 0, at: from.clone(), trail: [] });
    return true;
  }

  /** send one from `from` on the arc that comes down on `to` (debug and captures); false while recharging */
  throwTo(from: THREE.Vector3, to: THREE.Vector3, now: number): boolean {
    if (!orbReady(now, this.lastCast)) return false;
    this.lastCast = now;
    if (this.flights.length >= ORB.pool) this.flights.shift();
    const t = Math.max(0.25, from.distanceTo(to) / ORB.speed);
    const velocity = new THREE.Vector3((to.x - from.x) / t, (to.y - from.y + 0.5 * ORB.gravity * t * t) / t, (to.z - from.z) / t);
    // aimed a hand past the point, so the path meets it rather than stopping just short
    velocity.multiplyScalar(1.04);
    this.flights.push({ from: from.clone(), velocity, t: 0, at: from.clone(), trail: [] });
    return true;
  }

  /** where the most recently cast orb still in the air is, or null when none flies */
  newest(): THREE.Vector3 | null {
    return this.flights[this.flights.length - 1]?.at ?? null;
  }

  /** a bloom of ember light at a point, as an orb gives when it lands (a power given, with reduced motion) */
  flashAt(at: THREE.Vector3) {
    this.flashes.push({ at: at.clone(), t: 0 });
  }

  /** `react` is the world's own answer to a landing, before the handlers hear of it */
  update(dt: number, react: (hit: OrbHit) => void) {
    for (let i = this.flights.length - 1; i >= 0; i--) {
      const f = this.flights[i]!;
      const end = f.t + dt;
      const steps = Math.max(1, Math.ceil((f.velocity.length() * dt) / ORB.step));
      let hit: OrbHit | null = null;
      for (let s = 1; s <= steps && !hit; s++) {
        orbAt(f.from, f.velocity, f.t + (dt * s) / steps, this.sample);
        const met = this.probe(this.sample);
        if (met) hit = { point: { x: this.sample.x, y: this.sample.y, z: this.sample.z }, target: met.target, id: met.id };
      }
      f.trail.unshift(f.at.clone());
      if (f.trail.length > TRAIL) f.trail.pop();
      if (hit) {
        f.at.set(hit.point.x, hit.point.y, hit.point.z);
        this.flights.splice(i, 1);
        this.flashes.push({ at: f.at.clone(), t: 0 });
        this.lastHit = hit;
        react(hit);
        for (const handler of this.handlers) handler(hit);
        continue;
      }
      f.t = end;
      orbAt(f.from, f.velocity, f.t, f.at);
      // nothing met it: it goes out where it is
      if (f.t > ORB.lifeSeconds) {
        this.flights.splice(i, 1);
        this.flashes.push({ at: f.at.clone(), t: FLASH_SECONDS * 0.5 });
      }
    }
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const flash = this.flashes[i]!;
      flash.t += dt;
      if (flash.t >= FLASH_SECONDS) this.flashes.splice(i, 1);
    }
    this.draw();
  }

  /**
   * Behind the loading screen: show one faint copy of each mesh at `at` so its shader is built before the first
   * orb, not during it; null puts them away again.
   */
  warmUp(at: THREE.Vector3 | null) {
    for (const mesh of [this.cores, this.halos, this.trails]) {
      mesh.count = at ? 1 : 0;
      if (!at) continue;
      this.put(mesh, 0, at, 1, 0.001);
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  private put(mesh: THREE.InstancedMesh, index: number, at: THREE.Vector3, size: number, brightness: number) {
    this.matrix.compose(at, this.still, this.scale.setScalar(size));
    mesh.setMatrixAt(index, this.matrix);
    mesh.setColorAt(index, this.color.setScalar(brightness));
  }

  private draw() {
    let halos = 0;
    let trails = 0;
    this.flights.forEach((f, i) => {
      this.put(this.cores, i, f.at, 1, 1);
      this.put(this.halos, halos++, f.at, 1, 1);
      f.trail.forEach((p, k) => this.put(this.trails, trails++, p, 1 - k / TRAIL, 0.8 * (1 - k / TRAIL)));
    });
    // a landing blooms out and is gone
    for (const flash of this.flashes) {
      if (halos >= ORB.pool * 3) break;
      const k = flash.t / FLASH_SECONDS;
      this.put(this.halos, halos++, flash.at, 1 + k * 2.4, (1 - k) * (1 - k) * 1.6);
    }
    this.cores.count = this.flights.length;
    this.halos.count = halos;
    this.trails.count = trails;
    for (const mesh of [this.cores, this.halos, this.trails]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
}
