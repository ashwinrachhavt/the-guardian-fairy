/**
 * The creek and the falls (DESIGN_SYSTEM §2). One flow value per point decides everything: 0 is the Hollowing's
 * still, dark mirror with no ripples; 1 is running water with foam. Flow returns upstream first and travels down the
 * valley as WorldState.flowFront advances toward +z.
 */
import * as THREE from 'three/webgpu';
import { attribute, bumpMap, cameraFar, cameraNear, dot, float, mix, mx_fractal_noise_float, mx_noise_float, normalView, perspectiveDepthToViewZ, positionView, positionWorld, pow, saturate, smoothstep, time, uniform, uv, vec3, viewportDepthTexture, viewportUV } from 'three/tsl';
import type { Heightfield } from '../Heightfield';
import type { WorldState } from '../WorldState';
import { hollowed } from '../../veg/materials';
import type { Vec3Node } from '../../core/tsl';
import { creekX, VALLEY } from './layout';

const HALF_WIDTH = 3.1;
/** the creek's surface sits this far above the terrain along its centreline */
export const WATER_ABOVE_BED = 0.42;
/** the falls: water leaves the upper ledge at the lip and lands in the pool */
export const FALLS_LIP_Z = VALLEY.fallsZ - 7;
export const FALLS_POOL_Z = VALLEY.fallsZ + 1.5;

/** how much of the sky's colour running water gives back as its own light, and how bright a glint is against it */
const SKY_IN_WATER = 0.3;
const GLINT = 0.7;

export type Creek = { group: THREE.Group; skyTint: THREE.UniformNode<'color', THREE.Color> };

/** 0..1 running water at this world z */
const flowAt = (world: WorldState) => smoothstep(world.flowFront.add(10), world.flowFront.sub(10), positionWorld.z);

function waterMaterial(world: WorldState, skyTint: Creek['skyTint']): THREE.MeshStandardNodeMaterial {
  const along = attribute('along', 'float');
  const across = attribute('across', 'float');
  const flow = flowAt(world);
  const drift = along.sub(time.mul(1.8).mul(flow));
  const ripples = mx_fractal_noise_float(vec3(across.mul(1.3), drift.mul(0.55), time.mul(0.35).mul(flow)), 3, 2, 0.5);
  const edge = across.abs().div(HALF_WIDTH);
  const facing = saturate(dot(normalView, positionView.normalize().negate()));
  const still = flow.oneMinus();
  // still water reflects the sky strongly at grazing angles; running water mostly shows its bed
  const fresnel = pow(facing.oneMinus(), 3).mul(mix(float(0.9), float(0.55), flow)).add(still.mul(0.08)).min(1);
  // a slow, barely moving shimmer: it only breathes the reflection, nothing travels
  const shimmer = mx_fractal_noise_float(vec3(positionWorld.x.mul(0.6), positionWorld.z.mul(0.9), time.mul(0.04)), 3, 2, 0.5);
  // how deep the water is under this pixel, in metres: the thin shallows at the bank and around rocks read as a rim
  const sceneZ = perspectiveDepthToViewZ(viewportDepthTexture(viewportUV).r, cameraNear, cameraFar);
  const depth = positionView.z.sub(sceneZ).max(0);
  const shallow = smoothstep(0.35, 0, depth);
  const meniscus = smoothstep(0.1, 0.02, depth).mul(smoothstep(0, 0.012, depth));
  // riffles: every so often the bed steepens and the water breaks white right across the creek
  const riffle = smoothstep(0.25, 0.6, mx_fractal_noise_float(vec3(along.mul(0.085), 3.7, 0), 2, 2, 0.5));
  // foam is lace, not sheets: fine gaps open in it and travel with the water
  const lace = smoothstep(-0.25, 0.3, mx_noise_float(vec3(across.mul(6.5), drift.mul(2.6), time.mul(0.5))));
  const foam = smoothstep(0.3, 0.55, ripples).mul(lace).mul(flow).mul(smoothstep(0.45, 1, edge).mul(0.7).add(0.18).add(riffle.mul(0.75))).min(1);
  // running: green-brown creek water, darker in the troughs; still: deep, cold and nearly black
  const running = mix(vec3(0.03, 0.06, 0.06), vec3(0.075, 0.135, 0.13), ripples.mul(0.5).add(0.5));
  const deep = mix(vec3(0.008, 0.016, 0.022), vec3(0.03, 0.045, 0.045), shallow);
  const body = mix(deep, running, flow);
  const sky = skyTint.mul(shimmer.mul(0.35).add(0.75));
  // running water's reflection is light of its own (below); only still water wears the sky as its colour
  const surface = mix(mix(body, sky, fresnel.mul(mix(float(1), float(0.35), flow))), vec3(0.85, 0.9, 0.9), foam);
  const lit = mix(surface, skyTint.mul(1.15), meniscus.mul(mix(float(0.55), float(0.3), flow)));
  const m = new THREE.MeshStandardNodeMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false });
  m.colorNode = hollowed(lit as unknown as Vec3Node, world);
  // running water carries the sky: long bands of its reflection lie along the current, with fine glints on them,
  // and both are light of their own, so the creek reads as water under the moon and in morning shade. Still water
  // gets none of it: the Hollow's creek stays a dark mirror.
  const bands = smoothstep(-0.2, 0.5, mx_fractal_noise_float(vec3(across.mul(2.4), drift.mul(0.45), time.mul(0.22)), 2, 2, 0.5));
  const glints = smoothstep(0.42, 0.68, mx_noise_float(vec3(across.mul(12), drift.mul(4.2), time.mul(1.3)))).mul(bands);
  const alive = world.hollowAt().oneMinus();
  m.emissiveNode = skyTint.mul(fresnel.mul(bands).mul(SKY_IN_WATER).add(glints.mul(GLINT))).mul(flow).mul(alive).mul(foam.oneMinus());
  m.normalNode = bumpMap(ripples.mul(flow).add(shimmer.mul(still).mul(0.18)), float(0.9));
  // running water is rough enough that the low sun lays a soft path on it and not one burnt-out disc
  m.roughnessNode = mix(float(0.015), float(0.3), flow);
  m.metalnessNode = float(0.1);
  // still water is a nearly opaque dark mirror; running water shows the bed at its edges
  m.opacityNode = mix(float(0.97), float(0.72), flow).add(foam.mul(0.3)).sub(smoothstep(0.7, 1, edge).mul(0.55)).mul(smoothstep(0, 0.05, depth).mul(0.6).add(0.4)).add(meniscus.mul(0.3)).min(1);
  return m;
}

