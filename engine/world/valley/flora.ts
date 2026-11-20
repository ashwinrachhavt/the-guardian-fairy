/**
 * The valley's small growing things that are made here and not scanned: rhododendron trusses, meadow flowers, grass
 * and the low leaf cover of the forest floor. Each comes as a near part and a far part with a fraction of the
 * triangles; every colour passes through the Hollowing, and petals go papery white in it (DESIGN_SYSTEM §2).
 */
import * as THREE from 'three/webgpu';
import { attribute, max, mix, mx_noise_float, positionLocal, positionWorld, sin, smoothstep, step, texture, time, uv, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../core/random';
import type { FloatNode, Vec3Node } from '../../core/tsl';
import { SUNLIGHT } from '../../sky/sunlight';
import type { LodPart } from '../../veg/InstancedLod';
import { glowThrough, hollowed, instanceFoot, instanceSeed, petalMask, SWAY, swayed } from '../../veg/materials';
import type { WorldState } from '../WorldState';
import { underCanopy } from './groundMap';
import { clearedForView } from '../../veg/viewClearance';

type Rgb = readonly [number, number, number];
type Corner = { at: THREE.Vector3; color: Rgb; normal?: THREE.Vector3 };
export type NearFar = { near: LodPart; far: LodPart };

const UP = new THREE.Vector3(0, 1, 0);

/** triangles with a colour per corner; a corner without its own normal takes `normalAt`, so a cluster shades as one soft form */
function paintedGeometry(triangles: Corner[][], normalAt: (p: THREE.Vector3) => THREE.Vector3): THREE.BufferGeometry {
  const corners = triangles.flat();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(corners.flatMap((c) => [c.at.x, c.at.y, c.at.z]), 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(corners.flatMap((c) => [...c.color]), 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(corners.flatMap((c) => (c.normal ?? normalAt(c.at)).toArray()), 3));
  // u = height above the part's own foot (m), for the bend of a stem
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(corners.flatMap((c) => [c.at.y, 0]), 2));
  return geometry;
}

const shade = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k];
const blend = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

const TRUSS_RADIUS = 0.1;
const PETAL_LENGTH = 0.08;
const THROAT: Rgb = [0.5, 0.14, 0.32];
const PETAL: Rgb = [0.84, 0.4, 0.61];
const PETAL_TIP: Rgb = [0.96, 0.7, 0.82];
const COLLAR_LEAF: Rgb = [0.05, 0.12, 0.035];
/** the share of trusses that hang on, drained, where the forest is hollow; the rest open as the healing passes */
const PAPER_SHARE = 0.45;

/**
 * A truss of Catawba rhododendron on its whorl of leaves: a dome of five-lobed flowers. Near, each lobe is cupped
 * along a darker midrib and curls at the rim, and takes the light on its own faces as well as on the dome's; far, a
 * flower is a shallow five-sided funnel.
 */
