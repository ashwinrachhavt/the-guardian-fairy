/**
 * Floating (levitating or gliding): the clips have no pose for it, so this lays one over them. She hangs upright
 * with her legs together and trailing a little, toes softly pointed, and her arms held a little out from her sides,
 * swaying slowly as if the air were water. Each bone is turned so it points along a direction in her own frame, the
 * same two-bone aiming the carry pose uses, so it sits on top of whatever idle or fall frame is playing.
 */
import * as THREE from 'three/webgpu';
import { findBone } from './appearance';

/**
 * Where each bone points, in her own frame (x: toward her right, y: up, z: ahead), before normalising. `side` flips
 * x for the left limbs, so +x is always outward.
 */
const LEG = {
  /** hip to knee: down, drawn in toward the other leg, and a little behind her */
  thigh: [-0.07, -1, -0.22],
  /** knee to ankle: a soft bend, the shins trailing further back */
  calf: [-0.04, -1, -0.55],
  /** ankle to toe: pointed halfway, not standing on anything */
  foot: [0, -0.85, 0.55],
} as const;
const ARM = {
  /** shoulder to elbow: a little out from her sides, a touch ahead */
  upper: [0.5, -1, 0.06],
  /** elbow to wrist: the forearms lift softly forward and out */
  fore: [0.5, -0.75, 0.38],
} as const;
/** the arms sway out and back on a slow breath (radians of `x` per side, period in seconds) */
const SWAY = { amount: 0.1, seconds: 3.4 };

type Aim = { bone: THREE.Object3D; child: THREE.Object3D; dir: readonly [number, number, number]; side: number; arm: 'left' | 'right' | null };

const from = new THREE.Vector3();
const to = new THREE.Vector3();
const p = new THREE.Vector3();
const c = new THREE.Vector3();
const scale = new THREE.Vector3();
const q = new THREE.Quaternion();
const worldQ = new THREE.Quaternion();
const parentQ = new THREE.Quaternion();
const rootQ = new THREE.Quaternion();

const worldQuaternion = (o: THREE.Object3D, out: THREE.Quaternion) => {
  o.matrixWorld.decompose(p, out, scale);
  return out;
};

export class FloatPose {
  private readonly aims: Aim[] = [];
  /** every bone the pose writes, and what the clips last put there */
  private readonly touched: THREE.Object3D[];
  private readonly animated: THREE.Quaternion[];
  private written = false;
  private clock = 0;

  /** `root` carries her position and heading; `model` must still be in its bind pose */
  constructor(
    private readonly root: THREE.Object3D,
    model: THREE.Object3D,
  ) {
    root.updateMatrixWorld(true);
    // which of the model's x is her right: read off the right shoulder, as the carry pose does
    const rightSign = Math.sign(root.worldToLocal(findBone(model, 'Bip01_R_UpperArm').getWorldPosition(new THREE.Vector3())).x) || -1;
    for (const [s, sign] of [['L', -rightSign], ['R', rightSign]] as const) {
      const bone = (name: string) => findBone(model, `Bip01_${s}_${name}`);
      const arm = s === 'L' ? 'left' : 'right';
      this.aims.push(
        { bone: bone('Thigh'), child: bone('Calf'), dir: LEG.thigh, side: sign, arm: null },
        { bone: bone('Calf'), child: bone('Foot'), dir: LEG.calf, side: sign, arm: null },
        { bone: bone('Foot'), child: bone('Toe0'), dir: LEG.foot, side: sign, arm: null },
        { bone: bone('UpperArm'), child: bone('Forearm'), dir: ARM.upper, side: sign, arm },
        { bone: bone('Forearm'), child: bone('Hand'), dir: ARM.fore, side: sign, arm },
      );
    }
    this.touched = this.aims.map((a) => a.bone);
    this.animated = this.touched.map((b) => b.quaternion.clone());
  }

  /** before the mixer runs: give the clips back the bones as they left them */
  release() {
    if (!this.written) return;
    this.touched.forEach((bone, i) => bone.quaternion.copy(this.animated[i]!));
    this.written = false;
  }

  /**
   * After the mixer has run: lay the pose over the clips by `weight` 0..1. `arms` scales each arm alone, so a
   * carried thing keeps its hand and the staff keeps the other.
   */
  apply(dt: number, weight: number, arms: { left: number; right: number }) {
    this.clock += dt;
    if (weight < 1e-3) return;
    this.touched.forEach((bone, i) => this.animated[i]!.copy(bone.quaternion));
    this.written = true;
    this.root.updateMatrixWorld(false);
    worldQuaternion(this.root, rootQ);
    const sway = Math.sin((this.clock / SWAY.seconds) * Math.PI * 2) * SWAY.amount;
    for (const aim of this.aims) {
      const w = weight * (aim.arm ? arms[aim.arm] : 1);
      if (w < 1e-3) continue;
      const { bone, child, dir, side } = aim;
      bone.updateWorldMatrix(true, false);
      child.updateWorldMatrix(false, false);
      from.setFromMatrixPosition(child.matrixWorld).sub(c.setFromMatrixPosition(bone.matrixWorld)).normalize();
      const out = dir[0] + (aim.arm ? sway : 0);
      to.set(out * side, dir[1], dir[2]).normalize().applyQuaternion(rootQ);
      q.setFromUnitVectors(from, to).multiply(worldQuaternion(bone, worldQ));
      if (!bone.parent) continue;
      bone.quaternion.slerp(worldQuaternion(bone.parent, parentQ).invert().multiply(q), w);
    }
  }
}
