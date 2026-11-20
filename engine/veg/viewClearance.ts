/**
 * Foliage gives way to the lens (DESIGN_SYSTEM §5: never clip through trees). Leaves, fronds and thicket branches
 * dissolve in a screen dither where they would fill the picture: within a step of the camera, and along the line
 * from the camera to Sage's head, so a hemlock bough never cuts across her face. The shadow pass sees the sun as its
 * camera, so shadows are untouched except a little dappling cleared off her head.
 */
import * as THREE from 'three/webgpu';
import { cameraPosition, clamp, dot, interleavedGradientNoise, positionWorld, screenCoordinate, smoothstep, step, uniform } from 'three/tsl';
import type { FloatNode } from '../core/tsl';

/** where her head is (world); the game writes it every frame */
export const VIEW_TARGET = uniform(new THREE.Vector3(0, -1000, 0));

/** in play, foliage nearer the lens than `fadeTo` fades, gone entirely inside `goneAt` (m) */
export const LENS_CLEAR_PLAY = { goneAt: 0.7, fadeTo: 1.6 };
/**
 * How far from the lens foliage gives way (m). Authored shots that fly the camera through the canopy widen it for
 * their length, so a bough a few metres off never fills the frame.
 */
export const LENS_CLEAR = { goneAt: uniform(LENS_CLEAR_PLAY.goneAt), fadeTo: uniform(LENS_CLEAR_PLAY.fadeTo) };
/** the clear tube from the lens to her head: fully clear inside `goneAt`, solid again by `fadeTo` (m) */
const TUBE = { goneAt: 0.28, fadeTo: 0.65 };

/** 0..1, how much of this fragment the view may see: 0 where it would sit in the lens or across her */
export function viewVisibility(): FloatNode {
  const p = positionWorld;
  const near = smoothstep(LENS_CLEAR.goneAt, LENS_CLEAR.fadeTo, p.distance(cameraPosition));
  const along = VIEW_TARGET.sub(cameraPosition);
  const k = clamp(dot(p.sub(cameraPosition), along).div(dot(along, along).max(1e-4)), 0, 1);
  const off = p.distance(cameraPosition.add(along.mul(k)));
  const tube = smoothstep(TUBE.goneAt, TUBE.fadeTo, off);
  return near.min(tube) as unknown as FloatNode;
}

/** an opacity with the view's clearance dithered out of it (use with alphaTest 0.5) */
export function clearedForView(opacity: FloatNode): FloatNode {
  const keep = step(interleavedGradientNoise(screenCoordinate.xy), viewVisibility());
  return opacity.mul(keep) as unknown as FloatNode;
}
