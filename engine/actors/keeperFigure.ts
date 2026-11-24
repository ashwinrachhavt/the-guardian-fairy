/**
 * The keeper as a living figure (author, 2026-11-23: "remove the current one and build a live real one"): a rigged
 * model made from his portrait (Meshy image-to-3D on Higgsfield, see CREDITS.md), seated, playing one long sitting
 * clip slowly so he breathes and shifts his weight. His three story poses are small turns of his spine, neck and arms
 * laid over that clip, so he moves between them without a cut and never stops being alive.
 */
import * as THREE from 'three/webgpu';

export type KeeperPose = 'hunched' | 'turned' | 'open';

const BONES = ['Spine02', 'Spine01', 'Spine', 'neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'] as const;
type BoneName = (typeof BONES)[number];
/** a turn of each named bone about its own axes, in radians, added to what the clip gives it */
export type BoneTurns = Partial<Record<BoneName, readonly [x: number, y: number, z: number]>>;

/** hunched: folded over his knees, head down. turned: he has lifted his head to look. open: his hands held out, palms up */
const POSES: Record<KeeperPose, BoneTurns> = {
  hunched: { Spine02: [0.12, 0, 0], Spine01: [0.08, 0, 0], neck: [0.1, 0, 0], Head: [0.1, 0, 0] },
  turned: { Spine02: [-0.13, 0, 0], Spine01: [-0.07, 0, 0], neck: [-0.28, 0, 0], Head: [-0.46, 0, 0] },
  open: { Spine02: [-0.13, 0, 0], Spine01: [-0.07, 0, 0], neck: [-0.28, 0, 0], Head: [-0.42, 0, 0], LeftArm: [-0.6, 0, 0], RightArm: [-0.6, 0, 0], LeftForeArm: [0, 0, 0.8], RightForeArm: [0, 0, -0.8] },
};
/** he is old and heavy: the clip runs at this fraction of its speed */
const CLIP_SPEED = 0.55;
/** how far his head follows her either way once he has noticed her (radians, about 40°) */
const LOOK_LIMIT = 0.7;

const turn = new THREE.Euler();
const turned = new THREE.Quaternion();

export class KeeperFigure {
  readonly root = new THREE.Group();
  private readonly mixer: THREE.AnimationMixer;
  private readonly bones = new Map<BoneName, THREE.Object3D>();
  private readonly amount = { turned: 0, open: 0 };
  private look = 0;
  private tuned: BoneTurns = {};

  constructor(model: THREE.Object3D, clips: readonly THREE.AnimationClip[], fine: boolean) {
    this.root.name = 'keeper';
    this.root.add(model);
    // the clip sits him off to one side of where it starts: bring his hips back over the middle of his seat
    model.position.set(-CLIP_HIPS.x, 0, -CLIP_HIPS.z);
    model.traverse((part) => {
      const mesh = part as THREE.SkinnedMesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = fine;
      mesh.receiveShadow = true;
      // a skinned figure's bounds are those of its rest pose, standing: seated he would be culled at the frame's edge
      mesh.frustumCulled = false;
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        const standard = material as THREE.MeshStandardMaterial;
        // fur: no sheen at all, and a little darker than the studio-lit picture it was made from
        standard.roughness = 1;
        standard.metalness = 0;
        standard.color.setScalar(FUR_SHADE);
      }
    });
    for (const name of BONES) {
      const bone = model.getObjectByName(name);
      if (bone) this.bones.set(name, bone);
    }
    this.mixer = new THREE.AnimationMixer(model);
    const clip = clips[0];
    if (clip) {
      const action = this.mixer.clipAction(clip);
      action.timeScale = CLIP_SPEED;
      action.play();
    }
  }

  tune(turns: BoneTurns) {
    this.tuned = turns;
  }

  /** `viewer`: where she is, in the space of his seat (he faces +Z), or null when no one is there to look at */
  update(dt: number, pose: KeeperPose, viewer: THREE.Vector3 | null) {
    const ease = (current: number, target: number, rate: number) => current + (target - current) * (1 - Math.exp(-dt * rate));
    this.amount.turned = ease(this.amount.turned, pose === 'hunched' ? 0 : 1, 1.6);
    this.amount.open = ease(this.amount.open, pose === 'open' ? 1 : 0, 1.6);
    // from behind there is no one to turn to: his head settles back
    const toward = viewer && viewer.z > 0 ? THREE.MathUtils.clamp(Math.atan2(viewer.x, viewer.z), -LOOK_LIMIT, LOOK_LIMIT) : 0;
    this.look = ease(this.look, toward * this.amount.turned, 2.5);
    this.mixer.update(dt);
    const weight: Record<KeeperPose, number> = { hunched: 1 - this.amount.turned, turned: this.amount.turned * (1 - this.amount.open), open: this.amount.open };
    for (const [name, bone] of this.bones) {
      const [hx, hy, hz] = POSES.hunched[name] ?? NO_TURN;
      const [tx, ty, tz] = POSES.turned[name] ?? NO_TURN;
      const [ox, oy, oz] = POSES.open[name] ?? NO_TURN;
      const [mx, my, mz] = this.tuned[name] ?? NO_TURN;
      // his head and neck share the look between them
      const yaw = name === 'Head' || name === 'neck' ? this.look * 0.5 : 0;
      turn.set(
        hx * weight.hunched + tx * weight.turned + ox * weight.open + mx,
        hy * weight.hunched + ty * weight.turned + oy * weight.open + my + yaw,
        hz * weight.hunched + tz * weight.turned + oz * weight.open + mz,
      );
      bone.quaternion.multiply(turned.setFromEuler(turn));
    }
  }
}

const NO_TURN = [0, 0, 0] as const;
/** where the sitting clip holds his hips, from the model's origin (m) */
const CLIP_HIPS = { x: 0.32, z: -0.46 };
const FUR_SHADE = 0.62;
