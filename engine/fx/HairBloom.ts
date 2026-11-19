/**
 * One small truss of Catawba rhododendron, for Sage's hair: the bloom she may pick on the way in (DECISIONS E18).
 * Five-petalled florets in a loose dome with two leaves under it, a few centimetres across, in rhodo-400.
 */
import * as THREE from 'three/webgpu';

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
  const floret = (tilt: number, turn: number, lift: number) => {
    const f = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const p = new THREE.Mesh(petal, petalMaterial);
      p.rotation.set(-0.45, (i / 5) * Math.PI * 2, 0, 'YXZ');
      f.add(p);
    }
    f.add(new THREE.Mesh(throat, throatMaterial));
    // each floret faces out of the dome
    f.rotation.set(tilt, turn, 0, 'YXZ');
    f.position.set(Math.sin(turn) * Math.sin(tilt) * 0.022, lift + Math.cos(tilt) * 0.022, Math.cos(turn) * Math.sin(tilt) * 0.022);
    return f;
  };
  bloom.add(floret(0, 0, 0));
  for (let i = 0; i < 6; i++) bloom.add(floret(0.95, (i / 6) * Math.PI * 2 + 0.3, 0));
  const leaf = new THREE.SphereGeometry(0.02, 8, 5).scale(0.5, 0.08, 1.5).translate(0, 0, 0.03);
  for (const turn of [0.4, 2.6, 4.5]) {
    const l = new THREE.Mesh(leaf, leafMaterial);
    l.rotation.set(0.25, turn, 0, 'YXZ');
    bloom.add(l);
  }
  bloom.traverse((o) => {
    (o as THREE.Mesh).castShadow = true;
  });
  return bloom;
}