export function bloomParts(world: WorldState): NearFar {
  const build = (detail: boolean): THREE.BufferGeometry => {
    const rand = mulberry32(11);
    const triangles: Corner[][] = [];
    const heart = new THREE.Vector3(0, -0.07, 0);
    const dome = (p: THREE.Vector3) => p.clone().sub(heart).normalize();
    const floret = (axis: THREE.Vector3) => {
      const turn = new THREE.Quaternion().setFromUnitVectors(UP, axis);
      const centre = axis.clone().multiplyScalar(TRUSS_RADIUS);
      const place = (a: number, r: number, y: number) => new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).applyQuaternion(turn).add(centre);
      // flowers low on the dome sit in the others' shade
      const lit = 0.72 + 0.28 * Math.max(0, axis.y);
      const spin = rand() * Math.PI * 2;
      const length = PETAL_LENGTH * (0.85 + rand() * 0.3);
      const face = (a: Corner, b: Corner, c: Corner) => {
        const n = b.at.clone().sub(a.at).cross(c.at.clone().sub(a.at)).normalize();
        if (n.dot(axis) < 0) n.negate();
        // half the lobe's own face, half the dome: cupped, but still one soft head from across the trail
        triangles.push([a, b, c].map((corner) => ({ ...corner, normal: dome(corner.at).multiplyScalar(0.5).addScaledVector(n, 0.5).normalize() })));
      };
      const corner = (a: number, r: number, y: number, color: Rgb): Corner => ({ at: place(a, r * length, y), color: shade(color, lit) });
      for (let k = 0; k < 5; k++) {
        const a = spin + (k * Math.PI * 2) / 5 + (rand() - 0.5) * 0.12;
        const lift = (rand() - 0.5) * 0.006;
        const base = corner(a, 0.08, -0.03, THROAT);
        if (!detail) {
          // one face a lobe, wide enough to meet its neighbours
          face(base, corner(a - 0.6, 0.86, 0.014 + lift, PETAL_TIP), corner(a + 0.6, 0.86, 0.014 + lift, PETAL));
          continue;
        }
        const rib = corner(a, 0.56, -0.006 + lift, blend(THROAT, PETAL, 0.62));
        const left = corner(a - 0.6, 0.52, 0.012, PETAL);
        const right = corner(a + 0.6, 0.52, 0.012, PETAL);
        const rimLeft = corner(a - 0.36, 0.93, 0.024 + lift, PETAL_TIP);
        const rimRight = corner(a + 0.36, 0.93, 0.024 + lift, PETAL_TIP);
        // the tip curls back over
        const tip = corner(a, 1.04, 0.01 + lift, shade(PETAL_TIP, 0.94));
        face(base, left, rib);
        face(base, rib, right);
        face(left, rimLeft, rib);
        face(rib, rimLeft, tip);
        face(rib, tip, rimRight);
        face(rib, rimRight, right);
      }
    };
    floret(UP.clone());
    for (const [count, polar] of detail ? ([[5, 0.82], [7, 1.42]] as const) : ([[4, 0.85], [5, 1.4]] as const)) {
      for (let k = 0; k < count; k++) {
        const a = (k / count) * Math.PI * 2 + rand() * 0.5;
        floret(new THREE.Vector3(Math.sin(polar) * Math.cos(a), Math.cos(polar), Math.sin(polar) * Math.sin(a)));
      }
    }
    // the whorl of leaves a truss sits on: it is what ties the flower to the bush
    const leaves = detail ? 7 : 5;
    for (let k = 0; k < leaves; k++) {
      const a = (k / leaves) * Math.PI * 2 + rand() * 0.6;
      const reach = 0.17 + rand() * 0.06;
      const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const side = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.03);
      const droop = -0.05 - rand() * 0.05;
      const stalk = { at: new THREE.Vector3(0, -0.075, 0), color: COLLAR_LEAF, normal: UP };
      const mid = (sign: number) => ({ at: out.clone().multiplyScalar(reach * 0.5).add(new THREE.Vector3(0, -0.07, 0)).addScaledVector(side, sign), color: shade(COLLAR_LEAF, 1.5), normal: UP });
      const tip = { at: out.clone().multiplyScalar(reach).add(new THREE.Vector3(0, -0.075 + droop, 0)), color: shade(COLLAR_LEAF, 1.2), normal: UP };
      if (detail) triangles.push([stalk, mid(1), mid(-1)], [mid(-1), mid(1), tip]);
      else triangles.push([stalk, mid(1.6), tip], [stalk, tip, mid(-1.6)]);
    }
    return paintedGeometry(triangles, dome);
  };
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.62, side: THREE.DoubleSide });
  const paint = attribute('color', 'vec3') as unknown as Vec3Node;
  const petal = petalMask(paint);
  const tinted = mix(paint, paint.mul(instanceSeed.mul(0.24).add(0.87)), petal) as unknown as Vec3Node;
  const living = hollowed(tinted, world, petal);
  material.colorNode = living;
  // petals are thin: they carry a little of the day's light, and a trace at night
  material.emissiveNode = living.mul(SUNLIGHT.leafGlow.mul(1.1).add(0.03)).mul(petal);
  // alive, every truss is open; hollow, the fewer that remain are paper
  material.alphaTest = 0.5;
  material.opacityNode = clearedForView(max(world.hollowAt().oneMinus(), step(instanceSeed, PAPER_SHARE)) as unknown as FloatNode);
  material.positionNode = swayed(SWAY.bush);
  return { near: { geometry: build(true), material }, far: { geometry: build(false), material } };
}

const STEM: Rgb = [0.16, 0.3, 0.08];
const FLOWER_HEART: Rgb = [0.95, 0.7, 0.2];
const WHITE: Rgb = [1, 1, 1];

