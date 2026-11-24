/**
 * One of her arms taken from the clips and put where a pose wants it: the arm is solved each frame (two bones to a
 * point), the hand turned to face a given way, and the fingers closed. The carry pose (right arm) and the staff pose
 * (left arm) are both made of this, so each holds the same standing, walking, running and in the air.
 */
import * as THREE from 'three/webgpu';
import { findBone } from './appearance';

export type Side = 'L' | 'R';
/** how far each joint closes (radians, knuckle to tip) for the four fingers and for the thumb */
export type Grip = { fingers: readonly [number, number, number]; thumb: readonly [number, number, number] };

type Joint = { bone: THREE.Object3D; curled: THREE.Quaternion };

const s = new THREE.Vector3();
const e = new THREE.Vector3();
const h = new THREE.Vector3();
const a = new THREE.Vector3();
const b = new THREE.Vector3();
const c = new THREE.Vector3();
const lean = new THREE.Vector3();
const scale = new THREE.Vector3();
const q = new THREE.Quaternion();
const worldQ = new THREE.Quaternion();
const parentQ = new THREE.Quaternion();
const basis = new THREE.Matrix4();

const worldQuaternion = (o: THREE.Object3D, out: THREE.Quaternion) => {
  o.matrixWorld.decompose(c, out, scale);
  return out;
};

export class ArmHold {
  /** the hand bone: parent to it what she holds */
  readonly hand: THREE.Object3D;
  /**
   * The hand as it lies in the bind pose (world): the wrist, the way the fingers run, the line across the knuckles
   * from the first finger to the little one, and the way the palm faces.
   */
  readonly bind: { wrist: THREE.Vector3; along: THREE.Vector3; across: THREE.Vector3; palm: THREE.Vector3 };
  /** +1 if this arm's side of her is the model's +X, -1 if it is -X */
  readonly outward: number;
  private readonly spine: THREE.Object3D;
  private readonly upper: THREE.Object3D;
  private readonly fore: THREE.Object3D;
  private readonly joints: Joint[] = [];
  /** every bone the pose writes, and what the clips last put there */
  private readonly touched: THREE.Object3D[];
  private readonly animated: THREE.Quaternion[];
  private readonly upperLength: number;
  private readonly foreLength: number;
  /** turns "fingers along X, palm along Y" into the hand bone's own axes */
  private readonly handFromBasis = new THREE.Quaternion();
  private written = false;

  /** `root` is the object that carries her position and heading; `model` must still be in its bind pose */
  constructor(
    private readonly root: THREE.Object3D,
    model: THREE.Object3D,
    side: Side,
    grip: Grip,
  ) {
    root.updateMatrixWorld(true);
    const bone = (name: string) => findBone(model, `Bip01_${side}_${name}`);
    const at = (name: string) => bone(name).getWorldPosition(new THREE.Vector3());
    this.spine = findBone(model, 'Bip01_Spine1');
    this.upper = bone('UpperArm');
    this.fore = bone('Forearm');
    this.hand = bone('Hand');
    const shoulder = at('UpperArm');
    const elbow = at('Forearm');
    const wrist = at('Hand');
    this.upperLength = shoulder.distanceTo(elbow);
    this.foreLength = elbow.distanceTo(wrist);
    this.outward = Math.sign(root.worldToLocal(shoulder.clone()).x) || (side === 'R' ? -1 : 1);

    // the hand's own frame, read off the knuckles; the left hand is the right one mirrored, which turns the cross product over
    const along = at('Finger2').sub(wrist).normalize();
    const across = at('Finger4').sub(at('Finger1'));
    across.addScaledVector(along, -across.dot(along)).normalize();
    const mirror = side === 'R' ? 1 : -1;
    const palm = new THREE.Vector3().crossVectors(along, across).normalize().multiplyScalar(mirror);
    this.bind = { wrist, along, across, palm };
    const bindBasis = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(along, palm, new THREE.Vector3().crossVectors(along, palm)));
    this.handFromBasis.copy(bindBasis).invert().multiply(this.hand.getWorldQuaternion(new THREE.Quaternion()));

