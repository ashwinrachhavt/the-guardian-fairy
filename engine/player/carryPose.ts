/**
 * Carrying something: her right forearm raised and the hand cupped in front of her waist, laid over whatever the
 * locomotion clips are doing. The arm is solved each frame (two bones to a point that rides with her body), so the
 * same pose holds standing, walking and running, and the hand stays still enough to carry a bloom in.
 */
import * as THREE from 'three/webgpu';
import { attachToBone, findBone } from './appearance';

/** where the palm is held, in her own frame (metres): toward her right side, above the ground, ahead of her */
const HOLD = { side: 0.27, height: 1.08, ahead: 0.24 };
/** the elbow hangs down, a little out from her ribs and behind the hand */
const ELBOW = { side: 0.45, down: 1, back: 0.5 };
/** how far each finger joint closes (radians, knuckle to tip): an open cup, not a fist */
const CURL = [0.42, 0.6, 0.4] as const;
/** the thumb comes in over the palm's edge */
const THUMB_CURL = [0.1, 0.22, 0.2] as const;
/** the palm faces up, tipped a little toward her body, and the fingers lift a little so nothing rolls off them */
const PALM_TILT = 0.3;
const FINGER_LIFT = 0.1;
/** the anchor floats this far along the fingers and out of the palm (m) */
const ANCHOR = { along: 0.085, out: 0.03 };

type Joint = { bone: THREE.Object3D; curled: THREE.Quaternion };

const s = new THREE.Vector3();
const e = new THREE.Vector3();
const h = new THREE.Vector3();
const target = new THREE.Vector3();
const pole = new THREE.Vector3();
const a = new THREE.Vector3();
const b = new THREE.Vector3();
const c = new THREE.Vector3();
const scale = new THREE.Vector3();
const q = new THREE.Quaternion();
const worldQ = new THREE.Quaternion();
const parentQ = new THREE.Quaternion();
const basis = new THREE.Matrix4();

const worldQuaternion = (o: THREE.Object3D, out: THREE.Quaternion) => {
  o.matrixWorld.decompose(c, out, scale);
  return out;
};

export class CarryPose {
  /** rides in her right palm at unit scale: +Y out of the palm, +Z along the fingers */
  readonly anchor = new THREE.Object3D();
  private readonly root: THREE.Object3D;
  private readonly spine: THREE.Object3D;
  private readonly upper: THREE.Object3D;
  private readonly fore: THREE.Object3D;
  private readonly hand: THREE.Object3D;
  private readonly joints: Joint[] = [];
  /** every bone the pose writes, and what the clips last put there */
  private readonly touched: THREE.Object3D[];
  private readonly animated: THREE.Quaternion[];
  private readonly upperLength: number;
  private readonly foreLength: number;
  /** +1 if her right is the model's +X, −1 if it is −X */
  private readonly rightSign: number;
  private readonly heightAboveSpine: number;
  /** turns "fingers along X, palm along Y" into the hand bone's own axes */
  private readonly handFromBasis = new THREE.Quaternion();
  private written = false;

  /** `root` is the object that carries her position and heading; `model` must still be in its bind pose */
  constructor(root: THREE.Object3D, model: THREE.Object3D) {
    this.root = root;
    root.updateMatrixWorld(true);
    const at = (name: string) => findBone(model, name).getWorldPosition(new THREE.Vector3());
    this.spine = findBone(model, 'Bip01_Spine1');
    this.upper = findBone(model, 'Bip01_R_UpperArm');
    this.fore = findBone(model, 'Bip01_R_Forearm');
    this.hand = findBone(model, 'Bip01_R_Hand');
    const shoulder = at('Bip01_R_UpperArm');
    const elbow = at('Bip01_R_Forearm');
    const wrist = at('Bip01_R_Hand');
    this.upperLength = shoulder.distanceTo(elbow);
    this.foreLength = elbow.distanceTo(wrist);
    const here = root.getWorldPosition(new THREE.Vector3());
    this.rightSign = Math.sign(root.worldToLocal(shoulder.clone()).x) || -1;
    this.heightAboveSpine = HOLD.height - (at('Bip01_Spine1').y - here.y);

    // the hand's own frame, read off the knuckles: along the fingers, across them, and out of the palm
    const along = at('Bip01_R_Finger2').sub(wrist).normalize();
    const across = at('Bip01_R_Finger4').sub(at('Bip01_R_Finger1'));
    across.addScaledVector(along, -across.dot(along)).normalize();
    const palm = new THREE.Vector3().crossVectors(along, across).normalize();
    const bindBasis = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(along, palm, new THREE.Vector3().crossVectors(along, palm)));
    this.handFromBasis.copy(bindBasis).invert().multiply(this.hand.getWorldQuaternion(new THREE.Quaternion()));

