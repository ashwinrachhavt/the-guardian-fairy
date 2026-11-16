/** Builds three.js objects for the P01 test field layout. Placeholder art; P03 replaces it with the valley. */
import * as THREE from 'three/webgpu';
import type { Assets } from '../core/assets';
import { mulberry32, type TestFieldLayout } from './testField';

const GROUND_TILE_METRES = 4;

export async function buildTestFieldScene(layout: TestFieldLayout, assets: Assets): Promise<THREE.Group> {
  const group = new THREE.Group();
  const hf = layout.heightfield;
  const repeat = hf.size / GROUND_TILE_METRES;
  const [diff, rough] = await Promise.all([
    assets.loadTexture('/assets/tex/forest_ground_04/diff_1k.jpg', { color: true, repeat }),
    assets.loadTexture('/assets/tex/forest_ground_04/rough_1k.jpg', { color: false, repeat }),
  ]);

  const segs = hf.resolution - 1;
  const ground = new THREE.PlaneGeometry(hf.size, hf.size, segs, segs);
  ground.rotateX(-Math.PI / 2);
  const pos = ground.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) pos.setY(i, hf.heightAt(pos.getX(i), pos.getZ(i)));
  ground.computeVertexNormals();
  const groundMesh = new THREE.Mesh(ground, new THREE.MeshStandardNodeMaterial({ map: diff, roughnessMap: rough, roughness: 1 }));
  groundMesh.receiveShadow = true;
  groundMesh.name = 'ground';
  group.add(groundMesh);

  group.add(boulderInstances(layout), trunkInstances(layout));
  return group;
}

function boulderInstances(layout: TestFieldLayout): THREE.InstancedMesh {
  const geo = new THREE.IcosahedronGeometry(1, 3);
  const rand = mulberry32(11);
  const p = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = 1 + Math.sin(v.x * 3.1 + v.z * 1.7) * 0.08 + Math.sin(v.y * 4.3) * 0.05 + (rand() - 0.5) * 0.04;
    v.multiplyScalar(n);
    v.y *= 0.62;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardNodeMaterial({ color: 0x6f7468, roughness: 0.92 });
  const mesh = new THREE.InstancedMesh(geo, mat, layout.boulders.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  layout.boulders.forEach((b, i) => {
    const s = b.r / 0.85;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (b.seed % 628) / 100);
    m.compose(new THREE.Vector3(b.x, b.y - s * 0.15, b.z), q, new THREE.Vector3(s, s, s));
    mesh.setMatrixAt(i, m);
  });
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = 'boulders';
  return mesh;
}

function trunkInstances(layout: TestFieldLayout): THREE.InstancedMesh {
  const geo = new THREE.CylinderGeometry(0.7, 1, 1, 10, 1);
  geo.translate(0, 0.5, 0);
  const mat = new THREE.MeshStandardNodeMaterial({ color: 0x5a4a3a, roughness: 0.95 });
  const mesh = new THREE.InstancedMesh(geo, mat, layout.trunks.length);
  const m = new THREE.Matrix4();
  layout.trunks.forEach((t, i) => {
    const y = layout.heightfield.heightAt(t.x, t.z) - 0.3;
    m.compose(new THREE.Vector3(t.x, y, t.z), new THREE.Quaternion(), new THREE.Vector3(t.r, t.height, t.r));
    mesh.setMatrixAt(i, m);
  });
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = 'trunks';
  return mesh;
}
