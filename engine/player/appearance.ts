/**
 * What makes the Rocketbox base read as Sage (DESIGN_SYSTEM §6): outfit textures, round wire glasses, and
 * shoulder-length curls. Glasses and curls are built once in the bind pose, in world space, then parented to the head
 * bone so they follow every animation.
 */
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../core/random';

export const OUTFITS = ['forest', 'bookstore', 'fairy'] as const;
export type Outfit = (typeof OUTFITS)[number];

export type HeadFrame = {
  head: THREE.Object3D;
  /** between the eyes, world space */
  eyes: THREE.Vector3;
  leftEye: THREE.Vector3;
  rightEye: THREE.Vector3;
  forward: THREE.Vector3;
  right: THREE.Vector3;
};

const UP = new THREE.Vector3(0, 1, 0);

export function findBone(model: THREE.Object3D, name: string): THREE.Object3D {
  const bone = model.getObjectByName(name);
  if (!bone) throw new Error(`character has no ${name} bone`);
  return bone;
}

export function headFrame(model: THREE.Object3D): HeadFrame {
  model.updateMatrixWorld(true);
  const head = findBone(model, 'Bip01_Head');
  const leftEye = findBone(model, 'Bip01_LEye').getWorldPosition(new THREE.Vector3());
  const rightEye = findBone(model, 'Bip01_REye').getWorldPosition(new THREE.Vector3());
  const eyes = leftEye.clone().add(rightEye).multiplyScalar(0.5);
  const headPos = head.getWorldPosition(new THREE.Vector3());
  const forward = eyes.clone().sub(headPos).setY(0).normalize();
  const right = new THREE.Vector3().crossVectors(forward, UP).normalize();
  return { head, eyes, leftEye, rightEye, forward, right };
}

/** parent world-space geometry to a bone without moving it */
export function attachToBone(bone: THREE.Object3D, object: THREE.Object3D) {
  bone.updateMatrixWorld(true);
  object.applyMatrix4(bone.matrixWorld.clone().invert());
  bone.add(object);
}

export function addGlasses(frame: HeadFrame): THREE.Object3D {
  const ringRadius = 0.0195;
  const wire = 0.0011;
  const lensAhead = 0.019;
  const parts: THREE.BufferGeometry[] = [];
  const toFace = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), frame.forward);
  const lensCenters = [frame.leftEye, frame.rightEye].map((e) => e.clone().addScaledVector(frame.forward, lensAhead));
  for (const c of lensCenters) {
    const ring = new THREE.TorusGeometry(ringRadius, wire, 6, 40);
    ring.applyQuaternion(toFace);
    ring.translate(c.x, c.y, c.z);
    parts.push(ring);
  }
  const [l, r] = lensCenters as [THREE.Vector3, THREE.Vector3];
  const towardR = r.clone().sub(l).normalize();
  const bridgeA = l.clone().addScaledVector(towardR, ringRadius);
  const bridgeB = r.clone().addScaledVector(towardR, -ringRadius);
  const bridgeMid = bridgeA.clone().add(bridgeB).multiplyScalar(0.5).addScaledVector(UP, 0.004).addScaledVector(frame.forward, 0.002);
  parts.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(bridgeA, bridgeMid, bridgeB), 8, wire, 5));
  for (const [c, side] of [[l, -1], [r, 1]] as const) {
    const hinge = c.clone().addScaledVector(towardR, side * ringRadius).addScaledVector(UP, 0.004);
    const ear = hinge.clone().addScaledVector(frame.forward, -0.095).addScaledVector(towardR, side * 0.012).addScaledVector(UP, -0.012);
    parts.push(new THREE.TubeGeometry(new THREE.LineCurve3(hinge, ear), 4, wire * 1.1, 5));
  }
  const glasses = new THREE.Mesh(
    mergeGeometries(parts),
    new THREE.MeshStandardNodeMaterial({ color: 0x2c2620, metalness: 0.7, roughness: 0.35 }),
  );
  glasses.name = 'glasses';
  glasses.castShadow = true;
  attachToBone(frame.head, glasses);
  return glasses;
}

const HAIR_DARK = new THREE.Color(0x2a1a10);
const HAIR_CARAMEL = new THREE.Color(0x9a6c40);
/** each ringlet is a few thin strands twisted together, so it reads as hair rather than a tube */
const STRANDS = 2;
const STRAND_SIDES = 3;

/**
 * Long ringlets: helical tubes rooted on an ellipsoid scalp, draped over the head and falling to the middle of
 * her back, darker at the root and caramel toward the ends. `count` scales with the quality tier.
 */