    // fingers close toward the palm: a turn about the line across the knuckles, in each joint's own axes
    const curl = (names: readonly string[], angles: readonly number[], axis: THREE.Vector3) => {
      names.forEach((name, i) => {
        const bone = findBone(model, name);
        const local = axis.clone().applyQuaternion(bone.getWorldQuaternion(new THREE.Quaternion()).invert());
        this.joints.push({ bone, curled: bone.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(local, -(angles[i] ?? 0))) });
      });
    };
    for (const finger of [1, 2, 3, 4]) curl([`Bip01_R_Finger${finger}`, `Bip01_R_Finger${finger}1`, `Bip01_R_Finger${finger}2`], CURL, across);
    // the thumb closes about its own length crossed with the palm's normal, toward the fingers
    const thumbAlong = at('Bip01_R_Finger01').sub(at('Bip01_R_Finger0')).normalize();
    curl(['Bip01_R_Finger0', 'Bip01_R_Finger01', 'Bip01_R_Finger02'], THUMB_CURL, new THREE.Vector3().crossVectors(palm, thumbAlong).normalize());

    this.touched = [this.upper, this.fore, this.hand, ...this.joints.map((j) => j.bone)];
    this.animated = this.touched.map((bone) => bone.quaternion.clone());

    this.anchor.name = 'hand-anchor';
    this.anchor.position.copy(wrist).addScaledVector(along, ANCHOR.along).addScaledVector(palm, ANCHOR.out);
    this.anchor.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(palm, along), palm, along));
    attachToBone(this.hand, this.anchor);
  }

  /** before the mixer runs: give the clips back the bones as they left them (the mixer skips values it thinks unchanged) */
  release() {
    if (!this.written) return;
    this.touched.forEach((bone, i) => bone.quaternion.copy(this.animated[i]!));
    this.written = false;
  }

  /** after the mixer has run: lay the pose over the clips, `weight` 0..1 */
  apply(weight: number) {
    if (weight < 1e-3) return;
    this.touched.forEach((bone, i) => this.animated[i]!.copy(bone.quaternion));
    this.written = true;
    const { upper, fore, hand, root } = this;
    upper.updateWorldMatrix(true, false);
    fore.updateWorldMatrix(false, false);
    hand.updateWorldMatrix(false, false);
    s.setFromMatrixPosition(upper.matrixWorld);
    e.setFromMatrixPosition(fore.matrixWorld);
    h.setFromMatrixPosition(hand.matrixWorld);

    // the hand's place rides with her heading and the rise and fall of her spine, not with the swing of her shoulder
    target.set(this.rightSign * HOLD.side, 0, HOLD.ahead).applyMatrix4(root.matrixWorld);
    target.y = c.setFromMatrixPosition(this.spine.matrixWorld).y + this.heightAboveSpine;
    a.subVectors(target, s);
    const reach = THREE.MathUtils.clamp(a.length(), Math.abs(this.upperLength - this.foreLength) + 0.01, (this.upperLength + this.foreLength) * 0.985);
    a.normalize();
    const toElbow = (this.upperLength * this.upperLength - this.foreLength * this.foreLength + reach * reach) / (2 * reach);
    const out = Math.sqrt(Math.max(0, this.upperLength * this.upperLength - toElbow * toElbow));
    pole.set(this.rightSign * ELBOW.side, -ELBOW.down, -ELBOW.back).transformDirection(root.matrixWorld);
    pole.addScaledVector(a, -pole.dot(a)).normalize();
    // b: where the elbow goes
    b.copy(s).addScaledVector(a, toElbow).addScaledVector(pole, out);

    this.aim(upper, a.subVectors(e, s).normalize(), c.subVectors(b, s).normalize(), weight);
    upper.updateWorldMatrix(false, false);
    fore.updateWorldMatrix(false, false);
    hand.updateWorldMatrix(false, false);
    e.setFromMatrixPosition(fore.matrixWorld);
    h.setFromMatrixPosition(hand.matrixWorld);
    this.aim(fore, a.subVectors(h, e).normalize(), c.subVectors(target, e).normalize(), weight);
    fore.updateWorldMatrix(false, false);

    // the hand is level whatever the slope of the forearm, palm up and tipped toward her
    e.setFromMatrixPosition(fore.matrixWorld);
    a.subVectors(target, e).setY(0).normalize().setY(FINGER_LIFT).normalize();
    b.set(-this.rightSign * PALM_TILT, 1, 0).transformDirection(root.matrixWorld);
    b.addScaledVector(a, -b.dot(a)).normalize();
    basis.makeBasis(a, b, c.crossVectors(a, b));
    worldQ.setFromRotationMatrix(basis).multiply(this.handFromBasis);
    hand.quaternion.slerp(worldQuaternion(fore, parentQ).invert().multiply(worldQ), weight);
    for (const joint of this.joints) joint.bone.quaternion.slerp(joint.curled, weight);
  }

  /** turn a bone so the direction it points (`from`, world) becomes `to`, by `weight` */
  private aim(bone: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, weight: number) {
    if (!bone.parent) return;
    q.setFromUnitVectors(from, to).multiply(worldQuaternion(bone, worldQ));
    bone.quaternion.slerp(worldQuaternion(bone.parent, parentQ).invert().multiply(q), weight);
  }
}
