/**
 * Third-person camera (DESIGN_SYSTEM §5). Adapted from Island's player/CameraRig.ts (MIT,
 * github.com/starknightt/island): lagging pivot, shoulder offset, ease-behind after idle look, spring-arm pull-in.
 * Modes: follow (play), orbit and pose (harness captures and authored shots).
 */
import * as THREE from 'three/webgpu';
import type { Intent } from '../core/Input';

export type CameraWorld = {
  groundAt(x: number, z: number): number;
  /** distance along a ray to the first obstacle, or Infinity */
  raycast(from: THREE.Vector3, dir: THREE.Vector3, maxDist: number): number;
};

export type CameraMode =
  | { kind: 'follow' }
  | { kind: 'orbit'; center: THREE.Vector3; distance: number; speed: number }
  | { kind: 'pose'; position: THREE.Vector3; target: THREE.Vector3 };

export const CAMERA_TUNING = {
  distance: 3.2,
  minDistance: 1.6,
  maxDistance: 6,
  pivotHeight: 1.45,
  shoulder: 0.38,
  fov: 55,
  minPitch: THREE.MathUtils.degToRad(-10),
  maxPitch: THREE.MathUtils.degToRad(55),
  recenterAfterSeconds: 2,
  recenterMaxAngle: 1.1,
};

const REST_PITCH = 0.18;
/** while she floats the arm lengthens and tips down over her, so the height reads (m, radians) */
const FLOAT_VIEW = { extraDistance: 1, extraPitch: 0.14, inSeconds: 0.7, outSeconds: 1.1 };
const back = new THREE.Vector3();
const right = new THREE.Vector3();
const up = new THREE.Vector3();
const scratch = new THREE.Vector3();
const pivot = new THREE.Vector3();
/** extra collision rays round the camera (right, up; m) so a trunk just beside the line of sight can't fill the frame */
/** the arm is crowded when a wall leaves her less than this (m); the camera then swings to the roomier side */
const CROWDED_ARM = 1.6;
const SWING_RADIANS = 0.9;
const MAX_LIFT = 0.9;
/**
 * A glance: the follow camera turns to something that just happened (an animal's wrong-voice reaction) and back.
 * Share of its length spent turning toward it and back; the extra turn past it (rad) so Sage does not stand in front
 * of it; a little more pitch, to see over her.
 */
const GLANCE = { turn: 0.3, past: 0.28, pitch: 0.1 };
const WHISKERS: readonly (readonly [number, number])[] = [[0.3, 0], [-0.3, 0], [0, 0.2], [0, -0.2]];

export class CameraRig {
  mode: CameraMode = { kind: 'follow' };
  yaw = 0;
  pitch = REST_PITCH;
  /** the shortest the spring arm may get (m); small rooms raise it so the camera never sits in her hair */
  minArm = 0.6;
  /** m of height added per metre the arm is shortened, so a crowded camera looks down over her head */
  crowdLift = 0;
  /** highest the camera may rise (world y) */
  ceiling = Infinity;
  /** swing the camera sideways when a wall leaves it no room behind her */
  swingFromWalls = false;
  /** what she is about to act on: while the player is not steering, the camera eases to keep it in frame */
  focus: { x: number; z: number } | null = null;
  private lift = 0;
  /** how much she is floating, 0..1 (set each frame by the game); the camera eases its own share of it */
  floating = 0;
  private floatView = 0;
  distance = CAMERA_TUNING.distance;
  private currentDistance = CAMERA_TUNING.distance;
  private readonly smoothPivot = new THREE.Vector3();
  private snapNext = true;
  private secondsSinceLook = 10;
  private glanceAt: { x: number; z: number; elapsed: number; seconds: number; cut: boolean } | null = null;
  /** how far the glance has the camera turned right now (rad), on top of `yaw` */
  private glanceYaw = 0;
  private glancePitch = 0;

  constructor(
    readonly camera: THREE.PerspectiveCamera,
    private readonly world: CameraWorld,
  ) {
    camera.fov = CAMERA_TUNING.fov;
    camera.updateProjectionMatrix();
  }

  /** place the follow camera behind a heading with no smoothing on the next frame */
  snapBehind(yaw: number) {
    this.yaw = yaw;
    this.pitch = REST_PITCH;
    this.snapNext = true;
  }

  /**
   * Turn the follow camera toward a point for `seconds` and back, eased (or cut, for reduced motion). Any look input
   * from the player ends it where it is.
   */
  glance(at: { x: number; z: number }, seconds: number, cut: boolean) {
    if (this.mode.kind !== 'follow') return;
    this.glanceAt = { x: at.x, z: at.z, elapsed: 0, seconds, cut };
  }

