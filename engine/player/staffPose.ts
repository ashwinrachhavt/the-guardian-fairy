/**
 * Carrying the guardian's staff: her left fist closed round it at her side, the staff upright and leaning a little,
 * laid over whatever the clips are doing (armHold.ts solves the arm). Its stance shifts as she runs or floats, and
 * her arm goes out with every bolt. The right hand is never touched, so she can still carry.
 */
import * as THREE from 'three/webgpu';
import { attachToBone } from './appearance';
import { ArmHold } from './armHold';

/**
 * Where her fist is and how the staff leans, in her own frame: metres out to her left, above the ground and ahead;
 * then how far its tip leans ahead and outward for each metre it rises. The fist is far enough out that its foot
 * stands clear of her skirts and its bloom clear of her hair.
 */
type Stance = { side: number; height: number; ahead: number; leanAhead: number; leanOut: number };
const REST: Stance = { side: 0.35, height: 1.0, ahead: 0.14, leanAhead: 0.1, leanOut: 0.03 };
/** running, she lifts it and lets the tip go ahead of her */
const RUN: Stance = { side: 0.37, height: 1.07, ahead: 0.12, leanAhead: 0.3, leanOut: 0.02 };
/** floating, it is held out from her like something that floats too */
const FLOAT: Stance = { side: 0.44, height: 1.1, ahead: 0.18, leanAhead: 0.22, leanOut: 0.12 };
/** a bolt leaves: the fist goes out ahead and the tip swings down toward what she aims at */
const THRUST: Stance = { side: 0.38, height: 1.16, ahead: 0.42, leanAhead: 1.0, leanOut: 0 };
/** the arm goes out this fast and comes back this slowly (s) */
const THRUST_SECONDS = { out: 0.06, back: 0.26 };
/** the elbow hangs down, out from her ribs and behind the fist */
const ELBOW = { side: 0.6, down: 1, back: 0.5 };
/** a fist round a shaft a finger thick */
const FIST = { fingers: [1.2, 1.3, 0.85], thumb: [0.45, 0.4, 0.3] } as const;
/** the shaft runs through the fist this far along the fingers from the wrist and out of the palm (m) */
const GRIP = { along: 0.072, out: 0.03 };

const KEYS = ['side', 'height', 'ahead', 'leanAhead', 'leanOut'] as const;
const stance: Stance = { ...REST };
const toward = (to: Stance, k: number) => {
  for (const key of KEYS) stance[key] += (to[key] - stance[key]) * k;
};
const smooth = (k: number) => k * k * (3 - 2 * k);

const target = new THREE.Vector3();
const pole = new THREE.Vector3();
const up = new THREE.Vector3();
const palm = new THREE.Vector3();
const fingers = new THREE.Vector3();

export class StaffPose {
  /** rides in her left fist at unit scale: +Y up the staff, +Z the way her knuckles point (ahead of her, when held) */
  readonly grip = new THREE.Object3D();
  private readonly arm: ArmHold;
  private readonly spineRest: number;
  /** seconds since the last bolt left */
  private sinceThrust = Infinity;

  /** `root` carries her position and heading; `model` must still be in its bind pose */
  constructor(
    private readonly root: THREE.Object3D,
    model: THREE.Object3D,
  ) {
    this.arm = new ArmHold(root, model, 'L', FIST);
    this.spineRest = this.arm.spineHeight - root.getWorldPosition(new THREE.Vector3()).y;
    const { wrist, along, across, palm: out } = this.arm.bind;
    // the shaft lies across the knuckles; the thumb's side of the fist (the first finger's) is up
    const shaft = across.clone().negate();
    this.grip.name = 'staff-grip';
    this.grip.position.copy(wrist).addScaledVector(along, GRIP.along).addScaledVector(out, GRIP.out);
    this.grip.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(shaft, along), shaft, along));
    attachToBone(this.arm.hand, this.grip);
  }

  /** her arm goes out with a bolt */
  thrust() {
    this.sinceThrust = 0;
  }

  /** before the mixer runs: give the clips back the bones as they left them */
  release() {
    this.arm.release();
  }

  /** after the mixer has run: lay the pose over the clips by `weight`; `running` and `floating` (0..1) shift the stance */
  apply(dt: number, weight: number, running: number, floating: number) {
    this.sinceThrust += dt;
    if (weight < 1e-3) return;
    const { arm, root } = this;
    arm.begin();
    Object.assign(stance, REST);
    toward(RUN, running);
    toward(FLOAT, floating);
    const t = this.sinceThrust;
    toward(THRUST, t < THRUST_SECONDS.out ? smooth(t / THRUST_SECONDS.out) : 1 - smooth(Math.min(1, (t - THRUST_SECONDS.out) / THRUST_SECONDS.back)));

    // the way the staff points, and her palm turned in toward her body, square to it
    up.set(arm.outward * stance.leanOut, 1, stance.leanAhead).normalize().transformDirection(root.matrixWorld);
    palm.set(-arm.outward, 0, 0).transformDirection(root.matrixWorld);
    palm.addScaledVector(up, -palm.dot(up)).normalize();
    // a left hand: with the thumb's side up the staff and the palm turned in, the knuckles point this way
    fingers.crossVectors(up, palm);

    // the fist rides with her heading and the rise and fall of her spine, as a carried thing does
    target.set(arm.outward * stance.side, 0, stance.ahead).applyMatrix4(root.matrixWorld);
    target.y = arm.spineHeight + stance.height - this.spineRest;
    target.addScaledVector(fingers, -GRIP.along).addScaledVector(palm, -GRIP.out);
    pole.set(arm.outward * ELBOW.side, -ELBOW.down, -ELBOW.back).transformDirection(root.matrixWorld);
    arm.reach(target, pole, weight);
    arm.face(fingers, palm, weight);
    arm.close(weight);
  }
}
