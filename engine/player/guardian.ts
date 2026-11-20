/**
 * The forest guardian's clothes, after the author's reference sheet (2026-11-17): layers of ragged gauze in moss,
 * bark and cream, a mantle over the shoulders, loose torn sleeves, and rhododendron woven into her hair. No wings
 * (DECISIONS S9). Every piece is built in the bind pose and parented to the bone it hangs from, so the layers move
 * with her legs, arms and shoulders.
 */
import * as THREE from 'three/webgpu';
import { mx_noise_float, positionLocal, vec3, vertexColor } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../core/random';
import { attachToBone, findBone, type HeadFrame } from './appearance';

const UP = new THREE.Vector3(0, 1, 0);
const CLOTH = [0x6a7838, 0x7e8a4c, 0x735a3e, 0x8e7450, 0xc9bd98, 0xbcb08c, 0x58682f].map((hex) => new THREE.Color(hex));
const ALL_TONES = [0, 1, 2, 3, 4, 5, 6] as const;
/** how much brighter the cloth is drawn than its swatches */
const CLOTH_LIFT = 1.22;
/** cream gauze underneath, bark and olive over it, moss outermost */
const UNDER = [4, 5, 4, 3] as const;
const MIDDLE = [1, 2, 3, 1] as const;
const OUTER = [0, 6, 1, 0] as const;
const LICHEN = new THREE.Color(0xa9b79a);
const MOSS = new THREE.Color(0x4f6a24);

type Strip = { from: THREE.Vector3; along: THREE.Vector3; out: THREE.Vector3; length: number; width: [number, number]; flare: number; tone?: number; tones?: readonly number[] };