/** a strip mesh from rows of points; every vertex carries `along` and `across` for the shaders */
function strip(rows: { center: THREE.Vector3; along: number }[], offsets: number[]): THREE.BufferGeometry {
  const positions: number[] = [];
  const along: number[] = [];
  const across: number[] = [];
  const index: number[] = [];
  const n = offsets.length;
  rows.forEach((row, r) => {
    for (const o of offsets) {
      positions.push(row.center.x + o, row.center.y, row.center.z);
      along.push(row.along);
      across.push(o);
    }
    if (r === 0) return;
    for (let c = 0; c < n - 1; c++) {
      const a = (r - 1) * n + c;
      const b = r * n + c;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('along', new THREE.Float32BufferAttribute(along, 1));
  geo.setAttribute('across', new THREE.Float32BufferAttribute(across, 1));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

function ribbon(hf: Heightfield, zFrom: number, zTo: number): THREE.BufferGeometry {
  const rows: { center: THREE.Vector3; along: number }[] = [];
  for (let z = zFrom; z <= zTo; z += 1) {
    const cx = creekX(z);
    rows.push({ center: new THREE.Vector3(cx, hf.heightAt(cx, z) + WATER_ABOVE_BED, z), along: z });
  }
  return strip(rows, [-1, -0.5, 0, 0.5, 1].map((c) => c * HALF_WIDTH));
}

function fallsSheet(hf: Heightfield, world: WorldState): THREE.Mesh {
  const lipX = creekX(FALLS_LIP_Z);
  const poolX = creekX(FALLS_POOL_Z);
  const top = hf.heightAt(lipX, FALLS_LIP_Z) + WATER_ABOVE_BED;
  const bottom = hf.heightAt(poolX, FALLS_POOL_Z) + WATER_ABOVE_BED;
  const arc = new THREE.QuadraticBezierCurve3(new THREE.Vector3(lipX, top, FALLS_LIP_Z), new THREE.Vector3((lipX + poolX) / 2, top + 0.2, FALLS_POOL_Z - 1), new THREE.Vector3(poolX, bottom, FALLS_POOL_Z));
  const steps = 24;
  const rows = Array.from({ length: steps + 1 }, (_, i) => ({ center: arc.getPoint(i / steps), along: i / steps }));
  const x = attribute('across', 'float');
  const flow = flowAt(world);
  const streaks = mx_fractal_noise_float(vec3(x.mul(4), attribute('along', 'float').mul(2.5).sub(time.mul(2.2)), 0), 3, 2, 0.5);
  const m = new THREE.MeshStandardNodeMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 0.3 });
  m.colorNode = hollowed(vec3(0.82, 0.88, 0.9) as unknown as Vec3Node, world);
  m.emissiveNode = vec3(0.1, 0.12, 0.13).mul(flow);
  m.opacityNode = smoothstep(-0.45, 0.25, streaks).mul(0.95).mul(smoothstep(2.4, 1.6, x.abs())).mul(flow);
  const mesh = new THREE.Mesh(strip(rows, [-2.4, -1.2, 0, 1.2, 2.4]), m);
  mesh.name = 'falls';
  return mesh;
}

/** the plunge pool: churned white water under the falls, thinning to rings at its edge */
function plungePool(hf: Heightfield, world: WorldState): THREE.Mesh {
  const cx = creekX(FALLS_POOL_Z);
  const geo = new THREE.CircleGeometry(4.2, 40).rotateX(-Math.PI / 2);
  const m = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, roughness: 0.25 });
  const r = uv().sub(0.5).length().mul(2);
  const churn = mx_fractal_noise_float(vec3(uv().x.mul(9), uv().y.mul(9), time.mul(0.9)), 3, 2, 0.5);
  const rings = smoothstep(0.55, 1, mx_fractal_noise_float(vec3(r.mul(7).sub(time.mul(1.1)), 0, 0), 1, 2, 0.5).abs().oneMinus());
  m.colorNode = hollowed(vec3(0.88, 0.93, 0.93) as unknown as Vec3Node, world);
  m.opacityNode = smoothstep(1, 0.25, r).mul(churn.mul(0.5).add(0.55)).add(rings.mul(smoothstep(1, 0.6, r)).mul(0.25)).mul(flowAt(world)).mul(0.85);
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(cx, hf.heightAt(cx, FALLS_POOL_Z) + WATER_ABOVE_BED + 0.03, FALLS_POOL_Z + 1.2);
  mesh.name = 'plunge-pool';
  return mesh;
}

