/**
 * Shared glow materials for the powers. Magic is only ember-300 and rhodo-400 (DESIGN_SYSTEM §4). Each is additive
 * and unfogged, and takes its brightness per instance from the instance colour, so one draw call carries every copy.
 */
import * as THREE from 'three/webgpu';
import { dot, mix, positionView, pow, normalView, uv, vec3 } from 'three/tsl';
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

/**
 * a strand of light lying along its length (uv.y): soft across, its ends feathered so pieces laid end to end, a little
 * overlapped, read as one unbroken thread
 */
export function glowStrand(color: MoteColor, strength: number) {
  const m = additive();
  const across = uv().x.sub(0.5).abs().mul(2).oneMinus().clamp(0, 1);
  const ends = uv().y.mul(5).clamp(0, 1).mul(uv().y.oneMinus().mul(5).clamp(0, 1));
  m.colorNode = tint(color, strength);
  m.opacityNode = across.mul(across).mul(ends);
  return m;
}

/** a ribbon along +z: one plane flat and one on edge, crossed along their length, so it has body from above and the side */
export function crossedRibbon(width: number, length: number): THREE.BufferGeometry {
  const flat = new THREE.PlaneGeometry(width, length).rotateX(-Math.PI / 2);
  const merged = mergeGeometries([flat, flat.clone().rotateZ(Math.PI / 2)]);
  if (!merged) throw new Error('crossedRibbon: the two planes did not merge');
  return merged;
}

/** two upright planes crossed at right angles, so a wisp has body from every side */
export function crossedPlanes(width: number, height: number): THREE.BufferGeometry {
  const a = new THREE.PlaneGeometry(width, height).translate(0, height / 2, 0);
  const merged = mergeGeometries([a, a.clone().rotateY(Math.PI / 2)]);
  if (!merged) throw new Error('crossedPlanes: the two planes did not merge');
  return merged;
}

/** the warm white at the heart of a staff bolt: ember with the colour burnt out of it, never a cold white */
const WARM_WHITE = new THREE.Color(0xfff1d6);

/** a bolt's core: white-hot along its heart, ember at its rim */
export function glowBolt(strength: number) {
  const m = additive();
  m.side = THREE.FrontSide;
  const facing = dot(normalView, positionView.normalize().negate()).clamp(0, 1);
  m.colorNode = mix(tint('ember', strength), vec3(WARM_WHITE.r, WARM_WHITE.g, WARM_WHITE.b).mul(strength), pow(facing, 2.5));
  m.opacityNode = pow(facing, 1.4);
  return m;
}

/**
 * The streak a bolt leaves, on a `taperedRibbon`: ember where it has just been (uv.y = 1), thinning into
 * rhododendron pink and nothing behind it. Flat and unlit by its angle to the eye, so it still shows from behind her,
 * where the eye looks almost straight down its length.
 */
export function glowTail(strength: number) {
  const m = additive();
  const across = uv().x.sub(0.5).abs().mul(2).oneMinus().clamp(0, 1);
  m.colorNode = mix(tint('rhodo', strength), tint('ember', strength), uv().y);
  m.opacityNode = across.mul(across).mul(pow(uv().y, 1.4));
  return m;
}

/**
 * A ribbon lying back along -z from the origin, one unit long and one wide at its head, drawn in to `tip` of that at
 * its far end: one plane flat and one on edge, crossed along their length. uv.y runs from 1 at the head to 0.
 */
export function taperedRibbon(tip: number, segments = 6): THREE.BufferGeometry {
  const position: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  for (const [ax, ay] of [[1, 0], [0, 1]] as const) {
    const first = position.length / 3;
    for (let i = 0; i <= segments; i++) {
      const back = i / segments;
      const half = (1 + (tip - 1) * back) / 2;
      position.push(-ax * half, -ay * half, -back, ax * half, ay * half, -back);
      uvs.push(0, 1 - back, 1, 1 - back);
    }
    for (let i = 0; i < segments; i++) {
      const a = first + i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

/** a thin round band of light on a flat square: the quick ring where a bolt lands */
export function glowRing(color: MoteColor, strength: number) {
  const m = additive();
  const r = uv().sub(0.5).length().mul(2);
  const band = r.sub(0.8).abs().div(0.18).oneMinus().clamp(0, 1);
  m.colorNode = tint(color, strength);
  m.opacityNode = band.mul(band);
  return m;
}
