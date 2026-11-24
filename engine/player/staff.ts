/**
 * The guardian's staff: a gnarled branch about a metre and a half long, bark-brown, worn pale where her hand holds
 * it, with three twigs at its head closed round a rhododendron bloom and a small warm light. Built once in the
 * fist's own frame (+Y up the staff, +Z ahead of her, the fist at the origin): the wood, vine, leaves and bloom are
 * one mesh and the light is a second, so it costs two draws.
 */
import * as THREE from 'three/webgpu';
import { attribute, bumpMap, dot, float, mx_noise_float, normalView, positionLocal, positionView, pow, uniform, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../core/random';

/** metres along the staff from the fist: down to its foot, and up to where the twigs part round the bloom */
export const STAFF = { foot: 0.92, head: 0.5, crown: 0.105 };

const BARK = new THREE.Color(0x4b3726);
const BARK_DEEP = new THREE.Color(0x2f2218);
const BARK_WORN = new THREE.Color(0x8a6a48);
const MOSS = new THREE.Color(0x4f6a24);
const LICHEN = new THREE.Color(0xa9b79a);
const VINE = new THREE.Color(0x56682f);
const LEAF = new THREE.Color(0x40592b);
const RHODO = new THREE.Color(0xd98bb0);
const RHODO_DEEP = new THREE.Color(0xb65c8c);
const EMBER = new THREE.Color(0xf2c46d);

/** what one point of the mesh is made of: its colour, how rough, how much it is bark (grain and ridges) and how much it glows */
type Paint = { color: THREE.Color; rough: number; bark: number; glow: number };

const smoothstep = (v: number, lo: number, hi: number) => {
  const t = THREE.MathUtils.clamp((v - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
};

/**
 * A length of wood or stem along `points`, round, `sides` to a ring, closed at both ends. `radius` is asked for every
 * vertex (how far along, 0..1, and the angle round the ring), so it can swell at a knot and furrow along the grain.
 */
function limb(points: THREE.Vector3[], sides: number, radius: (along: number, angle: number) => number, paint: (along: number, angle: number, out: Paint) => void): THREE.BufferGeometry {
  const position: number[] = [];
  const color: number[] = [];
  const rough: number[] = [];
  const bark: number[] = [];
  const glow: number[] = [];
  const index: number[] = [];
  const tangent = new THREE.Vector3();
  const normal = new THREE.Vector3(1, 0, 0);
  const binormal = new THREE.Vector3();
  const p = new THREE.Vector3();
  const out: Paint = { color: new THREE.Color(), rough: 1, bark: 1, glow: 0 };
  const push = (at: THREE.Vector3, along: number, angle: number) => {
    paint(along, angle, out);
    position.push(at.x, at.y, at.z);
    color.push(out.color.r, out.color.g, out.color.b);
    rough.push(out.rough);
    bark.push(out.bark);
    glow.push(out.glow);
  };
  const last = points.length - 1;
  for (let i = 0; i <= last; i++) {
    tangent.subVectors(points[Math.min(last, i + 1)]!, points[Math.max(0, i - 1)]!).normalize();
    // carry the ring's frame along the limb, so it never twists on itself at a bend
    normal.addScaledVector(tangent, -normal.dot(tangent));
    if (normal.lengthSq() < 1e-6) normal.set(0, 0, 1).addScaledVector(tangent, -tangent.z);
    normal.normalize();
    binormal.crossVectors(tangent, normal);
    for (let k = 0; k < sides; k++) {
      const angle = (k / sides) * Math.PI * 2;
      const r = radius(i / last, angle);
      p.copy(points[i]!).addScaledVector(normal, Math.cos(angle) * r).addScaledVector(binormal, Math.sin(angle) * r);
      push(p, i / last, angle);
    }
  }
  for (let i = 0; i < last; i++) {
    for (let k = 0; k < sides; k++) {
      const a = i * sides + k;
      const b = i * sides + ((k + 1) % sides);
      index.push(a, b, a + sides, b, b + sides, a + sides);
    }
  }
  // each end closed on a point at its centre
  for (const [end, ring] of [[0, 0], [last, last * sides]] as const) {
    const centre = position.length / 3;
    push(points[end]!, end / last, 0);
    for (let k = 0; k < sides; k++) {
      const a = ring + k;
      const b = ring + ((k + 1) % sides);
      if (end === 0) index.push(centre, b, a);
      else index.push(centre, a, b);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geo.setAttribute('rough', new THREE.Float32BufferAttribute(rough, 1));
  geo.setAttribute('bark', new THREE.Float32BufferAttribute(bark, 1));
  geo.setAttribute('glow', new THREE.Float32BufferAttribute(glow, 1));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

/** a petal or a leaf: a flattened ball, long on its own x, set at `at` and turned by `turn`, all of one paint */
function blade(size: THREE.Vector3, at: THREE.Vector3, turn: THREE.Quaternion, paint: Paint): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 7, 5);
  geo.applyMatrix4(new THREE.Matrix4().compose(at, turn, size));
  geo.deleteAttribute('uv');
  geo.computeVertexNormals();
  const n = geo.attributes.position!.count;
  const fill = (value: number) => new THREE.Float32BufferAttribute(new Float32Array(n).fill(value), 1);
  const color = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) color.set([paint.color.r, paint.color.g, paint.color.b], i * 3);
  geo.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geo.setAttribute('rough', fill(paint.rough));
  geo.setAttribute('bark', fill(paint.bark));
  geo.setAttribute('glow', fill(paint.glow));
  return geo;
}

/** the staff's own line: nearly straight through her fist, wandering more toward its head, which crooks a little ahead */
function spine(y: number, out: THREE.Vector3): THREE.Vector3 {
  const free = smoothstep(Math.abs(y), 0.09, 0.3) * (1 + 1.5 * Math.max(0, y) / STAFF.head);
  const crook = Math.max(0, y - 0.26);
  return out.set(
    0.02 * free * (Math.sin(y * 5.1 + 0.7) + 0.5 * Math.sin(y * 11.3 + 2.1)),
    y,
    0.017 * free * (Math.sin(y * 4.3 + 3.9) + 0.5 * Math.sin(y * 9.1 + 0.4)) + crook * crook * 1.1,
  );
}

/** how thick the shaft is at a height: slim at the foot, a finger's width in her fist, swelling to the head */
function girth(y: number): number {
  if (y < -0.3) return THREE.MathUtils.mapLinear(y, -STAFF.foot, -0.3, 0.012, 0.018);
  if (y < 0) return THREE.MathUtils.mapLinear(y, -0.3, 0, 0.018, 0.016);
  if (y < 0.3) return THREE.MathUtils.mapLinear(y, 0, 0.3, 0.016, 0.02);
  return THREE.MathUtils.mapLinear(y, 0.3, STAFF.head, 0.02, 0.027);
}

/** old branch stubs healed over: where along the shaft, and which side each bulges to (radians) */
const KNOTS = [
  { y: -0.56, side: 1.1 },
  { y: 0.21, side: 4.0 },
  { y: 0.39, side: 2.3 },
] as const;

export type Staff = {
  /** the wood and the bloom, with the light as its child: parent it to her fist */
  mesh: THREE.Mesh;
  /** where a bolt leaves it, at the heart of the bloom */
  tip: THREE.Object3D;
  /** how bright its light burns: 1 at rest, more for a moment as a bolt leaves */
  level: THREE.UniformNode<'float', number>;
};

export function buildStaff(castShadow: boolean, seed = 7): Staff {
  const rand = mulberry32(seed);
  const parts: THREE.BufferGeometry[] = [];
  const at = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  const rings = 76;
  const shaft = Array.from({ length: rings + 1 }, (_, i) => spine(-STAFF.foot + ((STAFF.foot + STAFF.head) * i) / rings, new THREE.Vector3()));
  const heightAt = (along: number) => -STAFF.foot + (STAFF.foot + STAFF.head) * along;
  const mossy = Array.from({ length: 9 }, () => ({ y: -STAFF.foot + rand() * 1.3, side: rand() * Math.PI * 2, lichen: rand() < 0.35 }));
  parts.push(
    limb(
      shaft,
      10,
      (along, angle) => {
        const y = heightAt(along);
        // smooth where her hand has worn it, furrowed and knotted everywhere else
        const rugged = 0.25 + 0.75 * smoothstep(Math.abs(y), 0.08, 0.22);
        let r = girth(y) * (1 + rugged * (0.1 * Math.sin(3 * angle + y * 14) + 0.05 * Math.sin(7 * angle - y * 31)));
        for (const knot of KNOTS) r *= 1 + 0.34 * Math.exp(-(((y - knot.y) / 0.028) ** 2)) * (0.6 + 0.4 * Math.cos(angle - knot.side));
        return r;
      },
      (along, angle, out) => {
        const y = heightAt(along);
        const furrow = 0.5 + 0.5 * Math.sin(3 * angle + y * 14);
        const worn = Math.exp(-((y / 0.13) ** 2));
        out.color.copy(BARK_DEEP).lerp(BARK, furrow).lerp(BARK_WORN, worn * 0.45);
        for (const patch of mossy) {
          const near = Math.exp(-(((y - patch.y) / 0.05) ** 2)) * Math.max(0, Math.cos(angle - patch.side));
          out.color.lerp(patch.lichen ? LICHEN : MOSS, near * (1 - worn) * (patch.lichen ? 0.4 : 0.6));
        }
        out.rough = 0.94 - 0.3 * worn;
        out.bark = 1 - 0.6 * worn;
        out.glow = 0;
      },
    ),
  );

  // three twigs part at the head, belly out and close again over the bloom, as fingers round something held
  const head = spine(STAFF.head, new THREE.Vector3());
  const heart = head.clone().addScaledVector(up, STAFF.crown * 0.58);
  for (let j = 0; j < 3; j++) {
    const turn = (j / 3) * Math.PI * 2 + 0.5 + (rand() - 0.5) * 0.3;
    const reach = 0.95 + rand() * 0.14;
    const twig = Array.from({ length: 15 }, (_, i) => {
      const u = i / 14;
      const out = 0.012 + 0.058 * Math.sin(u * Math.PI * 0.84);
      const a = turn + u * 0.9;
      return new THREE.Vector3(head.x + Math.cos(a) * out, head.y - 0.012 + STAFF.crown * reach * u, head.z + Math.sin(a) * out);
    });
    parts.push(
      limb(
        twig,
        6,
        (along, angle) => THREE.MathUtils.lerp(0.0115, 0.0038, along) * (1 + 0.08 * Math.sin(3 * angle + along * 9)),
        (along, angle, out) => {
          out.color.copy(BARK_DEEP).lerp(BARK, 0.5 + 0.5 * Math.sin(3 * angle + along * 9)).lerp(BARK_WORN, along * 0.25);
          out.rough = 0.92;
          out.bark = 1;
          out.glow = 0;
        },
      ),
    );
  }

  // a vine wound up the staff above her hand, with a few leaves standing off it
  const vine = Array.from({ length: 49 }, (_, i) => {
    const u = i / 48;
    const y = 0.15 + u * 0.33;
    const a = 1.2 + u * Math.PI * 2 * 2.5;
    spine(y, at);
    const out = girth(y) * 1.08 + 0.0035;
    return new THREE.Vector3(at.x + Math.cos(a) * out, y, at.z + Math.sin(a) * out);
  });
  const leafPaint = (shade: number): Paint => ({ color: LEAF.clone().multiplyScalar(shade), rough: 0.55, bark: 0, glow: 0 });
  parts.push(
    limb(
      vine,
      5,
      () => 0.0034,
      (_along, _angle, out) => {
        out.color.copy(VINE);
        out.rough = 0.8;
        out.bark = 0;
        out.glow = 0;
      },
    ),
  );
  const outward = new THREE.Vector3();
  const turned = new THREE.Quaternion();
  const leafLong = new THREE.Vector3(1, 0, 0);
  for (const i of [5, 14, 22, 31, 40]) {
    const on = vine[i]!;
    spine(on.y, at);
    outward.subVectors(on, at).setY(0.35 + rand() * 0.4).normalize();
    turned.setFromUnitVectors(leafLong, outward);
    parts.push(blade(new THREE.Vector3(0.021, 0.0022, 0.009), on.clone().addScaledVector(outward, 0.019), turned.clone(), leafPaint(0.85 + rand() * 0.35)));
  }

  // the leathery leaves a rhododendron holds under its flowers
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + rand() * 0.4;
    outward.set(Math.cos(a), -0.12 + rand() * 0.3, Math.sin(a)).normalize();
    turned.setFromUnitVectors(leafLong, outward);
    parts.push(blade(new THREE.Vector3(0.034, 0.0028, 0.012), heart.clone().addScaledVector(outward, 0.036).addScaledVector(up, -0.03), turned.clone(), leafPaint(0.8 + rand() * 0.3)));
  }

  // the bloom: a truss of five-petalled flowers, one at the top and a ring below it, each open outward
  const axes = [new THREE.Vector3(0, 1, 0), ...Array.from({ length: 6 }, (_, k) => new THREE.Vector3(Math.cos((k / 6) * Math.PI * 2 + 0.3), 0.55, Math.sin((k / 6) * Math.PI * 2 + 0.3)).normalize())];
  const faceOut = new THREE.Quaternion();
  const petalTurn = new THREE.Quaternion();
  const cup = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), 0.42);
  const round = new THREE.Quaternion();
  for (const axis of axes) {
    faceOut.setFromUnitVectors(up, axis);
    const centre = heart.clone().addScaledVector(axis, 0.03);
    const shade = 0.9 + rand() * 0.22;
    for (let k = 0; k < 5; k++) {
      const b = (k / 5) * Math.PI * 2 + rand() * 0.3;
      round.setFromAxisAngle(up, -b);
      petalTurn.copy(faceOut).multiply(round).multiply(cup);
      const place = new THREE.Vector3(Math.cos(b) * 0.014, 0.004, Math.sin(b) * 0.014).applyQuaternion(faceOut).add(centre);
      parts.push(blade(new THREE.Vector3(0.017, 0.0048, 0.0115), place, petalTurn.clone(), { color: RHODO.clone().multiplyScalar(shade), rough: 0.6, bark: 0, glow: 0.14 }));
    }
    // the darker throat of each flower
    parts.push(blade(new THREE.Vector3(0.006, 0.004, 0.006), centre.clone().addScaledVector(axis, 0.002), faceOut.clone(), { color: RHODO_DEEP, rough: 0.6, bark: 0, glow: 0.2 }));
  }

  const merged = mergeGeometries(parts);
  if (!merged) throw new Error('staff: its parts did not merge');
  const level = uniform(1);
  const paint = attribute('color', 'vec3');
  const isBark = attribute('bark', 'float');
  // ridges down the grain, finer cracks across them, and a slower mottle over everything
  const ridges = mx_noise_float(positionLocal.mul(vec3(190, 14, 190)));
  const cracks = mx_noise_float(positionLocal.mul(vec3(420, 70, 420)));
  const grain = ridges.add(cracks.mul(0.45));
  const mottle = mx_noise_float(positionLocal.mul(38));
  const wood = new THREE.MeshStandardNodeMaterial();
  wood.colorNode = paint.mul(grain.mul(isBark).mul(0.42).add(1)).mul(mottle.mul(0.16).add(1));
  wood.roughnessNode = attribute('rough', 'float');
  wood.normalNode = bumpMap(grain.mul(isBark), float(1.6));
  // the petals hold a little of the light at their heart, so the bloom never goes black at night
  wood.emissiveNode = paint.mul(attribute('glow', 'float')).mul(level);
  const mesh = new THREE.Mesh(merged, wood);
  mesh.name = 'guardian-staff';
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  // the small warm light in the bloom: additive, bright at its heart and gone at its rim, no lamp of its own
  const lit = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  lit.fog = false;
  const facing = dot(normalView, positionView.normalize().negate()).clamp(0, 1);
  lit.colorNode = vec3(EMBER.r, EMBER.g, EMBER.b).mul(level).mul(0.32);
  lit.opacityNode = pow(facing, 3);
  const light = new THREE.Mesh(new THREE.IcosahedronGeometry(0.062, 2), lit);
  light.name = 'staff-light';
  light.position.copy(heart).addScaledVector(up, 0.012);
  light.renderOrder = 2;
  light.frustumCulled = false;
  mesh.add(light);

  const tip = new THREE.Object3D();
  tip.name = 'staff-tip';
  tip.position.copy(light.position);
  mesh.add(tip);
  return { mesh, tip, level };
}
