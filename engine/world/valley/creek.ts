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
import { creekX, DEN_CAVE, PLUNGE_POOL, riffleAt, VALLEY, waterHalfWidth } from './layout';

/** the creek's surface sits this far above the terrain along its centreline */
export const WATER_ABOVE_BED = 0.42;
/** the falls: the creek crosses the roof of the keeper's cave, leaves it at the lip and lands in the pool, a curtain across the cave's mouth */
export const FALLS_LIP_Z = DEN_CAVE.lipZ;
export const FALLS_POOL_Z = DEN_CAVE.lipZ + 1.3;
/** the curtain is wide enough to hide most of the cave's mouth, with a gap at each side to pass by it */
const FALLS_HALF_WIDTH = 3.3;
/** where the creek's own bed ends at the top of the cliff and the cave's roof carries it on */
const CLIFF_TOP_Z = DEN_CAVE.cliffTopZ;

/** how much of the sky's colour running water gives back as its own light, and how bright a glint is against it */
const SKY_IN_WATER = 0.3;
const GLINT = 0.7;

export type Creek = { group: THREE.Group; skyTint: THREE.UniformNode<'color', THREE.Color> };

/** 0..1 running water at this world z */
const flowAt = (world: WorldState) => smoothstep(world.flowFront.add(10), world.flowFront.sub(10), positionWorld.z);

function waterMaterial(world: WorldState, skyTint: Creek['skyTint']): THREE.MeshStandardNodeMaterial {
  const along = attribute('along', 'float');
  const across = attribute('across', 'float');
  // 0 mid-stream, 1 at the waterline; how much of a riffle this stretch is; how wide the creek is here (m)
  const edge = attribute('edge', 'float');
  const riffle = attribute('riffle', 'float');
  const width = attribute('width', 'float');
  const flow = flowAt(world);
  // a pool lies calmer than the run above it
  const calm = smoothstep(2.0, 2.7, width).mul(0.6).oneMinus();
  const drift = along.sub(time.mul(1.8).mul(flow));
  const ripples = mx_fractal_noise_float(vec3(across.mul(1.3), drift.mul(0.55), time.mul(0.35).mul(flow)), 3, 2, 0.5);
  const facing = saturate(dot(normalView, positionView.normalize().negate()));
  const still = flow.oneMinus();
  // still water reflects the sky strongly at grazing angles; running water mostly shows its bed
  const fresnel = pow(facing.oneMinus(), 3).mul(mix(float(0.9), float(0.55), flow)).add(still.mul(0.08)).min(1);
  // a slow, barely moving shimmer: it only breathes the reflection, nothing travels
  const shimmer = mx_fractal_noise_float(vec3(positionWorld.x.mul(0.6), positionWorld.z.mul(0.9), time.mul(0.04)), 3, 2, 0.5);
  // how deep the water is under this pixel, in metres: it thins to nothing at the bank, and breaks around a stone
  const sceneZ = perspectiveDepthToViewZ(viewportDepthTexture(viewportUV).r, cameraNear, cameraFar);
  const depth = positionView.z.sub(sceneZ).max(0);
  const shallow = smoothstep(0.45, 0.04, depth);
  // white water where a stone stands up in the current (not at the bank: the bank's shallows only clear)
  const midstream = smoothstep(0.85, 0.55, edge);
  const lace = smoothstep(-0.25, 0.3, mx_noise_float(vec3(across.mul(6.5), drift.mul(2.6), time.mul(0.5))));
  const atStone = smoothstep(0.2, 0.05, depth).mul(smoothstep(0, 0.015, depth)).mul(midstream);
  const broken = smoothstep(0.3, 0.55, ripples).mul(lace).mul(riffle.mul(0.9).add(0.12).mul(calm)).add(atStone.mul(lace.mul(0.5).add(0.5)));
  const foam = broken.mul(flow).min(1);
  // running: green-brown creek water, darker in the troughs and where it is deep; still: cold and nearly black
  const running = mix(vec3(0.03, 0.06, 0.06), vec3(0.075, 0.135, 0.13), ripples.mul(0.5).add(0.5)).mul(mix(float(0.7), float(1.15), shallow));
  const deep = mix(vec3(0.008, 0.016, 0.022), vec3(0.03, 0.045, 0.045), shallow);
  const body = mix(deep, running, flow);
  const sky = skyTint.mul(shimmer.mul(0.35).add(0.75));
  // running water's reflection is light of its own (below); only still water wears the sky as its colour
  const surface = mix(mix(body, sky, fresnel.mul(mix(float(1), float(0.35), flow))), vec3(0.85, 0.9, 0.9), foam);
  const m = new THREE.MeshStandardNodeMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false });
  m.colorNode = hollowed(surface as unknown as Vec3Node, world);
  // running water carries the sky: long bands of its reflection lie along the current, with fine glints on them,
  // and both are light of their own, so the creek reads as water under the moon and in morning shade. Still water
  // gets none of it: the Hollow's creek stays a dark mirror.
  const bands = smoothstep(-0.2, 0.5, mx_fractal_noise_float(vec3(across.mul(2.4), drift.mul(0.45), time.mul(0.22)), 2, 2, 0.5));
  const glints = smoothstep(0.42, 0.68, mx_noise_float(vec3(across.mul(12), drift.mul(4.2), time.mul(1.3)))).mul(bands);
  const alive = world.hollowAt().oneMinus();
  m.emissiveNode = skyTint.mul(fresnel.mul(bands).mul(SKY_IN_WATER).add(glints.mul(GLINT))).mul(flow).mul(alive).mul(foam.oneMinus());
  m.normalNode = bumpMap(ripples.mul(flow).mul(calm).add(shimmer.mul(still).mul(0.18)), float(0.9));
  // running water is rough enough that the low sun lays a soft path on it and not one burnt-out disc
  m.roughnessNode = mix(float(0.015), float(0.3), flow);
  m.metalnessNode = float(0.1);
  // still water is a nearly opaque dark mirror; running water shows its bed toward the banks. Either way it thins to
  // nothing over its last hand of depth, so the bank's wet stones and mud show through and there is no drawn edge
  const opacity = mix(float(0.97), float(0.72), flow).sub(smoothstep(0.55, 1, edge).mul(mix(float(0.25), float(0.5), flow)));
  m.opacityNode = opacity.add(foam.mul(0.35)).mul(smoothstep(0, 0.2, depth)).min(1);
  return m;
}

