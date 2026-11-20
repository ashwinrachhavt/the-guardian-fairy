/**
 * Shared glow materials for the powers. Magic is only ember-300 and rhodo-400 (DESIGN_SYSTEM §4). Each is additive
 * and unfogged, and takes its brightness per instance from the instance colour, so one draw call carries every copy.
 */
import * as THREE from 'three/webgpu';
import { dot, positionView, pow, normalView, uv, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MOTE_COLORS, type MoteColor } from '../fx/Motes';

const additive = () => {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  m.fog = false;
  return m;
};

const tint = (color: MoteColor, strength: number) => {
  const c = new THREE.Color(MOTE_COLORS[color]);
  return vec3(c.r, c.g, c.b).mul(strength);
};

/** a ball of light: bright at its heart, gone at its rim, from any side */
export function glowBall(color: MoteColor, strength: number, falloff = 2.2) {
  const m = additive();
  m.side = THREE.FrontSide;
  const facing = dot(normalView, positionView.normalize().negate()).clamp(0, 1);
  m.colorNode = tint(color, strength);
  m.opacityNode = pow(facing, falloff);
  return m;
}

/** a flat round glow, brightest at the centre (lying on the ground) */
export function glowDisc(color: MoteColor, strength: number, opacity = 1) {
  const m = additive();
  const r = uv().sub(0.5).length().mul(2);
  const soft = r.oneMinus().clamp(0, 1);
  m.colorNode = tint(color, strength);
  m.opacityNode = soft.mul(soft).mul(opacity);
  return m;
}

/** a thin upright flame of light, fading to nothing at its sides and its top */
export function glowWisp(color: MoteColor, strength: number) {
  const m = additive();
  const across = uv().x.sub(0.5).abs().mul(2).oneMinus().clamp(0, 1);
  const up = uv().y;
  const body = up.mul(5).clamp(0, 1).mul(up.oneMinus().pow(1.6));
  m.colorNode = tint(color, strength);
  m.opacityNode = across.mul(across).mul(body);
  return m;
}

/** two upright planes crossed at right angles, so a wisp has body from every side */
export function crossedPlanes(width: number, height: number): THREE.BufferGeometry {
  const a = new THREE.PlaneGeometry(width, height).translate(0, height / 2, 0);
  const merged = mergeGeometries([a, a.clone().rotateY(Math.PI / 2)]);
  if (!merged) throw new Error('crossedPlanes: the two planes did not merge');
  return merged;
}
