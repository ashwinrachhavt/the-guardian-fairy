/**
 * Foliage gives way to the lens (DESIGN_SYSTEM §5: never clip through trees). Leaves, fronds and thicket branches
 * dissolve in a screen dither where they would fill the picture: within a step of the camera, and along the line
 * from the camera to Sage's head, so a hemlock bough never cuts across her face. The shadow pass sees the sun as its
 * camera, so shadows are untouched except a little dappling cleared off her head.
 */
import * as THREE from 'three/webgpu';
import { cameraPosition, clamp, dot, interleavedGradientNoise, positionWorld, screenCoordinate, smoothstep, step, uniform, vec2 } from 'three/tsl';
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
/**
 * A clear corridor for an authored shot of something far off and tall (Granny at dawn): above the lens, foliage on the
 * ground-plane line from the lens to `at` dissolves, widening to `radius` (m) by halfway, so a bough between them never
 * cuts across her. `radius` 0 turns it off. Ferns and grass near the ground stay, for the foreground layer.
 */
export const SHOT_CLEAR = { at: uniform(new THREE.Vector3()), radius: uniform(0) };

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
  const flat = vec2(p.x, p.z).sub(cameraPosition.xz);
  const toward = vec2(SHOT_CLEAR.at.x, SHOT_CLEAR.at.z).sub(cameraPosition.xz);
  const s = clamp(dot(flat, toward).div(dot(toward, toward).max(1e-4)), 0, 0.92);
  const width = SHOT_CLEAR.radius.mul(smoothstep(0.05, 0.5, s));
  const aside = flat.distance(toward.mul(s));
  const high = smoothstep(cameraPosition.y.add(1.2), cameraPosition.y.add(2.6), p.y);
  const corridor = smoothstep(width.mul(0.7), width.add(0.01), aside).oneMinus().mul(high).mul(SHOT_CLEAR.radius.min(1));
  return near.min(tube).min(corridor.oneMinus()) as unknown as FloatNode;
}

/** an opacity with the view's clearance dithered out of it (use with alphaTest 0.5) */
export function clearedForView(opacity: FloatNode): FloatNode {
  const keep = step(interleavedGradientNoise(screenCoordinate.xy), viewVisibility());
  return opacity.mul(keep) as unknown as FloatNode;
}