function mist(hf: Heightfield, world: WorldState): THREE.Group {
  const group = new THREE.Group();
  group.name = 'falls-mist';
  const cx = creekX(FALLS_POOL_Z);
  const y = hf.heightAt(cx, FALLS_POOL_Z) + 0.8;
  const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false });
  const soft = uv().sub(0.5).length().mul(2).oneMinus().clamp(0, 1);
  m.colorNode = vec3(0.92, 0.94, 0.95);
  m.opacityNode = soft.mul(soft).mul(0.2).mul(flowAt(world));
  for (let i = 0; i < 7; i++) {
    const s = new THREE.Sprite(m);
    s.position.set(cx + (i - 3) * 0.9, y + (i % 3) * 0.6, FALLS_POOL_Z + (i % 2) * 1.4);
    s.scale.setScalar(3.5 + (i % 3));
    group.add(s);
  }
  return group;
}

export function buildCreek(hf: Heightfield, world: WorldState): Creek {
  const skyTint = uniform(new THREE.Color(0xc9cdbf));
  const material = waterMaterial(world, skyTint);
  const lower = new THREE.Mesh(ribbon(hf, FALLS_POOL_Z - 1, VALLEY.zMax + 14), material);
  const upper = new THREE.Mesh(ribbon(hf, VALLEY.zMin - 40, FALLS_LIP_Z + 0.5), material);
  lower.receiveShadow = upper.receiveShadow = true;
  lower.name = 'creek';
  upper.name = 'creek-upper';
  const group = new THREE.Group();
  group.add(lower, upper, fallsSheet(hf, world), plungePool(hf, world), mist(hf, world));
  return { group, skyTint };
}
