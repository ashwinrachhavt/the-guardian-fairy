/**
 * One small truss of Catawba rhododendron, for Sage's hair: the bloom she may pick on the way in (DECISIONS E18).
 * Five-petalled florets in a loose dome with two leaves under it, a few centimetres across, in rhodo-400.
 */
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PETAL = 0xd98bb0;
const THROAT = 0xb85f8c;
const LEAF = 0x3f5a34;

export function buildHairBloom(): THREE.Group {
  const bloom = new THREE.Group();
  bloom.name = 'hair-bloom';
  const petalMaterial = new THREE.MeshStandardNodeMaterial({ color: PETAL, roughness: 0.75, emissive: PETAL, emissiveIntensity: 0.12, side: THREE.DoubleSide });
  const throatMaterial = new THREE.MeshStandardNodeMaterial({ color: THROAT, roughness: 0.8 });
  const leafMaterial = new THREE.MeshStandardNodeMaterial({ color: LEAF, roughness: 0.7, side: THREE.DoubleSide });
  // a petal: a flattened drop, hinged at the throat and leaning outward
  const petal = new THREE.SphereGeometry(0.011, 8, 6).scale(0.8, 0.22, 1.25).translate(0, 0, 0.013);
  const throat = new THREE.SphereGeometry(0.004, 6, 5);
  const leaf = new THREE.SphereGeometry(0.02, 8, 5).scale(0.5, 0.08, 1.5).translate(0, 0, 0.03);
  // every piece is laid in place and merged by material: three draws for the whole truss, not one per petal
  const petals: THREE.BufferGeometry[] = [];
  const throats: THREE.BufferGeometry[] = [];
  const leaves: THREE.BufferGeometry[] = [];
  const pose = new THREE.Object3D();
  const placed = (geometry: THREE.BufferGeometry, parent: THREE.Matrix4) => {
    pose.updateMatrix();
    return geometry.clone().applyMatrix4(parent.clone().multiply(pose.matrix));
  };
  const floret = (tilt: number, turn: number, lift: number) => {
    // each floret faces out of the dome
    const f = new THREE.Object3D();
    f.rotation.set(tilt, turn, 0, 'YXZ');
    f.position.set(Math.sin(turn) * Math.sin(tilt) * 0.022, lift + Math.cos(tilt) * 0.022, Math.cos(turn) * Math.sin(tilt) * 0.022);
    f.updateMatrix();
    for (let i = 0; i < 5; i++) {
      pose.rotation.set(-0.45, (i / 5) * Math.PI * 2, 0, 'YXZ');
      petals.push(placed(petal, f.matrix));
    }
    pose.rotation.set(0, 0, 0);
    throats.push(placed(throat, f.matrix));
  };
  floret(0, 0, 0);
  for (let i = 0; i < 6; i++) floret(0.95, (i / 6) * Math.PI * 2 + 0.3, 0);
  const identity = new THREE.Matrix4();
  for (const turn of [0.4, 2.6, 4.5]) {
    pose.rotation.set(0.25, turn, 0, 'YXZ');
    leaves.push(placed(leaf, identity));
  }
  for (const [parts, material] of [[petals, petalMaterial], [throats, throatMaterial], [leaves, leafMaterial]] as const) {
    const mesh = new THREE.Mesh(mergeGeometries(parts), material);
    mesh.castShadow = true;
    bloom.add(mesh);
  }
  return bloom;
}