  /** where the follow camera settles behind a standing player: the frame a shot must end on to hand off cleanly */
  restingPose(playerPos: THREE.Vector3, yaw: number): { position: THREE.Vector3; target: THREE.Vector3 } {
    const pitch = REST_PITCH;
    const cp = Math.cos(pitch);
    const b = new THREE.Vector3(-Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp).normalize();
    const r = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw));
    const p = playerPos.clone().setY(playerPos.y + CAMERA_TUNING.pivotHeight).addScaledVector(r, CAMERA_TUNING.shoulder);
    return { position: p.clone().addScaledVector(b, this.distance), target: p.clone().setY(p.y - 0.05) };
  }

  update(dt: number, intent: Intent, playerPos: THREE.Vector3, playerSpeed: number, playerHeading: number) {
    const cam = this.camera;
    const mode = this.mode;
    if (mode.kind === 'pose') {
      cam.position.copy(mode.position);
      cam.lookAt(mode.target);
      return;
    }
    this.yaw += intent.lookX;
    this.pitch = THREE.MathUtils.clamp(this.pitch + intent.lookY, CAMERA_TUNING.minPitch, CAMERA_TUNING.maxPitch);
    this.secondsSinceLook = Math.abs(intent.lookX) + Math.abs(intent.lookY) > 1e-4 ? 0 : this.secondsSinceLook + dt;
    this.updateGlance(dt, playerPos);

    if (mode.kind === 'orbit') {
      this.yaw += mode.speed * dt;
      this.placeAround(mode.center, mode.distance);
      cam.lookAt(mode.center);
      return;
    }

    this.distance = THREE.MathUtils.clamp(this.distance + intent.zoom * 0.4, CAMERA_TUNING.minDistance, CAMERA_TUNING.maxDistance);
    // floating, the camera eases back and over her; settling is slower than lifting, so a landing does not jolt
    const floatK = 1 - Math.exp(-dt / (this.floating > this.floatView ? FLOAT_VIEW.inSeconds : FLOAT_VIEW.outSeconds));
    this.floatView += (this.floating - this.floatView) * floatK;
    const wanted = this.distance * (1 + Math.min(playerSpeed, 4) * 0.03) + FLOAT_VIEW.extraDistance * this.floatView;
    const pitch = Math.min(CAMERA_TUNING.maxPitch, this.pitch + FLOAT_VIEW.extraPitch * this.floatView + this.glancePitch);
    const yaw = this.yaw + this.glanceYaw;
    const target = scratch.copy(playerPos).setY(playerPos.y + CAMERA_TUNING.pivotHeight);
    if (this.snapNext) {
      this.smoothPivot.copy(target);
      this.currentDistance = wanted;
      this.snapNext = false;
    }
    // ease round behind the direction of travel once the player stops steering the camera
    if (!this.focus && this.secondsSinceLook > CAMERA_TUNING.recenterAfterSeconds && playerSpeed > 0.5) {
      const d = Math.atan2(Math.sin(playerHeading - this.yaw), Math.cos(playerHeading - this.yaw));
      // only when she walks roughly away from the camera: recentring on a strafe makes her run in circles
      if (Math.abs(d) < CAMERA_TUNING.recenterMaxAngle) this.yaw += d * (1 - Math.exp(-dt * 0.6 * Math.min(playerSpeed, 4)));
    }
    // the pivot lags the player, more horizontally than vertically, so starts and stops read in frame
    const kH = 1 - Math.exp(-dt * 7);
    const kV = 1 - Math.exp(-dt * 5);
    this.smoothPivot.x += (target.x - this.smoothPivot.x) * kH;
    this.smoothPivot.z += (target.z - this.smoothPivot.z) * kH;
    this.smoothPivot.y += (target.y - this.smoothPivot.y) * kV;

    if (this.secondsSinceLook > 0.8) this.steer(dt, playerPos, wanted);

    const cp = Math.cos(pitch);
    back.set(-Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp).normalize();
    right.set(Math.cos(yaw), 0, Math.sin(yaw));
    pivot.copy(this.smoothPivot).addScaledVector(right, CAMERA_TUNING.shoulder);

    let free = this.groundLimitedDistance(wanted);
    free = Math.min(free, Math.max(this.minArm, this.world.raycast(pivot, back, wanted) - 0.3));
    up.crossVectors(right, back).normalize();
    for (const [sx, sy] of WHISKERS) {
      const end = scratch.copy(back).multiplyScalar(wanted).addScaledVector(right, sx).addScaledVector(up, sy);
      const len = end.length();
      const hit = this.world.raycast(pivot, end.normalize(), len);
      if (hit < len) free = Math.min(free, Math.max(this.minArm, (hit / len) * wanted - 0.25));
    }
    // pull in fast, ease back out slowly
    const k = free < this.currentDistance ? 1 - Math.exp(-dt * 25) : 1 - Math.exp(-dt * 3);
    this.currentDistance += (free - this.currentDistance) * k;
    // a short arm lifts the camera over her head instead of into her hair
    const wantLift = Math.min(MAX_LIFT, Math.max(0, wanted - free) * this.crowdLift);
    this.lift += (wantLift - this.lift) * (1 - Math.exp(-dt * 4));
    cam.position.copy(pivot).addScaledVector(back, this.currentDistance);
    cam.position.y = Math.min(cam.position.y + this.lift, this.ceiling);
    cam.position.y = Math.max(cam.position.y, this.world.groundAt(cam.position.x, cam.position.z) + 0.3);
    cam.lookAt(scratch.copy(pivot).setY(pivot.y - 0.05));
  }

  private updateGlance(dt: number, playerPos: THREE.Vector3) {
    const g = this.glanceAt;
    if (!g) return;
    const towardYaw = Math.atan2(g.x - playerPos.x, -(g.z - playerPos.z));
    const diff = Math.atan2(Math.sin(towardYaw - this.yaw), Math.cos(towardYaw - this.yaw));
    const turn = diff + Math.sign(diff || 1) * GLANCE.past;
    // the player takes the camera: the glance stops where it is, with no snap
    if (this.secondsSinceLook === 0) {
      this.yaw += this.glanceYaw;
      this.glanceYaw = 0;
      this.glancePitch = 0;
      this.glanceAt = null;
      return;
    }
    g.elapsed += dt;
    const k = g.elapsed / g.seconds;
    let weight: number;
    if (g.cut) weight = k < 1 ? 1 : 0;
    else {
      const ease = (t: number) => t * t * (3 - 2 * t);
      weight = k < GLANCE.turn ? ease(k / GLANCE.turn) : k > 1 - GLANCE.turn ? ease(Math.max(0, (1 - k) / GLANCE.turn)) : 1;
    }
    this.glanceYaw = turn * weight;
    this.glancePitch = GLANCE.pitch * weight;
    if (k >= 1) {
      this.glanceYaw = 0;
      this.glancePitch = 0;
      this.glanceAt = null;
    }
  }

  /** room behind the pivot along a yaw, in the same terms as the spring arm */
  private armRoom(yaw: number, wanted: number): number {
    const cp = Math.cos(this.pitch);
    const dir = scratch.set(-Math.sin(yaw) * cp, Math.sin(this.pitch), Math.cos(yaw) * cp).normalize();
    const ox = Math.cos(yaw) * CAMERA_TUNING.shoulder;
    const oz = Math.sin(yaw) * CAMERA_TUNING.shoulder;
    pivot.set(this.smoothPivot.x + ox, this.smoothPivot.y, this.smoothPivot.z + oz);
    return Math.min(wanted, this.world.raycast(pivot, dir, wanted) - 0.3);
  }

  /** gentle yaw nudges while the player is not looking around: away from a close wall, toward what she is about to act on */
  private steer(dt: number, playerPos: THREE.Vector3, wanted: number) {
    if (this.swingFromWalls && this.armRoom(this.yaw, wanted) < CROWDED_ARM) {
      const left = this.armRoom(this.yaw + SWING_RADIANS, wanted);
      const rightSide = this.armRoom(this.yaw - SWING_RADIANS, wanted);
      const best = left >= rightSide ? SWING_RADIANS : -SWING_RADIANS;
      if (Math.max(left, rightSide) > CROWDED_ARM) this.yaw += best * (1 - Math.exp(-dt * 1.5));
      return;
    }
    const f = this.focus;
    if (!f) return;
    const dx = f.x - playerPos.x;
    const dz = f.z - playerPos.z;
    if (dx * dx + dz * dz > 36) return;
    let wanting = Math.atan2(dx, -dz);
    // up close she would stand in front of the thing, so view it from a little to one side, whichever side we are already on
    if (dx * dx + dz * dz < 4.84) wanting += (Math.sin(this.yaw - wanting) < 0 ? -1 : 1) * 0.75;
    const diff = Math.atan2(Math.sin(wanting - this.yaw), Math.cos(wanting - this.yaw));
    const off = Math.abs(diff);
    if (off < 0.2) return;
    // do not swing the camera into a wall just to face the target
    if (this.swingFromWalls && this.armRoom(wanting, wanted) < CROWDED_ARM) return;
    const urgency = Math.min(1, (off - 0.2) / 0.3);
    this.yaw += diff * (1 - Math.exp(-dt * 1.6 * urgency));
  }

  private groundLimitedDistance(wanted: number): number {
    const steps = 16;
    for (let i = 1; i <= steps; i++) {
      const d = (wanted * i) / steps;
      const x = pivot.x + back.x * d;
      const y = pivot.y + back.y * d;
      const z = pivot.z + back.z * d;
      if (y < this.world.groundAt(x, z) + 0.35) return Math.max(0.6, d - wanted / steps);
    }
    return wanted;
  }

  private placeAround(center: THREE.Vector3, distance: number) {
    const cp = Math.cos(this.pitch);
    this.camera.position.set(
      center.x - Math.sin(this.yaw) * cp * distance,
      center.y + Math.sin(this.pitch) * distance,
      center.z + Math.cos(this.yaw) * cp * distance,
    );
    const g = this.world.groundAt(this.camera.position.x, this.camera.position.z);
    this.camera.position.y = Math.max(this.camera.position.y, g + 0.4);
  }
}
