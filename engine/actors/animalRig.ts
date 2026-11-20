import * as THREE from 'three/webgpu';

/** how strongly each reaction is playing right now, all in 0..1, plus how far through it we are */
export type Fx = { confused: number; glad: number; calling: number; progress: number };

export type Rig = {
  root: THREE.Group;
  /** metres above the ground the root sits at rest */
  baseY: number;
  /** pose the parts for time `t` (seconds); may nudge `root.position` from its rest spot */
  tick(t: number, dt: number, fx: Fx): void;
};

export const material = (roughness: number, metalness = 0) =>
  new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness, metalness });

/** a mesh whose geometry is shifted so `pivot` (in the geometry's own space) becomes its origin */
export function part(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  pivot: readonly [number, number, number] = [0, 0, 0],
): THREE.Mesh {
  geo.translate(-pivot[0], -pivot[1], -pivot[2]);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(pivot[0], pivot[1], pivot[2]);
  mesh.castShadow = true;
  return mesh;
}

/** position a child so it sits at world pivot `child` inside a parent whose pivot is `parent` */
export function within(mesh: THREE.Object3D, parent: readonly [number, number, number], child: readonly [number, number, number]) {
  mesh.position.set(child[0] - parent[0], child[1] - parent[1], child[2] - parent[2]);
  return mesh;
}

export const ease = (x: number) => x * x * (3 - 2 * x);
