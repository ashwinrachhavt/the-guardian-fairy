/**
 * Carrying something: her right forearm raised and the hand cupped in front of her waist, laid over whatever the
 * locomotion clips are doing. The hand's place rides with her body (armHold.ts solves the arm to it), so the same
 * pose holds standing, walking and running, and the hand stays still enough to carry a bloom in.
 */
import * as THREE from 'three/webgpu';
import { attachToBone } from './appearance';
import { ArmHold } from './armHold';

/** where the palm is held, in her own frame (metres): toward her right side, above the ground, ahead of her */
const HOLD = { side: 0.27, height: 1.08, ahead: 0.24 };
/** the elbow hangs down, a little out from her ribs and behind the hand */
const ELBOW = { side: 0.45, down: 1, back: 0.5 };
/** an open cup, not a fist; the thumb comes in over the palm's edge */
const CUP = { fingers: [0.42, 0.6, 0.4], thumb: [0.1, 0.22, 0.2] } as const;
/** the palm faces up, tipped a little toward her body, and the fingers lift a little so nothing rolls off them */
const PALM_TILT = 0.3;
const FINGER_LIFT = 0.1;
/** the anchor floats this far along the fingers and out of the palm (m) */
const ANCHOR = { along: 0.085, out: 0.03 };

const target = new THREE.Vector3();
const pole = new THREE.Vector3();
const fingers = new THREE.Vector3();
const palm = new THREE.Vector3();

export class CarryPose {
  /** rides in her right palm at unit scale: +Y out of the palm, +Z along the fingers */
  readonly anchor = new THREE.Object3D();
  private readonly arm: ArmHold;
  private readonly heightAboveSpine: number;

  /** `root` is the object that carries her position and heading; `model` must still be in its bind pose */
  constructor(
    private readonly root: THREE.Object3D,
    model: THREE.Object3D,
  ) {
    this.arm = new ArmHold(root, model, 'R', CUP);
    this.heightAboveSpine = HOLD.height - (this.arm.spineHeight - root.getWorldPosition(new THREE.Vector3()).y);
    const { wrist, along, palm: out } = this.arm.bind;
    this.anchor.name = 'hand-anchor';
    this.anchor.position.copy(wrist).addScaledVector(along, ANCHOR.along).addScaledVector(out, ANCHOR.out);
    this.anchor.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(out, along), out, along));
    attachToBone(this.arm.hand, this.anchor);
  }

  /** before the mixer runs: give the clips back the bones as they left them */
  release() {
    this.arm.release();
  }

  /** after the mixer has run: lay the pose over the clips, `weight` 0..1 */
  apply(weight: number) {
    if (weight < 1e-3) return;
    const { arm, root } = this;
    arm.begin();
    // the hand's place rides with her heading and the rise and fall of her spine, not with the swing of her shoulder
    target.set(arm.outward * HOLD.side, 0, HOLD.ahead).applyMatrix4(root.matrixWorld);
    target.y = arm.spineHeight + this.heightAboveSpine;
    pole.set(arm.outward * ELBOW.side, -ELBOW.down, -ELBOW.back).transformDirection(root.matrixWorld);
    const elbow = arm.reach(target, pole, weight);
    // the hand is level whatever the slope of the forearm, palm up and tipped toward her
    fingers.subVectors(target, elbow).setY(0).normalize().setY(FINGER_LIFT).normalize();
    palm.set(-arm.outward * PALM_TILT, 1, 0).transformDirection(root.matrixWorld);
    palm.addScaledVector(fingers, -palm.dot(fingers)).normalize();
    arm.face(fingers, palm, weight);
    arm.close(weight);
  }
}
