/**
 * Node materials for everything that grows: the GLB's textures, plus wind sway, the Hollowing's grey-blue drain,
 * and (in the grove) the turn to glass. One material per source material, cached.
 */
import * as THREE from 'three/webgpu';
import { abs, attribute, cameraPosition, cos, dot, float, max, mix, mx_noise_float, normalView, positionLocal, positionView, positionWorld, pow, saturate, sin, smoothstep, texture, time, vec3 } from 'three/tsl';
import type { WorldState } from '../world/WorldState';
import type { FloatNode, Vec3Node } from '../core/tsl';
import { SUNLIGHT } from '../sky/sunlight';
import { underCanopy } from '../world/valley/groundMap';
import { clearedForView } from './viewClearance';

export type Sway = {
  /** metres of sway at swayHeight */
  amount: number;
  /** local height (m, before instance scale) where sway reaches `amount` */
  height: number;
  /** extra quick flutter for leaves */
  flutter: number;
  /** radians of phase per metre of ground: wind crosses the valley as a wave, so neighbours move nearly together */
  wave: number;
};

export const SWAY = {
  none: { amount: 0, height: 1, flutter: 0, wave: 0 },
  trunk: { amount: 0.25, height: 30, flutter: 0, wave: 0.12 },
  canopy: { amount: 0.4, height: 30, flutter: 0.03, wave: 0.12 },
  bush: { amount: 0.06, height: 3, flutter: 0.015, wave: 0.3 },
  plant: { amount: 0.05, height: 0.6, flutter: 0.01, wave: 0.7 },
} satisfies Record<string, Sway>;

const GLASS = vec3(0.5, 0.62, 0.68);
const GLASS_EDGE = vec3(0.82, 0.92, 0.98);
/** the Hollow is pale silver-grey at mid value, never black: drained colour is lifted as well as cooled */
const HOLLOW_TINT = vec3(1.35, 1.62, 1.95);
/** DESIGN_SYSTEM §2: in the Hollow, petals turn papery white */
const PAPER = vec3(0.84, 0.86, 0.85);

/** a number in 0..1 that stays with a placement, whichever slot InstancedLod draws it from (hash(instanceIndex) does not) */
export const instanceSeed = attribute('instanceData', 'vec2').x as unknown as FloatNode;
/** the height of the instance's foot: what stands there bends from that point up */
export const instanceFoot = attribute('instanceData', 'vec2').y as unknown as FloatNode;

/**
 * 0..1: how much a scanned plant's texel is flower and not leaf. Leaves are greener than they are red; petals (pink,
 * magenta, yellow, cream) and dry stalks are not.
 */
export function petalMask(color: Vec3Node): FloatNode {
  const strongest = max(color.r, max(color.g, color.b));
  return smoothstep(1.0, 1.16, color.r.div(color.g.add(0.02))).mul(smoothstep(0.1, 0.22, strongest)) as unknown as FloatNode;
}

type ColorNode = Vec3Node;

/** the edge of a healing glows: warm light where the living forest meets the Hollow */
const SEAM = vec3(0.95, 0.72, 0.36);

/** a colour with `hollow` (0..1) of the Hollowing's drain on it: paler, colder, most of its colour gone */
export function drainedBy(color: ColorNode, hollow: FloatNode): ColorNode {
  const lum = color.dot(vec3(0.299, 0.587, 0.114));
  return mix(color, vec3(lum).mul(HOLLOW_TINT).add(vec3(0.03, 0.045, 0.07)), hollow.mul(0.62)) as unknown as ColorNode;
}

/**
 * The Hollowing: colour drains toward a cold grey-blue (DESIGN_SYSTEM §2: desaturated ~70%). Where a healing ring
 * ends, a soft ember seam marks how far the forest has remembered. `petal` (0..1) marks what is flower: it loses all
 * its colour and goes papery white, and takes it back as the ring passes.
 */
export function hollowed(color: ColorNode, world: WorldState, petal?: FloatNode): ColorNode {
  const lum = color.dot(vec3(0.299, 0.587, 0.114));
  const healed = world.healAt(positionWorld as unknown as Vec3Node);
  const hollow = world.hollow.mul(healed.oneMinus());
  const seam = healed.mul(healed.oneMinus()).mul(4).mul(world.hollow);
  const drained = drainedBy(color, hollow as unknown as FloatNode);
  const dry = petal ? mix(drained, PAPER.mul(lum.mul(0.5).add(0.6)), hollow.mul(petal)) : drained;
  return dry.add(SEAM.mul(seam).mul(lum.add(0.25)).mul(0.9)) as unknown as ColorNode;
}

