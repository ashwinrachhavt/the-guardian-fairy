/**
 * What the keepsakes look like (game/keepsakes.ts): the memory lights that hover by the keeper's trail and come to her
 * hand, and a bark boat with a yellow flower that rides the creek downstream. Everything moves on game time.
 */
import * as THREE from 'three/webgpu';
import { glowBall } from '../powers/glow';
import { creekX } from '../world/valley/layout';

const LIGHT_HEIGHT = 1.35;
const COME_SECONDS = 1.1;
const FADE_SECONDS = 0.45;
/** the boat: how fast the creek carries it (m/s), how long it is watched, and its last moments shrinking out of sight */
const BOAT_SPEED = 1.25;
const BOAT_SECONDS = 15;
const BOAT_FADE_SECONDS = 2;
/** it leaves her hand at the bank and is drawn out to the middle of the water over this long */
const BOAT_DRIFT_OUT_SECONDS = 2.2;

type Light = { id: string; root: THREE.Group; home: THREE.Vector3; phase: number; coming: { from: THREE.Vector3; to: THREE.Object3D; t: number; done: () => void } | null };
type Boat = { root: THREE.Group; fromX: number; z: number; t: number; done: () => void };

function buildBoat(): THREE.Group {
  const boat = new THREE.Group();
  const bark = new THREE.MeshStandardNodeMaterial({ color: 0x4b3726, roughness: 1, side: THREE.DoubleSide });
  // a curl of bark: half a tube lying on its back, open to the sky
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.46, 10, 1, true, 0, Math.PI), bark);
  hull.rotation.set(Math.PI / 2, 0, Math.PI / 2);
  hull.scale.set(1, 1, 0.55);
  const petal = new THREE.MeshStandardNodeMaterial({ color: 0xf2d24b, roughness: 0.8, side: THREE.DoubleSide });
  const heart = new THREE.MeshStandardNodeMaterial({ color: 0xb8791f, roughness: 0.9 });
  const flower = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const p = new THREE.Mesh(new THREE.CircleGeometry(0.034, 8), petal);
    const a = (i / 7) * Math.PI * 2;
    p.position.set(Math.cos(a) * 0.04, 0, Math.sin(a) * 0.04);
    p.rotation.set(-Math.PI / 2 + 0.35, 0, 0);
    p.rotation.y = -a + Math.PI / 2;
    p.rotation.order = 'YXZ';
    flower.add(p);
  }
  flower.add(new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), heart));
  flower.position.set(0, 0.035, 0.03);
  boat.add(hull, flower);
  boat.traverse((o) => {
    o.castShadow = false;
  });
  return boat;
}

export class Keepsakes {
  readonly group = new THREE.Group();
  private readonly core = glowBall('ember', 5, 1.2);
  private readonly halo = glowBall('ember', 1.3, 2.8);
  private readonly coreGeometry = new THREE.IcosahedronGeometry(0.05, 2);
  private readonly haloGeometry = new THREE.IcosahedronGeometry(0.32, 2);
  private lights: Light[] = [];
  private boat: Boat | null = null;
  private readonly boatMesh = buildBoat();
  private readonly hand = new THREE.Vector3();

  constructor(
    private readonly heightAt: (x: number, z: number) => number,
    private readonly waterAt: (z: number) => number,
  ) {
    this.boatMesh.visible = false;
    this.group.add(this.boatMesh);
  }

  /** the lights waiting by the trail are exactly these; one on its way to her hand finishes its flight */
  setLights(places: readonly { id: string; x: number; z: number }[]) {
    const wanted = new Set(places.map((p) => p.id));
    this.lights = this.lights.filter((light) => {
      if (wanted.has(light.id) || light.coming) return true;
      this.group.remove(light.root);
      return false;
    });
    for (const place of places) {
      if (this.lights.some((l) => l.id === place.id)) continue;
      const root = new THREE.Group();
      const core = new THREE.Mesh(this.coreGeometry, this.core);
      const halo = new THREE.Mesh(this.haloGeometry, this.halo);
      core.renderOrder = halo.renderOrder = 2;
      root.add(core, halo);
      const home = new THREE.Vector3(place.x, this.heightAt(place.x, place.z) + LIGHT_HEIGHT, place.z);
      root.position.copy(home);
      this.group.add(root);
      this.lights.push({ id: place.id, root, home, phase: (place.x * 1.7 + place.z * 0.9) % (Math.PI * 2), coming: null });
    }
  }

  /** the light `id` flies to `hand` and goes out there; resolves when it is gone (at once if there is no such light) */
  take(id: string, hand: THREE.Object3D): Promise<void> {
    const light = this.lights.find((l) => l.id === id && !l.coming);
    if (!light) return Promise.resolve();
    return new Promise((done) => {
      light.coming = { from: light.root.position.clone(), to: hand, t: 0, done };
    });
  }

  /** a boat is set on the water from the bank at `from` and rides downstream; resolves when it is out of sight */
  launch(from: { x: number; z: number }): Promise<void> {
    this.boat?.done();
    return new Promise((done) => {
      this.boat = { root: this.boatMesh, fromX: from.x, z: from.z, t: 0, done };
      this.boatMesh.visible = true;
      this.boatMesh.scale.setScalar(1);
    });
  }

  update(dt: number, elapsed: number) {
    for (const light of this.lights) {
      const { coming } = light;
      if (!coming) {
        // it hangs in the air and wanders a hand's width, as a firefly does
        light.root.position.set(light.home.x + Math.sin(elapsed * 0.7 + light.phase) * 0.22, light.home.y + Math.sin(elapsed * 1.3 + light.phase * 2) * 0.12, light.home.z + Math.cos(elapsed * 0.55 + light.phase) * 0.22);
        continue;
      }
      coming.t += dt;
      coming.to.getWorldPosition(this.hand);
      const k = Math.min(1, coming.t / COME_SECONDS);
      const eased = k * k * (3 - 2 * k);
      light.root.position.lerpVectors(coming.from, this.hand, eased);
      // an arc, not a line: it lifts a little on the way over
      light.root.position.y += Math.sin(k * Math.PI) * 0.35;
      light.root.scale.setScalar(Math.max(0, 1 - Math.max(0, coming.t - COME_SECONDS) / FADE_SECONDS));
      if (coming.t >= COME_SECONDS + FADE_SECONDS) {
        this.group.remove(light.root);
        coming.done();
      }
    }
    this.lights = this.lights.filter((l) => l.root.parent === this.group);

    const boat = this.boat;
    if (!boat) return;
    boat.t += dt;
    // the creek runs toward the trailhead (+z)
    const z = boat.z + boat.t * BOAT_SPEED;
    const out = Math.min(1, boat.t / BOAT_DRIFT_OUT_SECONDS);
    const middle = creekX(z) + Math.sin(boat.t * 0.6) * 0.3;
    const x = boat.fromX + (middle - boat.fromX) * out * out * (3 - 2 * out);
    boat.root.position.set(x, this.waterAt(z) + 0.02 + Math.sin(boat.t * 2.3) * 0.012, z);
    boat.root.rotation.set(Math.sin(boat.t * 1.9) * 0.06, Math.sin(boat.t * 0.5) * 0.5, Math.sin(boat.t * 2.6) * 0.08);
    boat.root.scale.setScalar(Math.min(1, Math.max(0, (BOAT_SECONDS - boat.t) / BOAT_FADE_SECONDS)));
    if (boat.t >= BOAT_SECONDS) {
      boat.root.visible = false;
      this.boat = null;
      boat.done();
    }
  }
}
