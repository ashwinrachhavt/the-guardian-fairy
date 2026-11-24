/**
 * How a staff bolt looks: a white-hot ember core drawn out along its flight, a streak behind it that thins into
 * rhododendron pink and hangs a moment after it, a flash at the staff's tip as it leaves, and where it lands a burst
 * of light, a few sparks and a quick ring. Ember, pink and warm white only (DESIGN_SYSTEM §4). Four instanced meshes, no light of its own (as the
 * ember orbs), and nothing allocated once built.
 */
import * as THREE from 'three/webgpu';
import { mulberry32 } from '../core/random';
import { glowBall, glowBolt, glowRing, glowTail, taperedRibbon } from './glow';
import { lightInstances, showInstances, type Flight, type FrameView, type ProjectileLook } from './Projectiles';
import { BOLT, PROJECTILE_POOL } from './rules';

/** the core: this thick and this long (m), the same whatever the frame rate, in a soft light this wide */
const CORE = { radius: 0.085, length: 0.8, glow: 0.3 };
/**
 * The streak: as wide as this at the bolt, as long as this at most (m), and it hangs in the air this long after the
 * bolt is gone (s), a line from her staff to where it struck.
 */
const TAIL = { width: 0.2, length: 9, fadeSeconds: 0.22 };
const MUZZLE = { seconds: 0.12, from: 0.1, to: 0.26, brightness: 1.1 };
const BURST = { seconds: 0.22, from: 0.16, to: 0.5, brightness: 1.2 };
/** one that meets nothing only winks out */
const FIZZLE = { seconds: 0.16, from: 0.16, to: 0.3, brightness: 0.9 };
const RING = { seconds: 0.3, from: 0.15, to: 0.95, brightness: 1.5 };
/** a landing's light is drawn this far above what it struck and back the way it came (m), clear of the ground it would sink into */
const LANDING = { up: 0.3, back: 0.2 };
const SPARK = { each: 6, seconds: 0.42, speed: 3.4, back: 2.2, gravity: 7, radius: 0.03, stretch: 0.045 };

const FLASHES = BOLT.pool * 2;
const RINGS = BOLT.pool;
const SPARKS = BOLT.pool * SPARK.each;

type Tail = { head: THREE.Vector3; aim: THREE.Quaternion; length: number; fade: number };
type Flash = { at: THREE.Vector3; t: number; seconds: number; from: number; to: number; brightness: number; atTip: boolean };
type Ring = { at: THREE.Vector3; t: number };
type Spark = { at: THREE.Vector3; velocity: THREE.Vector3; t: number };

const AHEAD = new THREE.Vector3(0, 0, 1);
const easeOut = (k: number) => 1 - (1 - k) * (1 - k);

export class StaffBolts implements ProjectileLook {
  readonly group = new THREE.Group();
  private readonly tails: Tail[] = Array.from({ length: PROJECTILE_POOL }, () => ({ head: new THREE.Vector3(), aim: new THREE.Quaternion(), length: 0, fade: 0 }));
  private readonly flashes: Flash[] = Array.from({ length: FLASHES }, () => ({ at: new THREE.Vector3(), t: 1, seconds: 1, from: 0, to: 0, brightness: 0, atTip: false }));
  private readonly rings: Ring[] = Array.from({ length: RINGS }, () => ({ at: new THREE.Vector3(), t: RING.seconds }));
  private readonly sparks: Spark[] = Array.from({ length: SPARKS }, () => ({ at: new THREE.Vector3(), velocity: new THREE.Vector3(), t: SPARK.seconds }));
  private nextSpark = 0;
  private readonly random = mulberry32(29);
  /** bolt cores and sparks */
  private readonly coreMesh: THREE.InstancedMesh;
  /** the soft light round each core, and every flash */
  private readonly haloMesh: THREE.InstancedMesh;
  private readonly tailMesh: THREE.InstancedMesh;
  private readonly ringMesh: THREE.InstancedMesh;
  private readonly matrix = new THREE.Matrix4();
  private readonly color = new THREE.Color();
  private readonly scale = new THREE.Vector3();
  private readonly direction = new THREE.Vector3();
  private readonly landing = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly upright = new THREE.Quaternion();

  constructor() {
    this.group.name = 'staff-bolts';
    const ball = new THREE.IcosahedronGeometry(1, 2);
    this.coreMesh = lightInstances(ball, glowBolt(5.5), BOLT.pool + SPARKS);
    // a steep falloff: at night a flatter one fills in to a hard yellow disc
    this.haloMesh = lightInstances(ball, glowBall('ember', 1.3, 3.4), BOLT.pool + FLASHES);
    this.tailMesh = lightInstances(taperedRibbon(0.12), glowTail(2.6), PROJECTILE_POOL);
    this.ringMesh = lightInstances(new THREE.PlaneGeometry(2, 2), glowRing('rhodo', 1.6), RINGS);
    this.group.add(this.coreMesh, this.haloMesh, this.tailMesh, this.ringMesh);
  }

  launched(slot: number, flight: Flight) {
    const tail = this.tails[slot]!;
    tail.aim.setFromUnitVectors(AHEAD, this.direction.copy(flight.velocity).normalize());
    tail.head.copy(flight.from);
    tail.length = 0;
    tail.fade = 1;
    this.flash(flight.from, MUZZLE, true);
  }