type Row = { center: THREE.Vector3; along: number; width?: number; riffle?: number };

/** a strip mesh from rows of points; every vertex carries `along`, `across` (m), `edge` (0 mid-stream, 1 at the
 *  waterline), `riffle` and `width` for the shaders. `offsets` are fractions of each row's reach. */
function strip(rows: Row[], offsets: number[], reach: (row: Row) => number = () => 1): THREE.BufferGeometry {
  const positions: number[] = [];
  const along: number[] = [];
  const across: number[] = [];
  const edge: number[] = [];
  const riffle: number[] = [];
  const width: number[] = [];
  const index: number[] = [];
  const n = offsets.length;
  rows.forEach((row, r) => {
    const out = reach(row);
    for (const f of offsets) {
      const o = f * out;
      positions.push(row.center.x + o, row.center.y, row.center.z);
      along.push(row.along);
      across.push(o);
      edge.push(Math.abs(o) / (row.width ?? out));
      riffle.push(row.riffle ?? 0);
      width.push(row.width ?? out);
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
  for (const [name, values] of [['along', along], ['across', across], ['edge', edge], ['riffle', riffle], ['width', width]] as const) geo.setAttribute(name, new THREE.Float32BufferAttribute(values, 1));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

/** where the plunge pool spills into the creek: the pool's water lies level with the creek here */
const POOL_OUTFLOW_Z = PLUNGE_POOL.z + PLUNGE_POOL.halfLength;
const POOL_HEAD_Z = PLUNGE_POOL.z - PLUNGE_POOL.halfLength - 2;

/** the height of the creek's surface at z: its bed plus WATER_ABOVE_BED, and level across the plunge pool */
export function waterLevelAt(hf: Heightfield, z: number): number {
  const at = z > POOL_HEAD_Z && z < POOL_OUTFLOW_Z ? POOL_OUTFLOW_Z : z;
  return hf.heightAt(creekX(at), at) + WATER_ABOVE_BED;
}

/** the water reaches this far past its waterline, under the bank, so the ground and not the mesh draws its edge */
const UNDER_BANK = 1.4;

/** `level`: the water lies at this height all along, not on the creek's bed (the stretch over the cave's roof) */
function ribbon(hf: Heightfield, zFrom: number, zTo: number, level?: number): THREE.BufferGeometry {
  const rows: Row[] = [];
  for (let z = zFrom; z <= zTo; z += 1) {
    const cx = creekX(z);
    rows.push({ center: new THREE.Vector3(cx, level ?? waterLevelAt(hf, z), z), along: z, width: level === undefined ? waterHalfWidth(z) : FALLS_HALF_WIDTH - UNDER_BANK, riffle: riffleAt(z) });
  }
  return strip(rows, [-1, -0.62, -0.3, 0, 0.3, 0.62, 1], (row) => row.width! + UNDER_BANK);
}

function fallsSheet(hf: Heightfield, world: WorldState): THREE.Mesh {
  const lipX = creekX(FALLS_LIP_Z);
  const poolX = creekX(FALLS_POOL_Z);
  const top = hf.heightAt(creekX(CLIFF_TOP_Z), CLIFF_TOP_Z) + WATER_ABOVE_BED;
  const bottom = waterLevelAt(hf, FALLS_POOL_Z);
  const arc = new THREE.QuadraticBezierCurve3(new THREE.Vector3(lipX, top, FALLS_LIP_Z), new THREE.Vector3((lipX + poolX) / 2, top + 0.15, FALLS_POOL_Z - 0.35), new THREE.Vector3(poolX, bottom, FALLS_POOL_Z));
  const steps = 24;
  const rows = Array.from({ length: steps + 1 }, (_, i) => ({ center: arc.getPoint(i / steps), along: i / steps }));
  const x = attribute('across', 'float');
  const flow = flowAt(world);
  const streaks = mx_fractal_noise_float(vec3(x.mul(4), attribute('along', 'float').mul(2.5).sub(time.mul(2.2)), 0), 3, 2, 0.5);
  const m = new THREE.MeshStandardNodeMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 0.3 });
  m.colorNode = hollowed(vec3(0.82, 0.88, 0.9) as unknown as Vec3Node, world);
  m.emissiveNode = vec3(0.1, 0.12, 0.13).mul(flow);
  m.opacityNode = smoothstep(-0.45, 0.25, streaks).mul(0.95).mul(smoothstep(FALLS_HALF_WIDTH, FALLS_HALF_WIDTH - 0.8, x.abs())).mul(flow);
  const mesh = new THREE.Mesh(strip(rows, [-1, -0.5, 0, 0.5, 1], () => FALLS_HALF_WIDTH), m);
  mesh.name = 'falls';
  return mesh;
}

/** the plunge pool: churned white water under the falls, thinning to rings at its edge */
function plungePool(hf: Heightfield, world: WorldState): THREE.Mesh {
  const cx = creekX(FALLS_POOL_Z);
  const geo = new THREE.CircleGeometry(2.6, 40).rotateX(-Math.PI / 2);
  const m = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, roughness: 0.25 });
  const r = uv().sub(0.5).length().mul(2);
  const churn = mx_fractal_noise_float(vec3(uv().x.mul(9), uv().y.mul(9), time.mul(0.9)), 3, 2, 0.5);
  const rings = smoothstep(0.55, 1, mx_fractal_noise_float(vec3(r.mul(7).sub(time.mul(1.1)), 0, 0), 1, 2, 0.5).abs().oneMinus());
  m.colorNode = hollowed(vec3(0.88, 0.93, 0.93) as unknown as Vec3Node, world);
  m.opacityNode = smoothstep(1, 0.25, r).mul(churn.mul(0.5).add(0.55)).add(rings.mul(smoothstep(1, 0.6, r)).mul(0.25)).mul(flowAt(world)).mul(0.85);
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(cx, waterLevelAt(hf, FALLS_POOL_Z) + 0.02, FALLS_POOL_Z + 0.8);
  mesh.name = 'plunge-pool';
  return mesh;
}

function mist(hf: Heightfield, world: WorldState): THREE.Group {
  const group = new THREE.Group();
  group.name = 'falls-mist';
  const cx = creekX(FALLS_POOL_Z);
  const y = waterLevelAt(hf, FALLS_POOL_Z) + 0.4;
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
  const lower = new THREE.Mesh(ribbon(hf, POOL_HEAD_Z, VALLEY.zMax + 14), material);
  const upper = new THREE.Mesh(ribbon(hf, VALLEY.zMin - 40, CLIFF_TOP_Z + 0.5), material);
  // over the cave's roof to its lip, level with where it left the cliff
  const over = new THREE.Mesh(ribbon(hf, CLIFF_TOP_Z + 0.5, FALLS_LIP_Z + 0.2, hf.heightAt(creekX(CLIFF_TOP_Z), CLIFF_TOP_Z) + WATER_ABOVE_BED), material);
  over.name = 'creek-over-cave';
  lower.receiveShadow = upper.receiveShadow = over.receiveShadow = true;
  lower.name = 'creek';
  upper.name = 'creek-upper';
  const group = new THREE.Group();
  group.add(lower, upper, over, fallsSheet(hf, world), plungePool(hf, world), mist(hf, world));
  return { group, skyTint };
}
