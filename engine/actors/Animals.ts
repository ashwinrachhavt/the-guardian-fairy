/**
 * The four animals of the meadow (PRODUCT_SPEC §5.6), each built from smooth procedural shapes in its own file.
 * Each idles in its own way and has three reactions: `happy` when it gets its voice back, a comic `confused`
 * when offered the wrong one (the deer shakes its head, the frog puffs up, the raven tilts its head, the
 * hummingbird flies backward), and `call` when it voices.
 */
import * as THREE from 'three/webgpu';
import { MEADOW_ANIMALS } from '../world/valley/layout';
import { deer } from './deerRig';
import { frog } from './frogRig';
import { hummingbird } from './hummingbirdRig';
import { raven } from './ravenRig';
import type { Fx, Rig } from './animalRig';

export type AnimalId = keyof typeof MEADOW_ANIMALS;
export type Reaction = 'happy' | 'confused' | 'call';

const REACTION_SECONDS = 1.6;
const BUILD: Record<AnimalId, () => Rig> = { deer, frog, raven, hummingbird };

export class Animals {
  readonly group = new THREE.Group();
  private readonly rigs = {} as Record<AnimalId, Rig>;
  private readonly reactions = new Map<AnimalId, { kind: Reaction; t: number }>();
  private readonly fx: Fx = { confused: 0, glad: 0, calling: 0, progress: 0 };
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
    const fx = this.fx;
    for (const id of Object.keys(this.rigs) as AnimalId[]) {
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
      const spot = MEADOW_ANIMALS[id];
      rig.root.position.set(spot.x, rig.baseY, spot.z);
      rig.tick(this.time, dt, fx);
    }
  }
}
