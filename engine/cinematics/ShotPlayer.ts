/**
 * Plays one authored shot (SHOT_BIBLE): stages the actor, walks her along a line, and moves the camera between two
 * keys. A key of 'gameplay' is the follow camera's resting pose behind her final position, so a shot that ends
 * there hands control to the player on a matching frame.
 */
import * as THREE from 'three/webgpu';
import type { Intent } from '../core/Input';
import type { TimeOfDay } from '../core/params';
import type { Outfit } from '../player/appearance';
import type { CameraRig } from '../player/CameraRig';
import type { WorldLook } from '../world/WorldState';

type Vec3 = [number, number, number];
/** y values are metres above the ground under the point */
export type CameraKey = { position: Vec3; target: Vec3 } | 'gameplay';

export type CinematicShot = {
  id: string;
  durationSeconds: number;
  tod: TimeOfDay;
  look: WorldLook;
  outfit: Outfit;
  actor: { from: { x: number; z: number }; walkTo?: { x: number; z: number }; run?: boolean; startDelaySeconds?: number };
  camera: { from: CameraKey; to: CameraKey };
  handoff: 'gameplay' | 'hold';
};

export type ShotStage = {
  rig: CameraRig;
  groundAt(x: number, z: number): number;
  placeActor(x: number, z: number, yaw: number): void;
  actorPosition(): THREE.Vector3;
  apply(shot: Pick<CinematicShot, 'tod' | 'look' | 'outfit'>): void;
};

const ARRIVE_METRES = 0.25;
const easeInOut = (t: number) => t * t * (3 - 2 * t);

export class ShotPlayer {
  private shot: CinematicShot | null = null;
  private elapsed = 0;
  private yaw = 0;
  /** 0..1: how far the 'gameplay' end key has moved from her planned stop onto where she really stopped */
  private settle = 0;
  private readonly planned = { position: new THREE.Vector3(), target: new THREE.Vector3() };
  private readonly from = { position: new THREE.Vector3(), target: new THREE.Vector3() };
  private readonly to = { position: new THREE.Vector3(), target: new THREE.Vector3() };
  private readonly pose = { kind: 'pose' as const, position: new THREE.Vector3(), target: new THREE.Vector3() };
  onEnd: ((shot: CinematicShot) => void) | null = null;

  constructor(private readonly stage: ShotStage) {}

  get active(): boolean {
    return this.shot !== null;
  }

  play(shot: CinematicShot) {
    const { from, walkTo } = shot.actor;
    const end = walkTo ?? from;
    // camera yaw convention: forward = (sin yaw, 0, -cos yaw)
    this.yaw = walkTo ? Math.atan2(walkTo.x - from.x, -(walkTo.z - from.z)) : 0;
    this.stage.apply(shot);
    this.stage.placeActor(from.x, from.z, this.yaw);
    this.resolve(shot.camera.from, from, this.from);
    this.resolve(shot.camera.to, end, this.to);
    this.planned.position.copy(this.to.position);
    this.planned.target.copy(this.to.target);
    this.settle = 0;
    this.elapsed = 0;
    this.shot = shot;
    this.stage.rig.mode = this.pose;
    this.frame(0);
  }

  private resolve(key: CameraKey, actor: { x: number; z: number }, out: { position: THREE.Vector3; target: THREE.Vector3 }) {
    if (key === 'gameplay') {
      const feet = new THREE.Vector3(actor.x, this.stage.groundAt(actor.x, actor.z), actor.z);
      const rest = this.stage.rig.restingPose(feet, this.yaw);
      out.position.copy(rest.position);
      out.target.copy(rest.target);
      return;
    }
    const at = (v: Vec3) => new THREE.Vector3(v[0], this.stage.groundAt(v[0], v[2]) + v[1], v[2]);
    out.position.copy(at(key.position));
    out.target.copy(at(key.target));
  }

  /** the actor's input for this frame, and the heading she walks along */
  update(dt: number): { intent: Intent; yaw: number } {
    const shot = this.shot;
    const idle: Intent = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, run: false, jump: false, jumpHeld: false, zoom: 0 };
    if (!shot) return { intent: idle, yaw: this.yaw };
    this.elapsed += dt;
    const goal = shot.actor.walkTo;
    const p = this.stage.actorPosition();
    const walking = goal && this.elapsed >= (shot.actor.startDelaySeconds ?? 0) && Math.hypot(goal.x - p.x, goal.z - p.z) > ARRIVE_METRES;
    if (shot.camera.to === 'gameplay' && !walking && this.elapsed > (shot.actor.startDelaySeconds ?? 0)) {
      // she can stop a few centimetres off the mark; the live camera will sit behind where she really is
      this.settle = Math.min(1, this.settle + dt / 0.5);
      const rest = this.stage.rig.restingPose(p, this.yaw);
      const k = easeInOut(this.settle);
      this.to.position.lerpVectors(this.planned.position, rest.position, k);
      this.to.target.lerpVectors(this.planned.target, rest.target, k);
    }
    this.frame(Math.min(1, this.elapsed / shot.durationSeconds));
    if (this.elapsed >= shot.durationSeconds) this.finish(shot);
    return { intent: walking ? { ...idle, moveY: 1, run: shot.actor.run ?? false } : idle, yaw: this.yaw };
  }

  private frame(t: number) {
    const k = easeInOut(t);
    this.pose.position.lerpVectors(this.from.position, this.to.position, k);
    this.pose.target.lerpVectors(this.from.target, this.to.target, k);
  }

  private finish(shot: CinematicShot) {
    this.shot = null;
    if (shot.handoff === 'gameplay') {
      this.stage.rig.mode = { kind: 'follow' };
      this.stage.rig.snapBehind(this.yaw);
    }
    this.onEnd?.(shot);
  }
}