/** a clump of meadow flowers on thin stems, each head a few centimetres across: narrow rays around a gold heart. The
 *  rays are white in the mesh and each clump tints them: mostly fleabane white, some buttercup, a few pale pink */
export function flowerParts(world: WorldState): NearFar {
  const build = (heads: number, rays: number): THREE.BufferGeometry => {
    const rand = mulberry32(23);
    const triangles: Corner[][] = [];
    for (let f = 0; f < heads; f++) {
      const a = rand() * Math.PI * 2;
      const out = 0.05 + rand() * 0.2;
      const foot = new THREE.Vector3(Math.cos(a) * out, 0, Math.sin(a) * out);
      const height = 0.34 + rand() * 0.24;
      const head = foot.clone().add(new THREE.Vector3(Math.cos(a) * 0.05, height, Math.sin(a) * 0.05));
      const across = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.005);
      const stem = (p: THREE.Vector3, sign: number) => ({ at: p.clone().addScaledVector(across, sign), color: STEM });
      triangles.push([stem(foot, -1), stem(foot, 1), stem(head, 1)], [stem(foot, -1), stem(head, 1), stem(head, -1)]);
      // the head turns off the vertical, toward where the stem leans, so it shows its face from eye level too
      const tilt = new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(Math.cos(a) * 0.8, 1, Math.sin(a) * 0.8).normalize());
      const place = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyQuaternion(tilt).add(head);
      const ray = 0.026 + rand() * 0.012;
      for (let k = 0; k < rays; k++) {
        const b = (k / rays) * Math.PI * 2;
        const at = (db: number, r: number, y: number) => place(Math.cos(b + db) * r, y, Math.sin(b + db) * r);
        const root = { at: at(0, 0.004, 0.002), color: WHITE };
        // rays lift a little and then fall away at the tip
        const tip = { at: at(0, ray, 0.003), color: WHITE };
        const flank = (db: number) => ({ at: at(db, ray * 0.6, 0.007), color: WHITE });
        const width = (Math.PI / rays) * 0.72;
        triangles.push([root, flank(-width), tip], [root, tip, flank(width)]);
      }
      for (let k = 0; k < 5; k++) {
        const b = (k / 5) * Math.PI * 2;
        const b2 = ((k + 1) / 5) * Math.PI * 2;
        triangles.push([{ at: place(0, 0.011, 0), color: FLOWER_HEART }, { at: place(Math.cos(b) * 0.008, 0.004, Math.sin(b) * 0.008), color: shade(FLOWER_HEART, 0.8) }, { at: place(Math.cos(b2) * 0.008, 0.004, Math.sin(b2) * 0.008), color: shade(FLOWER_HEART, 0.8) }]);
      }
    }
    return paintedGeometry(triangles, () => UP);
  };
  const material = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.7 });
  const paint = attribute('color', 'vec3');
  // only pure white takes the clump's tint (stems and hearts keep their own colour)
  const isRay = smoothstep(0.9, 0.99, paint.b);
  const kind = instanceSeed;
  const rays = mix(mix(vec3(0.93, 0.92, 0.86), vec3(0.93, 0.76, 0.2), smoothstep(0.58, 0.6, kind)), vec3(0.88, 0.6, 0.72), smoothstep(0.86, 0.88, kind));
  // the whole head is flower: rays and heart both go to paper
  const head = max(isRay, smoothstep(0.3, 0.6, paint.r)) as unknown as FloatNode;
  const living = hollowed(mix(paint, rays, isRay) as unknown as Vec3Node, world, head);
  material.colorNode = living;
  material.emissiveNode = living.mul(SUNLIGHT.leafGlow);
  const phase = positionLocal.x.mul(0.9).add(positionLocal.z.mul(0.7));
  const bend = uv().x.mul(uv().x).mul(0.3);
  material.positionNode = positionLocal.add(vec3(sin(time.mul(1.5).add(phase)).mul(bend), 0, sin(time.mul(1.1).add(phase.mul(1.7))).mul(bend)));
  underCanopy(material);
  return { near: { geometry: build(5, 10), material }, far: { geometry: build(5, 5), material } };
}

/** a tuft of grass: a spread of tapered blades, darker at the root, swaying from the tip. Its normals point up, so a
 *  field of tufts takes the light as one soft sward and not as glittering cards. Far off, fewer and broader blades */