export function addCurls(frame: HeadFrame, count: number, seed = 3): THREE.Object3D {
  const rand = mulberry32(seed);
  const center = frame.eyes.clone().addScaledVector(frame.forward, -0.06).addScaledVector(UP, 0.03);
  const radii = new THREE.Vector3(0.088, 0.108, 0.1);
  // ellipsoid axes in world space: right, up, forward
  const toWorld = (v: THREE.Vector3) =>
    center.clone().addScaledVector(frame.right, v.x * radii.x).addScaledVector(UP, v.y * radii.y).addScaledVector(frame.forward, v.z * radii.z);
  const local = (p: THREE.Vector3) => {
    const d = p.clone().sub(center);
    return new THREE.Vector3(d.dot(frame.right) / radii.x, d.dot(UP) / radii.y, d.dot(frame.forward) / radii.z);
  };
  const outsideScalp = (p: THREE.Vector3, margin: number) => {
    const l = local(p);
    const len = l.length();
    return len >= margin ? p : toWorld(l.multiplyScalar(margin / Math.max(len, 1e-4)));
  };

  // below the jaw the hair lies on her neck, shoulders and back, never inside them: an ellipse around the spine
  const BODY = { top: 0.13, halfWidth: 0.17, halfDepth: 0.115, grow: 0.1 };
  const outsideBody = (p: THREE.Vector3, lift: number) => {
    const drop = center.y - p.y;
    if (drop < BODY.top) return p;
    const d = p.clone().sub(center);
    const widen = 1 + Math.min(1, (drop - BODY.top) / 0.25) * BODY.grow + lift * 4;
    const x = d.dot(frame.right) / (BODY.halfWidth * widen);
    const z = (d.dot(frame.forward) + 0.02) / (BODY.halfDepth * widen);
    const r = Math.hypot(x, z);
    if (r >= 1) return p;
    const k = 1 / Math.max(r, 1e-3) - 1;
    return p.clone().addScaledVector(frame.right, x * BODY.halfWidth * widen * k).addScaledVector(frame.forward, z * BODY.halfDepth * widen * k);
  };

  const curls: THREE.BufferGeometry[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  const total = Math.round(count * 2.4);
  for (let i = 0; i < total && curls.length < count; i++) {
    const y = 1 - (2 * (i + 0.5)) / total;
    const ring = Math.sqrt(1 - y * y);
    const n = new THREE.Vector3(Math.cos(i * golden) * ring, y, Math.sin(i * golden) * ring);
    // no roots on the face or under the jaw
    if (n.z > 0.12 && n.y < 0.82) continue;
    if (n.y < -0.35) continue;
    const root = toWorld(n.clone().multiplyScalar(1.02));
    const fringe = n.z > 0.2;
    // the back falls to the middle of her back; the sides rest on her shoulders and chest
    const back = n.z < -0.15;
    const length = fringe ? 0.05 + rand() * 0.03 : (back ? 0.36 + rand() * 0.09 : 0.26 + rand() * 0.08) + Math.max(0, n.y) * 0.06;
    const outward = new THREE.Vector3().addScaledVector(frame.right, n.x).addScaledVector(frame.forward, Math.min(n.z, 0.1)).normalize();
    // each curl rides at its own depth, so the hair is a thick mass and not one shell
    const lift = rand() * 0.07;
    const radius = 0.011 + rand() * 0.009;
    const pitch = 0.02 + rand() * 0.01;
    const phase = rand() * Math.PI * 2;
    const samples = Math.max(8, Math.round(length / 0.013));
    const streak = rand() < 0.45 ? 0.6 : 0.25;
    const shade = 0.75 + rand() * 0.25;
    const spines: { p: THREE.Vector3; a: THREE.Vector3; b: THREE.Vector3; t: number }[] = [];
    let spine = root.clone();
    for (let s = 0; s <= samples; s++) {
      const t = s / samples;
      const fall = fringe
        ? frame.forward.clone().multiplyScalar(0.15).addScaledVector(outward, 0.7).addScaledVector(UP, -0.8)
        : new THREE.Vector3(0, -1, 0).addScaledVector(outward, 0.42 * (1 - t) * (1 - t) + 0.08 + lift * 2).addScaledVector(frame.forward, -0.9 * Math.max(0, n.z + 0.25));
      fall.normalize();
      if (s > 0) spine = outsideBody(outsideScalp(spine.clone().addScaledVector(fall, length / samples), 1.07 + lift * 4 * Math.min(1, t * 3)), lift);
      const a = new THREE.Vector3().crossVectors(fall, frame.forward).normalize();
      if (a.lengthSq() < 1e-6) a.copy(frame.right);
      spines.push({ p: spine.clone(), a, b: new THREE.Vector3().crossVectors(fall, a).normalize(), t });
    }
    for (let k = 0; k < STRANDS; k++) {
      const points = spines.map(({ p, a, b, t }) => {
        // flat near the scalp, springing out toward the ends
        const r = radius * Math.min(1, 0.25 + t * 1.6);
        const angle = phase + (k / STRANDS) * Math.PI * 2 * 0.18 + ((t * length) / pitch) * Math.PI * 2;
        return p.clone().addScaledVector(a, Math.cos(angle) * r).addScaledVector(b, Math.sin(angle) * r);
      });
      const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), samples, 0.0019 + rand() * 0.0008, STRAND_SIDES);
      const colors = new Float32Array(tube.attributes.position!.count * 3);
      const radial = STRAND_SIDES + 1;
      for (let v = 0; v < colors.length / 3; v++) {
        const along = Math.floor(v / radial) / samples;
        const c = HAIR_DARK.clone().lerp(HAIR_CARAMEL, Math.min(1, streak + along * 0.6) * shade);
        colors.set([c.r, c.g, c.b], v * 3);
      }
      tube.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      tube.deleteAttribute('uv');
      curls.push(tube);
    }
  }
  const hair = new THREE.Mesh(mergeGeometries(curls), new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.55 }));
  hair.name = 'curls';
  hair.castShadow = true;
  hair.receiveShadow = true;
  attachToBone(frame.head, hair);
  return hair;
}

/** the outfit textures share the base body's UV layout (tools/char/paint-outfits.mts) */
export function findBodyMaterial(model: THREE.Object3D): THREE.MeshStandardMaterial {
  let found: THREE.MeshStandardMaterial | null = null;
  model.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if (/_body$/.test(m.name)) found = m as THREE.MeshStandardMaterial;
    }
  });
  if (!found) throw new Error('character has no body material');
  return found;
}

/** tone the base bob down so it reads as the shadowed under-layer of the curls */
export function darkenBaseHair(model: THREE.Object3D) {
  model.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if (/_opacity$/.test(m.name)) (m as THREE.MeshStandardMaterial).color.setHex(0x6a4a34);
    }
  });
}