  ended(slot: number, flight: Flight, landed: boolean, still: boolean) {
    this.tails[slot]!.head.copy(flight.at);
    if (!landed) {
      this.flash(flight.at, FIZZLE, false);
      return;
    }
    this.direction.copy(flight.velocity).normalize();
    const at = this.landing.copy(flight.at).addScaledVector(this.direction, -LANDING.back);
    at.y += LANDING.up;
    this.flash(at, BURST, false);
    if (still) return;
    const ring = this.rings.reduce((oldest, r) => (r.t > oldest.t ? r : oldest));
    ring.at.copy(at);
    ring.t = 0;
    // sparks thrown back the way the bolt came, and up
    for (let i = 0; i < SPARK.each; i++) {
      const spark = this.sparks[this.nextSpark]!;
      this.nextSpark = (this.nextSpark + 1) % SPARKS;
      spark.at.copy(at);
      spark.velocity.set(this.random() - 0.5, this.random() * 0.5 + 0.25, this.random() - 0.5).normalize().multiplyScalar(SPARK.speed * (0.6 + this.random() * 0.6)).addScaledVector(this.direction, -SPARK.back);
      spark.t = 0;
    }
  }

  private flash(at: THREE.Vector3, shape: { seconds: number; from: number; to: number; brightness: number }, atTip: boolean) {
    const flash = this.flashes.reduce((oldest, f) => (f.t / f.seconds > oldest.t / oldest.seconds ? f : oldest));
    flash.at.copy(at);
    flash.t = 0;
    flash.seconds = shape.seconds;
    flash.from = shape.from;
    flash.to = shape.to;
    flash.brightness = shape.brightness;
    flash.atTip = atTip;
  }

  update(dt: number, flights: readonly Flight[], view: FrameView) {
    let cores = 0;
    let halos = 0;
    let tails = 0;
    let rings = 0;
    flights.forEach((f, slot) => {
      const tail = this.tails[slot]!;
      const flying = f.active && f.spec.kind === 'bolt';
      if (flying) {
        tail.head.copy(f.at);
        tail.length = Math.min(TAIL.length, f.at.distanceTo(f.from));
        this.place(this.coreMesh, cores++, f.at, tail.aim, CORE.radius, CORE.length, 1);
        this.place(this.haloMesh, halos++, f.at, this.upright, CORE.glow, CORE.glow, 1);
      } else if (tail.fade > 0) {
        tail.fade = Math.max(0, tail.fade - dt / TAIL.fadeSeconds);
      }
      // the streak outlives its bolt by a moment, fading where it hangs
      if (tail.fade > 0 && tail.length > 0.05) this.place(this.tailMesh, tails++, tail.head, tail.aim, TAIL.width, tail.length, tail.fade * tail.fade);
    });
    for (const flash of this.flashes) {
      if (flash.t >= flash.seconds) continue;
      const k = flash.t / flash.seconds;
      // the flash at the staff's tip rides with the tip as her arm goes out
      if (flash.atTip && view.staffTip) flash.at.copy(view.staffTip);
      // with reduced motion it fades where it is, without spreading
      const size = view.still ? (flash.from + flash.to) / 2 : flash.from + (flash.to - flash.from) * easeOut(k);
      this.place(this.haloMesh, halos++, flash.at, this.upright, size, size, flash.brightness * (1 - k) * (1 - k));
      flash.t += dt;
    }
    for (const ring of this.rings) {
      if (ring.t >= RING.seconds) continue;
      const k = ring.t / RING.seconds;
      const size = RING.from + (RING.to - RING.from) * easeOut(k);
      this.place(this.ringMesh, rings++, ring.at, view.camera.quaternion, size, size, RING.brightness * (1 - k));
      ring.t += dt;
    }
    for (const spark of this.sparks) {
      if (spark.t >= SPARK.seconds) continue;
      const k = spark.t / SPARK.seconds;
      this.turn.setFromUnitVectors(AHEAD, this.direction.copy(spark.velocity).normalize());
      this.place(this.coreMesh, cores++, spark.at, this.turn, SPARK.radius * (1 - k * 0.6), SPARK.radius + SPARK.stretch * spark.velocity.length() * (1 - k), 0.8 * (1 - k));
      spark.velocity.y -= SPARK.gravity * dt;
      spark.at.addScaledVector(spark.velocity, dt);
      spark.t += dt;
    }
    showInstances(this.coreMesh, cores);
    showInstances(this.haloMesh, halos);
    showInstances(this.tailMesh, tails);
    showInstances(this.ringMesh, rings);
  }

  warmUp(at: THREE.Vector3 | null) {
    for (const mesh of [this.coreMesh, this.haloMesh, this.tailMesh, this.ringMesh]) {
      if (at) this.place(mesh, 0, at, this.upright, 0.1, 0.1, 0.001);
      showInstances(mesh, at ? 1 : 0);
    }
  }

  /** one instance at `at`, turned by `aim`, `across` wide and `along` long on its own z, at `brightness` */
  private place(mesh: THREE.InstancedMesh, index: number, at: THREE.Vector3, aim: THREE.Quaternion, across: number, along: number, brightness: number) {
    this.matrix.compose(at, aim, this.scale.set(across, across, along));
    mesh.setMatrixAt(index, this.matrix);
    mesh.setColorAt(index, this.color.setScalar(brightness));
  }
}