const ROWS = 7;
const COLS = 3;
/** one torn length of cloth: it leaves `from`, runs `along`, bellies outward and ends in a ragged hem */
function strip(rand: () => number, { from, along, out, length, width, flare, tone, tones }: Strip): THREE.BufferGeometry {
  const side = new THREE.Vector3().crossVectors(along, out).normalize();
  const positions: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  const pick = tones ?? ALL_TONES;
  const base = CLOTH[tone ?? pick[Math.floor(rand() * pick.length)]!]!;
  const shade = 0.88 + rand() * 0.2;
  const p = new THREE.Vector3();
  const c = new THREE.Color();
  for (let r = 0; r <= ROWS; r++) {
    for (let k = 0; k <= COLS; k++) {
      const u = k / COLS;
      // the last row is torn: each corner ends at its own length
      const t = r === ROWS ? 0.86 + rand() * 0.22 : r / ROWS;
      const w = width[0] + (width[1] - width[0]) * t;
      p.copy(from)
        .addScaledVector(along, t * length)
        .addScaledVector(side, (u - 0.5) * w)
        .addScaledVector(out, Math.sin(u * Math.PI) * 0.018 + flare * t * t * length + (rand() - 0.5) * 0.008);
      positions.push(p.x, p.y, p.z);
      // moss and lichen have taken hold in patches; the cloth is darker where it gathers at the top
      const patch = rand();
      c.copy(base).multiplyScalar(shade * (0.82 + 0.18 * t));
      if (patch < 0.12) c.lerp(MOSS, 0.45);
      else if (patch < 0.17) c.lerp(LICHEN, 0.35);
      colors.push(c.r, c.g, c.b);
    }
  }
  for (let r = 0; r < ROWS; r++) {
    for (let k = 0; k < COLS; k++) {
      const a = r * (COLS + 1) + k;
      index.push(a, a + COLS + 1, a + 1, a + 1, a + COLS + 1, a + COLS + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

const world = (model: THREE.Object3D, name: string) => findBone(model, name).getWorldPosition(new THREE.Vector3());

/** builds the clothes hidden; show them with `visible` on each returned object */
export function addGuardianClothes(model: THREE.Object3D, frame: HeadFrame, seed = 11): THREE.Object3D[] {
  model.updateMatrixWorld(true);
  const rand = mulberry32(seed);
  const cloth = new THREE.MeshStandardNodeMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 });
  // an open weave and uneven dye, so the layers read as worn gauze and not flat card
  const weave = mx_noise_float(positionLocal.mul(vec3(420, 60, 420))).mul(0.1).add(mx_noise_float(positionLocal.mul(14)).mul(0.16)).add(0.96);
  // lifted a little above the swatch values: under night light the moss and bark layers sank to black (critic 2026-11-21)
  cloth.colorNode = vertexColor().rgb.mul(weave).mul(CLOTH_LIFT);
  const { right, forward } = frame;
  const around = (a: number) => new THREE.Vector3().addScaledVector(right, Math.cos(a)).addScaledVector(forward, Math.sin(a));
  const pieces: THREE.Object3D[] = [];
  const hang = (bone: string, geometries: THREE.BufferGeometry[], material: THREE.Material = cloth) => {
    const mesh = new THREE.Mesh(mergeGeometries(geometries), material);
    mesh.name = `guardian-${bone}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.visible = false;
    attachToBone(findBone(model, bone), mesh);
    pieces.push(mesh);
  };

  const pelvis = world(model, 'Bip01_Pelvis');
  const floor = Math.min(world(model, 'Bip01_L_Foot').y, world(model, 'Bip01_R_Foot').y) - 0.06;

  // the skirt's upper layers ride on each thigh, so a stride pushes the cloth and never comes through it
  for (const s of ['L', 'R'] as const) {
    const thigh = world(model, `Bip01_${s}_Thigh`);
    const calf = world(model, `Bip01_${s}_Calf`);
    const axis = calf.clone().sub(thigh).normalize();
    const reach = thigh.y - floor;
    const layers: THREE.BufferGeometry[] = [];
    for (const [count, radius, length, flare, tones] of [[9, 0.105, 0.86, 0.16, UNDER], [8, 0.125, 0.62, 0.22, MIDDLE], [7, 0.14, 0.4, 0.26, OUTER]] as const) {
      for (let i = 0; i < count; i++) {
        const out = around((i / count) * Math.PI * 2 + rand() * 0.5);
        layers.push(strip(rand, { from: thigh.clone().addScaledVector(UP, 0.1).addScaledVector(out, radius), along: axis, out, length: reach * length * (0.9 + rand() * 0.2), width: [0.13, 0.2 + rand() * 0.06], flare, tones }));
      }
    }
    hang(`Bip01_${s}_Thigh`, layers);
  }

  // behind her the long layers hang from the waist and trail almost to the ground
  const train: THREE.BufferGeometry[] = [];
  const waist = pelvis.clone().addScaledVector(UP, 0.1);
  for (let i = 0; i < 9; i++) {
    const out = around(Math.PI + ((i + 0.5) / 9) * Math.PI + (rand() - 0.5) * 0.2);
    train.push(strip(rand, { from: waist.clone().addScaledVector(out, 0.15), along: new THREE.Vector3(0, -1, 0), out, length: (waist.y - floor) * (0.9 + rand() * 0.12), width: [0.14, 0.26], flare: 0.2, tones: i % 2 ? UNDER : OUTER }));
  }
  // a wrapped sash of bark-brown cloth gathers everything at the waist
  for (let i = 0; i < 14; i++) {
    const out = around((i / 14) * Math.PI * 2);
    const next = around(((i + 1) / 14) * Math.PI * 2);
    const from = waist.clone().addScaledVector(out, 0.155).addScaledVector(UP, 0.05);
    train.push(strip(rand, { from, along: next.clone().multiplyScalar(0.155).sub(out.clone().multiplyScalar(0.155)).normalize(), out, length: 0.085, width: [0.11, 0.11], flare: 0, tone: i % 3 === 0 ? 3 : 2 }));
  }
  hang('Bip01_Pelvis', train);

  // the mantle: short layers falling from the neck over the shoulders, chest and back
  const neck = world(model, 'Bip01_Neck');
  const mantle: THREE.BufferGeometry[] = [];
  for (const [count, length, spread] of [[11, 0.3, 0.75], [9, 0.2, 0.95]] as const) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rand() * 0.4;
      const out = around(a);
      // wider across the shoulders than front to back
      const reach = 0.055 + Math.abs(Math.cos(a)) * 0.04;
      mantle.push(strip(rand, { from: neck.clone().addScaledVector(UP, -0.015).addScaledVector(out, reach), along: new THREE.Vector3(0, -1, 0).addScaledVector(out, spread * (0.5 + Math.abs(Math.cos(a)) * 0.7)).normalize(), out: UP.clone().addScaledVector(out, 0.6).normalize(), length: length * (0.85 + rand() * 0.3), width: [0.09, 0.17], flare: -0.25, tones: OUTER }));
    }
  }
  hang('Bip01_Spine2', mantle);

  // sleeves: torn lengths around each upper arm, open and longer than the elbow
  for (const s of ['L', 'R'] as const) {
    const upper = world(model, `Bip01_${s}_UpperArm`);
    const fore = world(model, `Bip01_${s}_Forearm`);
    const axis = fore.clone().sub(upper);
    const armLength = axis.length();
    axis.normalize();
    const p1 = new THREE.Vector3().crossVectors(axis, forward).normalize();
    const p2 = new THREE.Vector3().crossVectors(axis, p1).normalize();
    const sleeve: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + rand() * 0.4;
      const out = p1.clone().multiplyScalar(Math.cos(a)).addScaledVector(p2, Math.sin(a));
      sleeve.push(strip(rand, { from: upper.clone().addScaledVector(out, 0.05), along: axis, out, length: armLength * (1.05 + rand() * 0.35), width: [0.085, 0.15], flare: 0.2, tones: i % 3 ? MIDDLE : UNDER }));
    }
    hang(`Bip01_${s}_UpperArm`, sleeve);
  }

  // rhododendron and leaves woven through her hair on a thin vine
  const crown: THREE.BufferGeometry[] = [];
  const tint = (geo: THREE.BufferGeometry, color: THREE.Color) => {
    const n = geo.attributes.position!.count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) colors.set([color.r, color.g, color.b], i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.deleteAttribute('uv');
    return geo.index ? geo.toNonIndexed() : geo;
  };
  const center = frame.eyes.clone().addScaledVector(forward, -0.06).addScaledVector(UP, 0.085);
  const onCrown = (a: number, lift = 0) => center.clone().addScaledVector(right, Math.cos(a) * 0.102).addScaledVector(forward, Math.sin(a) * 0.118).addScaledVector(UP, lift + Math.sin(a * 2) * 0.008);
  const vine = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => onCrown((i / 24) * Math.PI * 2, (rand() - 0.5) * 0.012)), true), 72, 0.0028, 5, true);
  crown.push(tint(vine, new THREE.Color(0x4b3726)));
  const PINK = new THREE.Color(0xd98bb0);
  const LEAF = new THREE.Color(0x5f7a3a);
  for (const a of [0.35, 2.75, 3.6, 4.5, 5.6, 1.1]) {
    const at = onCrown(a, 0.004);
    for (let k = 0; k < 5; k++) {
      const petal = new THREE.SphereGeometry(0.011, 7, 6).scale(1, 0.55, 1);
      const b = (k / 5) * Math.PI * 2;
      petal.translate(at.x + Math.cos(b) * 0.012, at.y + 0.004, at.z + Math.sin(b) * 0.012);
      crown.push(tint(petal, PINK.clone().multiplyScalar(0.9 + rand() * 0.2)));
    }
    for (let k = 0; k < 2; k++) {
      const leaf = new THREE.SphereGeometry(0.014, 6, 5).scale(1.6, 0.18, 0.7);
      leaf.rotateY(rand() * Math.PI * 2);
      leaf.translate(at.x + (rand() - 0.5) * 0.03, at.y - 0.003, at.z + (rand() - 0.5) * 0.03);
      crown.push(tint(leaf, LEAF.clone().multiplyScalar(0.85 + rand() * 0.3)));
    }
  }
  hang('Bip01_Head', crown, new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.7 }));
  return pieces;
}
