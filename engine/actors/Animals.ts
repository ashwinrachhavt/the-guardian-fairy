/**
 * The four animals of the meadow (PRODUCT_SPEC §5.6), each built from smooth procedural shapes in its own file.
 * Each idles in its own way and has three reactions: `happy` when it gets its voice back, a comic `confused`
 * when offered the wrong one (the deer shakes its head, the frog puffs up, the raven tilts its head, the
 * hummingbird flies backward), and `call` when it voices. They are at home in the meadow, and wander the valley
 * while their voices are lost (`setPlaces`).
 */
import * as THREE from 'three/webgpu';
import { ANIMALS_AT_HOME, type AnimalPlaces, type MEADOW_ANIMALS } from '../world/valley/layout';
import { deer } from './deerRig';
import { frog } from './frogRig';
import { hummingbird } from './hummingbirdRig';
import { raven } from './ravenRig';
import type { Fx, Rig } from './animalRig';

export type AnimalId = keyof typeof MEADOW_ANIMALS;
export type Reaction = 'happy' | 'confused' | 'call';

const REACTION_SECONDS = 1.6;
const BUILD: Record<AnimalId, () => Rig> = { deer, frog, raven, hummingbird };
const IDS = Object.keys(BUILD) as AnimalId[];

export class Animals {
  readonly group = new THREE.Group();
  private readonly rigs = {} as Record<AnimalId, Rig>;
  /** how far above what it stands on each rig rests */
  private readonly lift = {} as Record<AnimalId, number>;
  private readonly reactions = new Map<AnimalId, { kind: Reaction; t: number }>();
  private readonly fx: Fx = { confused: 0, glad: 0, calling: 0, progress: 0 };
  private places: AnimalPlaces = ANIMALS_AT_HOME;
  private time = 0;

  /** `restAt`: the top of whatever is under a spot (the earth, or a rock an animal sits on) */
  constructor(private readonly restAt: (x: number, z: number) => number) {
    this.group.name = 'animals';
    for (const id of IDS) {
      const rig = BUILD[id]();
      this.lift[id] = rig.baseY;
      rig.root.name = id;
      this.rigs[id] = rig;
      this.group.add(rig.root);
    }
    this.setPlaces(ANIMALS_AT_HOME);
  }

  /** where each animal is now */
  get at(): AnimalPlaces {
    return this.places;
  }

  setPlaces(places: AnimalPlaces) {
    this.places = places;
    for (const id of IDS) {
      const spot = places[id];
      const rig = this.rigs[id];
      rig.baseY = this.lift[id] + this.restAt(spot.x, spot.z);
      rig.root.position.set(spot.x, rig.baseY, spot.z);
      rig.root.rotation.y = Math.atan2(spot.toward.x - spot.x, spot.toward.z - spot.z);
    }
  }

  react(id: AnimalId, kind: Reaction) {
    this.reactions.set(id, { kind, t: 0 });
  }

  /** each is drawn only within `metres` of the camera: they are far apart, and the mist has the rest */
  cull(camera: THREE.Vector3, metres: number) {
    for (const id of IDS) {
      const spot = this.places[id];
      this.rigs[id].root.visible = (camera.x - spot.x) ** 2 + (camera.z - spot.z) ** 2 < metres * metres;
    }
  }

  drawn(id: AnimalId): boolean {
    return this.rigs[id].root.visible;
  }

  update(dt: number) {
    this.time += dt;
    const fx = this.fx;
    for (const id of IDS) {
      const rig = this.rigs[id];
      const r = this.reactions.get(id);
      if (r) {
        r.t += dt;
        if (r.t >= REACTION_SECONDS) this.reactions.delete(id);
      }
      const live = r && r.t < REACTION_SECONDS ? r : undefined;
      const progress = live ? live.t / REACTION_SECONDS : 0;
      const k = live ? Math.sin(progress * Math.PI) : 0;
      fx.confused = live?.kind === 'confused' ? k : 0;
      fx.glad = live?.kind === 'happy' ? k : 0;
      fx.calling = live?.kind === 'call' ? k : 0;
      fx.progress = progress;
      const spot = this.places[id];
      rig.root.position.set(spot.x, rig.baseY, spot.z);
      rig.tick(this.time, dt, fx);
    }
  }
}