export function grassParts(world: WorldState): NearFar {
  const build = (count: number, width: number, bends: number): THREE.BufferGeometry => {
    const blades: THREE.BufferGeometry[] = [];
    const rand = mulberry32(8);
    for (let i = 0; i < count; i++) {
      const h = 0.2 + rand() * 0.34;
      const blade = new THREE.PlaneGeometry(width, h, 1, bends);
      const p = blade.attributes.position as THREE.BufferAttribute;
      for (let v = 0; v < p.count; v++) {
        const t = (p.getY(v) + h / 2) / h;
        // taper to a point and lean outward
        p.setXYZ(v, p.getX(v) * (1 - t * 0.85), p.getY(v) + h / 2, t * t * 0.14);
      }
      const a = rand() * Math.PI * 2;
      const out = Math.sqrt(rand()) * 0.3;
      blade.rotateX((rand() - 0.3) * 0.5).rotateY(a).translate(Math.cos(a) * out, 0, Math.sin(a) * out);
      blades.push(blade);
    }
    const geometry = mergeGeometries(blades);
    const normal = geometry.attributes.normal as THREE.BufferAttribute;
    for (let v = 0; v < normal.count; v++) normal.setXYZ(v, 0, 1, 0);
    return geometry;
  };
  const material = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.85 });
  const tip = uv().y;
  const tint = instanceSeed.mul(0.25).add(0.85);
  // soft drifts of yellower grass across a field
  const sunny = mx_noise_float(vec3(positionWorld.x.mul(0.13), positionWorld.z.mul(0.13), 7)).mul(0.5).add(0.5);
  const tipColor = mix(vec3(0.24, 0.4, 0.12), vec3(0.4, 0.47, 0.15), sunny);
  const green = mix(vec3(0.085, 0.17, 0.05), tipColor, tip).mul(tint);
  const living = hollowed(green as unknown as Vec3Node, world);
  material.colorNode = living;
  material.emissiveNode = glowThrough(living).mul(tip).mul(0.6);
  const phase = positionLocal.x.mul(0.9).add(positionLocal.z.mul(0.7));
  const bend = tip.mul(tip).mul(0.07);
  material.positionNode = positionLocal.add(vec3(sin(time.mul(1.6).add(phase)).mul(bend), 0, sin(time.mul(1.2).add(phase.mul(1.7))).mul(bend)));
  underCanopy(material);
  return { near: { geometry: build(14, 0.03, 2), material }, far: { geometry: build(5, 0.075, 1), material } };
}

/** metres across one patch of leaf cover (the texture below is drawn for this size: its leaves come out 5 to 9 cm long) */
const CARPET_METRES = 0.62;

/**
 * A patch of small rounded leaves seen from above, drawn once: a few loose rosettes, every leaf with its own green, a
 * pale midrib and a shaded base. Leaves are round things; cut from triangles they would read as shards.
 */
function leafPatchTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ink = canvas.getContext('2d')!; // a fresh canvas always has a 2d context
  const rand = mulberry32(41);
  const leaf = (x: number, y: number, heading: number, length: number) => {
    const width = length * (0.3 + rand() * 0.14);
    const tone = rand();
    ink.save();
    ink.translate(x, y);
    ink.rotate(heading);
    const fill = ink.createLinearGradient(0, 0, length, 0);
    fill.addColorStop(0, `rgb(${Math.round(26 + tone * 20)}, ${Math.round(58 + tone * 30)}, ${Math.round(20 + tone * 10)})`);
    fill.addColorStop(1, `rgb(${Math.round(58 + tone * 52)}, ${Math.round(108 + tone * 50)}, ${Math.round(36 + tone * 22)})`);
    ink.fillStyle = fill;
    ink.beginPath();
    ink.moveTo(0, 0);
    ink.bezierCurveTo(length * 0.2, -width * 1.25, length * 0.8, -width, length, 0);
    ink.bezierCurveTo(length * 0.8, width, length * 0.2, width * 1.25, 0, 0);
    ink.fill();
    // the far half of the leaf sits a little in its own shade, and the midrib catches the light
    ink.fillStyle = 'rgba(8, 26, 8, 0.2)';
    ink.beginPath();
    ink.moveTo(0, 0);
    ink.bezierCurveTo(length * 0.2, width * 1.25, length * 0.8, width, length, 0);
    ink.closePath();
    ink.fill();
    ink.strokeStyle = 'rgba(176, 204, 120, 0.5)';
    ink.lineWidth = 1.6;
    ink.beginPath();
    ink.moveTo(length * 0.04, 0);
    ink.lineTo(length * 0.93, 0);
    ink.stroke();
    ink.restore();
  };
  // rosettes kept inside the tile, with stray leaves between them
  for (let r = 0; r < 9; r++) {
    const cx = size * (0.2 + rand() * 0.6);
    const cy = size * (0.2 + rand() * 0.6);
    const leaves = 4 + Math.floor(rand() * 4);
    const spin = rand() * Math.PI * 2;
    for (let k = 0; k < leaves; k++) leaf(cx, cy, spin + (k / leaves) * Math.PI * 2 + (rand() - 0.5) * 0.5, size * (0.085 + rand() * 0.07));
  }
  for (let k = 0; k < 16; k++) leaf(size * (0.14 + rand() * 0.72), size * (0.14 + rand() * 0.72), rand() * Math.PI * 2, size * (0.07 + rand() * 0.06));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/**
 * The forest floor's low cover (galax, wild ginger, partridgeberry: what a cove grows where the litter would show): a
 * hand-high patch of small rounded leaves on a few bowed sheets at different heights, so there is depth in it when she
 * looks down. Far off it is one sheet.
 */
