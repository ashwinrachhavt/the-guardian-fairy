/**
 * Distance-bucketed LOD for many copies of one asset: per LOD level, one InstancedMesh per material part.
 * Instances are re-sorted into levels whenever the camera has moved far enough, so a forest of a few thousand
 * placements costs a handful of draw calls.
 */
import * as THREE from 'three/webgpu';

export type LodPart = { geometry: THREE.BufferGeometry; material: THREE.Material };
export type LodLevel = { maxDistance: number; parts: LodPart[] };

const REBUCKET_METRES = 2;
const REBUCKET_RADIANS = 0.15;
/** instances behind the camera beyond this distance are skipped (their shadows come from LOD0 casters nearby) */
const BEHIND_KEEP_METRES = 14;

export class InstancedLod {
  readonly group = new THREE.Group();
  private readonly meshes: THREE.InstancedMesh[][];
  private readonly lastCamera = new THREE.Vector3(Infinity, 0, 0);
  private readonly lastForward = new THREE.Vector3();
  private readonly positions: Float32Array;

  constructor(
    name: string,
    private readonly levels: LodLevel[],
    private readonly matrices: THREE.Matrix4[],
    castShadow: boolean,
  ) {
    this.group.name = name;
    this.positions = new Float32Array(matrices.length * 3);
    const p = new THREE.Vector3();
    matrices.forEach((m, i) => {
      p.setFromMatrixPosition(m);
      this.positions.set([p.x, p.y, p.z], i * 3);
    });
    this.meshes = levels.map((level, li) =>
      level.parts.map((part) => {
        const mesh = new THREE.InstancedMesh(part.geometry, part.material, Math.max(1, matrices.length));
        mesh.count = 0;
        mesh.name = `${name}-lod${li}`;
        mesh.castShadow = castShadow && li === 0;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        this.group.add(mesh);
        return mesh;
      }),
    );
  }

  /** triangles this group submits in the main pass right now */
  visibleTriangles(): number {
    let sum = 0;
    for (const parts of this.meshes) for (const m of parts) sum += m.count * ((m.geometry.index?.count ?? m.geometry.attributes.position!.count) / 3);
    return sum;
  }

  get instanceCount(): number {
    return this.matrices.length;
  }

  /** forward: the camera's horizontal view direction (unit length) */
  update(camera: THREE.Vector3, forward: THREE.Vector3, force = false) {
    const moved = camera.distanceToSquared(this.lastCamera) >= REBUCKET_METRES * REBUCKET_METRES;
    const turned = forward.angleTo(this.lastForward) >= REBUCKET_RADIANS;
    if (!force && !moved && !turned) return;
    this.lastCamera.copy(camera);
    this.lastForward.copy(forward);
    const counts = this.levels.map(() => 0);
    const limits = this.levels.map((l) => l.maxDistance * l.maxDistance);
    for (let i = 0; i < this.matrices.length; i++) {
      const dx = this.positions[i * 3]! - camera.x;
      const dz = this.positions[i * 3 + 2]! - camera.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > BEHIND_KEEP_METRES * BEHIND_KEEP_METRES && dx * forward.x + dz * forward.z < -0.25 * Math.sqrt(d2)) continue;
      const level = limits.findIndex((lim) => d2 <= lim);
      if (level < 0) continue;
      const slot = counts[level]!++;
      for (const mesh of this.meshes[level]!) mesh.setMatrixAt(slot, this.matrices[i]!);
    }
    this.meshes.forEach((parts, li) => {
      for (const mesh of parts) {
        mesh.count = counts[li]!;
        mesh.instanceMatrix.needsUpdate = true;
      }
    });
  }
}

/** every mesh in a GLB scene, transforms baked into the geometry, keeping their relative placement (trees, logs) */
export function wholeParts(scene: THREE.Object3D): LodPart[] {
  scene.updateMatrixWorld(true);
  const parts: LodPart[] = [];
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const geometry = dequantized(mesh.geometry).applyMatrix4(mesh.matrixWorld);
    parts.push({ geometry, material: mesh.material as THREE.Material });
  });
  return parts;
}

/** each mesh in a GLB is its own variant (Poly Haven sets lay them out in a row): centred on X/Z, base at y = 0 */
export function splitVariants(scene: THREE.Object3D): LodPart[] {
  return wholeParts(scene).map((part) => {
    part.geometry.computeBoundingBox();
    const b = part.geometry.boundingBox!;
    part.geometry.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    return part;
  });
}

/**
 * A copy with float attributes. Meshopt-quantized GLBs store positions and normals as normalized integers that a
 * node transform rescales; baking a transform into those integer arrays would clip everything to [-1, 1].
 */
function dequantized(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const geometry = source.clone();
  for (const name of ['position', 'normal', 'tangent'] as const) {
    const attr = geometry.getAttribute(name) as THREE.BufferAttribute | undefined;
    if (!attr || attr.array instanceof Float32Array) continue;
    const out = new Float32Array(attr.count * attr.itemSize);
    for (let i = 0; i < attr.count; i++) for (let k = 0; k < attr.itemSize; k++) out[i * attr.itemSize + k] = attr.getComponent(i, k);
    geometry.setAttribute(name, new THREE.BufferAttribute(out, attr.itemSize));
  }
  return geometry;
}