    // fingers close toward the palm: a turn about the line across the knuckles, in each joint's own axes
    const curl = (names: readonly string[], angles: readonly number[], axis: THREE.Vector3, sense: number) => {
      names.forEach((name, i) => {
        const joint = bone(name);
        const local = axis.clone().applyQuaternion(joint.getWorldQuaternion(new THREE.Quaternion()).invert());
        this.joints.push({ bone: joint, curled: joint.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(local, sense * (angles[i] ?? 0))) });
      });
    };
    for (const finger of [1, 2, 3, 4]) curl([`Finger${finger}`, `Finger${finger}1`, `Finger${finger}2`], grip.fingers, across, -mirror);
    // the thumb closes about its own length crossed with the palm's normal, toward the fingers
    const thumbAlong = at('Finger01').sub(at('Finger0')).normalize();
    curl(['Finger0', 'Finger01', 'Finger02'], grip.thumb, new THREE.Vector3().crossVectors(palm, thumbAlong).normalize(), -1);

    this.touched = [this.upper, this.fore, this.hand, ...this.joints.map((j) => j.bone)];
    this.animated = this.touched.map((t) => t.quaternion.clone());
  }

  /** how high her spine rides now (world y): a hold that follows it rises and falls with her stride */
  get spineHeight(): number {
    return c.setFromMatrixPosition(this.spine.matrixWorld).y;
  }

  /** before the mixer runs: give the clips back the bones as they left them (the mixer skips values it thinks unchanged) */
  release() {
    if (!this.written) return;
    this.touched.forEach((bone, i) => bone.quaternion.copy(this.animated[i]!));
    this.written = false;
  }

  /** after the mixer has run and before anything below: remember what the clips put there, and where they put her */
  begin() {
    this.upper.updateWorldMatrix(true, false);
    this.touched.forEach((bone, i) => this.animated[i]!.copy(bone.quaternion));
    this.written = true;
  }

  /**
   * Bend the arm so the wrist comes to `target` (world), the elbow leaning the way `pole` points (world), by `weight`.
   * Returns where the elbow came to rest (world; a shared vector, read it before the next call).
   */
  reach(target: THREE.Vector3, pole: THREE.Vector3, weight: number): THREE.Vector3 {
    const { upper, fore, hand } = this;
    upper.updateWorldMatrix(true, false);
    fore.updateWorldMatrix(false, false);
    hand.updateWorldMatrix(false, false);
    s.setFromMatrixPosition(upper.matrixWorld);
    e.setFromMatrixPosition(fore.matrixWorld);
    h.setFromMatrixPosition(hand.matrixWorld);
    a.subVectors(target, s);
    const reach = THREE.MathUtils.clamp(a.length(), Math.abs(this.upperLength - this.foreLength) + 0.01, (this.upperLength + this.foreLength) * 0.985);
    a.normalize();
    const toElbow = (this.upperLength * this.upperLength - this.foreLength * this.foreLength + reach * reach) / (2 * reach);
    const out = Math.sqrt(Math.max(0, this.upperLength * this.upperLength - toElbow * toElbow));
    lean.copy(pole).addScaledVector(a, -pole.dot(a)).normalize();
    // b: where the elbow goes
    b.copy(s).addScaledVector(a, toElbow).addScaledVector(lean, out);

    this.aim(upper, a.subVectors(e, s).normalize(), c.subVectors(b, s).normalize(), weight);
    upper.updateWorldMatrix(false, false);
    fore.updateWorldMatrix(false, false);
    hand.updateWorldMatrix(false, false);
    e.setFromMatrixPosition(fore.matrixWorld);
    h.setFromMatrixPosition(hand.matrixWorld);
    this.aim(fore, a.subVectors(h, e).normalize(), c.subVectors(target, e).normalize(), weight);
    fore.updateWorldMatrix(false, false);
    return e.setFromMatrixPosition(fore.matrixWorld);
  }

  /** turn the hand so its fingers run along `fingers` and its palm faces `palm` (world, unit, at right angles), by `weight`; after `reach` */
  face(fingers: THREE.Vector3, palm: THREE.Vector3, weight: number) {
    basis.makeBasis(fingers, palm, c.crossVectors(fingers, palm));
    worldQ.setFromRotationMatrix(basis).multiply(this.handFromBasis);
    this.hand.quaternion.slerp(worldQuaternion(this.fore, parentQ).invert().multiply(worldQ), weight);
  }

  /** close the fingers as far as the grip says, by `weight` */
  close(weight: number) {
    for (const joint of this.joints) joint.bone.quaternion.slerp(joint.curled, weight);
  }

  /** turn a bone so the direction it points (`from`, world) becomes `to`, by `weight` */
  private aim(bone: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, weight: number) {
    if (!bone.parent) return;
    q.setFromUnitVectors(from, to).multiply(worldQuaternion(bone, worldQ));
    bone.quaternion.slerp(worldQuaternion(bone.parent, parentQ).invert().multiply(q), weight);
  }
}
