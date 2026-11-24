/**
 * Everything she casts, in flight (SCOPE_PLAN §3): ember orbs before the forest changes her, staff bolts after. One
 * pool of flights follows `rules.ts`: each is swept along its path every frame and lands on the first thing it
 * meets, and every landing is told to whoever listens (missions) after the world's own small reaction. How a kind
 * looks is its `ProjectileLook`; nothing here asks which kind a flight is.
 */
import * as THREE from 'three/webgpu';
import type { OrbApi, OrbHit, OrbTarget } from '@/game/EngineApi';
import { castReady, EMBER, firstMeeting, launchVelocity, PROJECTILE_POOL, projectileAt, type ProjectileKind, type ProjectileSpec } from './rules';

/** what is at a point on a path, if anything solid */
export type OrbProbe = (at: THREE.Vector3) => { target: OrbTarget; id: string | null } | null;

/** one slot of the pool; a slot keeps its index for the life of its flight */
export type Flight = { active: boolean; spec: ProjectileSpec; from: THREE.Vector3; velocity: THREE.Vector3; t: number; at: THREE.Vector3 };

/** what the looks need to know about the frame */
export type FrameView = {
  camera: THREE.Camera;
  /** reduced motion: effects fade where they are and nothing flies or spreads */
  still: boolean;
  /** where the tip of her staff is now, if she carries it */
  staffTip: THREE.Vector3 | null;
};

export type ProjectileLook = {
  readonly group: THREE.Group;
  launched(slot: number, flight: Flight, still: boolean): void;
  /** it met something (`landed`) or went out in the air; `flight.at` is where */
  ended(slot: number, flight: Flight, landed: boolean, still: boolean): void;
  /** age its effects by `dt` and draw every flight of its kind */
  update(dt: number, flights: readonly Flight[], view: FrameView): void;
  /** behind the loading screen: one faint copy of each mesh at `at` so its shader is built before first use; null puts them away */
  warmUp(at: THREE.Vector3 | null): void;
};

export class Projectiles implements OrbApi {
  readonly group = new THREE.Group();
  private readonly flights: Flight[];
  private readonly handlers = new Set<(hit: OrbHit) => void>();
  private lastCast = -Infinity;
  private lastSlot = -1;
  private readonly sample = new THREE.Vector3();
  private met: ReturnType<OrbProbe> = null;
  private readonly meets = (at: THREE.Vector3) => (this.met = this.probe(at)) !== null;
  /** the most recent landing (debug) */
  lastHit: OrbHit | null = null;

  constructor(
    private readonly probe: OrbProbe,
    private readonly looks: Record<ProjectileKind, ProjectileLook>,
  ) {
    this.group.name = 'projectiles';
    for (const look of Object.values(looks)) this.group.add(look.group);
    // every spec is written over at the first cast; the ember's is only a placeholder of the right type
    this.flights = Array.from({ length: PROJECTILE_POOL }, () => ({ active: false, spec: EMBER, from: new THREE.Vector3(), velocity: new THREE.Vector3(), t: 0, at: new THREE.Vector3() }));
  }

  onHit(handler: (hit: OrbHit) => void) {
    this.handlers.add(handler);
    return () => void this.handlers.delete(handler);
  }

  /** send one from `from` the way `look` points (unit; the spec lifts it); false while the last one is too recent */
  cast(spec: ProjectileSpec, from: THREE.Vector3, look: THREE.Vector3, now: number, still: boolean): boolean {
    if (!castReady(spec, now, this.lastCast)) return false;
    const slot = this.flights.findIndex((f) => !f.active);
    if (slot < 0) return false;
    this.lastCast = now;
    this.lastSlot = slot;
    const f = this.flights[slot]!;
    f.active = true;
    f.spec = spec;
    f.from.copy(from);
    f.at.copy(from);
    f.t = 0;
    launchVelocity(spec, look, f.velocity);
    this.looks[spec.kind].launched(slot, f, still);
    return true;
  }

  /** where the most recently cast one still in the air is, or null when it has landed */
  newest(): THREE.Vector3 | null {
    const f = this.flights[this.lastSlot];
    return f?.active ? f.at : null;
  }

  /** `react` is the world's own answer to a landing, before the handlers hear of it */
  update(dt: number, view: FrameView, react: (hit: OrbHit, spec: ProjectileSpec) => void) {
    for (let slot = 0; slot < this.flights.length; slot++) {
      const f = this.flights[slot]!;
      if (!f.active) continue;
      const look = this.looks[f.spec.kind];
      const end = Math.min(f.t + dt, f.spec.lifeSeconds);
      const landed = firstMeeting(f.spec, f.from, f.velocity, f.t, end, this.meets, this.sample) >= 0;
      f.at.copy(this.sample);
      f.t = end;
      if (landed && this.met) {
        f.active = false;
        look.ended(slot, f, true, view.still);
        const hit: OrbHit = { point: { x: f.at.x, y: f.at.y, z: f.at.z }, target: this.met.target, id: this.met.id };
        this.lastHit = hit;
        react(hit, f.spec);
        for (const handler of this.handlers) handler(hit);
      } else if (f.t >= f.spec.lifeSeconds) {
        // nothing met it: it goes out where it is
        f.active = false;
        look.ended(slot, f, false, view.still);
      }
    }
    for (const look of Object.values(this.looks)) look.update(dt, this.flights, view);
  }

  warmUp(at: THREE.Vector3 | null) {
    for (const look of Object.values(this.looks)) look.warmUp(at);
  }
}

/** an instanced mesh of lights, each with its own brightness, none drawn until one is placed */
export function lightInstances(geometry: THREE.BufferGeometry, material: THREE.Material, count: number): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const black = new THREE.Color(0, 0, 0);
  for (let i = 0; i < count; i++) mesh.setColorAt(i, black);
  mesh.instanceColor?.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return mesh;
}

/** after writing instances 0..count-1 this frame */
export function showInstances(mesh: THREE.InstancedMesh, count: number) {
  mesh.count = count;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}