/** wind: positionLocal already holds each instance's place in the valley, so the phase is read from the ground it
 *  stands on and anything at the same spot (a bush and its blooms) moves as one */
export function swayed(sway: Sway) {
  if (sway.amount === 0) return positionLocal;
  const phase = positionLocal.x.mul(sway.wave).add(positionLocal.z.mul(sway.wave * 0.77));
  const reach = positionLocal.y.sub(instanceFoot).div(sway.height).clamp(0, 1.5);
  const bend = reach.mul(reach).mul(sway.amount);
  const t = time;
  const gust = sin(t.mul(0.35).add(phase.mul(0.3))).mul(0.5).add(0.6);
  const flutter = sin(t.mul(7).add(positionLocal.y.mul(3)).add(phase)).mul(sway.flutter).mul(reach);
  return positionLocal.add(vec3(sin(t.mul(1.3).add(phase)).mul(bend).mul(gust).add(flutter), 0, cos(t.mul(1.1).add(phase.mul(1.3))).mul(bend).mul(gust).mul(0.6)));
}

/** leaves and blades let light through: a little everywhere, several times more when she looks through them at the sun */
export function glowThrough(color: ColorNode): ColorNode {
  const towardSun = saturate(dot(positionWorld.sub(cameraPosition).normalize(), SUNLIGHT.direction));
  return color.mul(vec3(1.12, 1.05, 0.62)).mul(SUNLIGHT.leafGlow).mul(towardSun.mul(towardSun).mul(2.6).add(1)) as unknown as ColorNode;
}

const cache = new Map<string, THREE.Material>();

/** floor: a plant or stone on the forest floor (it takes the canopy's shade); petals: its flowers go papery in the Hollow */
export type VegetationLook = { floor?: boolean; petals?: boolean };

export function vegetationMaterial(source: THREE.Material, sway: Sway, world: WorldState, glassable: boolean, look: VegetationLook = {}): THREE.Material {
  const key = `${source.uuid}:${sway.amount}:${sway.height}:${glassable}:${look.floor ?? false}:${look.petals ?? false}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const src = source as THREE.MeshStandardMaterial;
  const m = new THREE.MeshStandardNodeMaterial({
    name: src.name,
    normalMap: src.normalMap,
    alphaTest: src.alphaTest,
    side: src.side,
    transparent: false,
  });
  const base = (src.map ? texture(src.map).rgb.mul(vec3(src.color.r, src.color.g, src.color.b)) : vec3(src.color.r, src.color.g, src.color.b)) as unknown as ColorNode;
  // leaves: the baked tints are dark; lift them and let a little light through (cheap translucency)
  const leafy = src.alphaTest > 0 || /leaves/i.test(src.name);
  // leaves, fronds and thickets give way to the lens; bark stays solid (the spring arm keeps clear of trunks)
  const givesWay = leafy || sway === SWAY.bush || sway === SWAY.plant;
  const alpha = (src.map && src.alphaTest > 0 ? texture(src.map).a : float(1)) as unknown as FloatNode;
  if (givesWay) {
    m.opacityNode = clearedForView(alpha);
    m.alphaTest = src.alphaTest > 0 ? src.alphaTest : 0.5;
  } else if (src.map && src.alphaTest > 0) m.opacityNode = alpha;
  const lit = (leafy ? base.mul(vec3(1.55, 1.7, 1.3)) : base) as unknown as ColorNode;
  const living = hollowed(lit, world, look.petals ? petalMask(base) : undefined);
  if (look.floor) underCanopy(m);
  if (glassable) {
    const g = world.glassAt();
    // glass: dark cool body, bright fresnel edge, faint cracks of light inside
    const facing = saturate(dot(normalView, positionView.normalize().negate()));
    const rim = pow(facing.oneMinus(), 3);
    const crack = smoothstep(0.02, 0, abs(mx_noise_float(positionLocal.mul(3.2)))).mul(0.32);
    m.colorNode = mix(living, GLASS, g);
    m.roughnessNode = mix(float(src.roughness), float(0.05), g);
    m.metalnessNode = mix(float(0), float(0.35), g);
    m.emissiveNode = GLASS_EDGE.mul(rim.mul(0.55).add(crack)).mul(g);
  } else {
    m.colorNode = living;
    m.roughness = src.roughness;
    if (leafy) m.emissiveNode = glowThrough(living);
  }
  m.positionNode = swayed(sway);
  cache.set(key, m);
  return m;
}