export function carpetParts(world: WorldState): NearFar {
  const build = (sheets: number, bows: number): THREE.BufferGeometry => {
    const rand = mulberry32(43);
    const layers: THREE.BufferGeometry[] = [];
    for (let i = 0; i < sheets; i++) {
      const sheet = new THREE.PlaneGeometry(CARPET_METRES, CARPET_METRES, bows, bows).rotateX(-Math.PI / 2);
      const p = sheet.attributes.position as THREE.BufferAttribute;
      const lift = 0.02 + (i / Math.max(1, sheets - 1)) * 0.07;
      for (let v = 0; v < p.count; v++) {
        // bowed up in the middle, edges toward the ground
        const out = Math.hypot(p.getX(v), p.getZ(v)) / (CARPET_METRES * 0.7);
        p.setY(v, lift * (1 - out * out * 0.8) + 0.008);
      }
      sheet.rotateZ((rand() - 0.5) * 0.3).rotateX((rand() - 0.5) * 0.3).rotateY(rand() * Math.PI * 2).translate((rand() - 0.5) * 0.24, 0, (rand() - 0.5) * 0.24);
      layers.push(sheet);
    }
    const geometry = mergeGeometries(layers);
    const normal = geometry.attributes.normal as THREE.BufferAttribute;
    const n = new THREE.Vector3();
    // mostly up: the cover takes the light as one soft surface, with a little of each sheet's own lean
    for (let v = 0; v < normal.count; v++) {
      n.fromBufferAttribute(normal, v).multiplyScalar(0.35).add(UP).normalize();
      normal.setXYZ(v, n.x, n.y, n.z);
    }
    return geometry;
  };
  const leaves = leafPatchTexture();
  const material = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.92 });
  const paint = texture(leaves);
  // patches differ, and whole stretches of floor run yellower or bluer, as real ground cover does
  const stretch = sin(positionWorld.x.mul(0.21).add(sin(positionWorld.z.mul(0.13)).mul(2))).mul(0.5).add(0.5);
  const green = paint.rgb.mul(mix(vec3(0.8, 0.95, 0.95), vec3(1.2, 1.08, 0.72), stretch)).mul(instanceSeed.mul(0.35).add(0.5));
  const living = hollowed(green as unknown as Vec3Node, world);
  material.colorNode = living;
  material.emissiveNode = glowThrough(living).mul(0.2);
  // minified, a leaf's coverage averages away: lean on it so far patches keep their leaves
  material.opacityNode = paint.a.mul(1.5);
  material.alphaTest = 0.5;
  const phase = positionLocal.x.mul(0.9).add(positionLocal.z.mul(0.7));
  const lift = positionLocal.y.sub(instanceFoot).clamp(0, 0.2);
  material.positionNode = positionLocal.add(vec3(sin(time.mul(1.4).add(phase)).mul(lift).mul(0.06), 0, sin(time.mul(1.1).add(phase.mul(1.7))).mul(lift).mul(0.06)));
  underCanopy(material);
  return { near: { geometry: build(2, 2), material }, far: { geometry: build(1, 1), material } };
}
