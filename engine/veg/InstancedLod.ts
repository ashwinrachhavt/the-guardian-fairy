/**
 * Distance-bucketed LOD for many copies of one asset: per LOD level, one InstancedMesh per material part.
 * Instances are re-sorted into levels whenever the camera has moved or turned far enough, so a forest of a few
 * thousand placements costs a handful of draw calls. Only what the view can hold is submitted; shadows come from a
 * cheap proxy that is drawn in the shadow pass alone, all round the camera, so nothing behind her loses its shadow.
 */
import * as THREE from 'three/webgpu';
import { SHADOW_ONLY_LAYER } from '../sky/sunlight';

export type LodPart = { geometry: THREE.BufferGeometry; material: THREE.Material };
export type LodLevel = { maxDistance: number; parts: LodPart[] };
/** what casts the shadows: drawn only into the shadow map, for every instance within `maxDistance` of the camera */
export type ShadowProxy = { maxDistance: number; parts: LodPart[] };
/** how the view limits what is submitted this frame */
export type ViewCull = {
  /** ground distance beyond which nothing can be in view (looking steeply down, the far ground is off the top of the frame) */
  reach: number;
  /** false when the camera looks so far up that crowns overhead come into frame from every side */
  wedge: boolean;
  /** everything this close is kept whatever the view direction (the camera looks down on it, and it leans into frame) */
  near: number;
};

const REBUCKET_METRES = 2;
const REBUCKET_RADIANS = 0.08;
/** half the horizontal field of view at 16:9 and 55° vertical is 43°; the rest is slack for the turn and the two
 *  metres the camera may travel between re-sorts, and for ultrawide windows */
const WEDGE_HALF_ANGLE = THREE.MathUtils.degToRad(57);
const WEDGE_COS = Math.cos(WEDGE_HALF_ANGLE);
const WEDGE_SIN = Math.sin(WEDGE_HALF_ANGLE);
/** when there is no wedge: only what is well behind the camera is dropped */
const BEHIND_COS = -0.25;
export const OPEN_VIEW: ViewCull = { reach: Infinity, wedge: false, near: 14 };

/** a number in 0..1 that belongs to placement `i` for good, whatever slot it is drawn from */
const seedOf = (i: number) => {
  const s = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
  return s - Math.floor(s);
};

/** the same vertex buffers under a new geometry, so each mesh can carry its own per-instance data (see materials.ts:
 *  x = a seed that stays with the placement, y = the height of its foot, which sway bends from) */
function sharing(source: THREE.BufferGeometry, seeds: THREE.InstancedBufferAttribute): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setIndex(source.index);
  for (const name of Object.keys(source.attributes)) g.setAttribute(name, source.getAttribute(name));
  g.setAttribute('instanceData', seeds);
  return g;
}

type Slot = { mesh: THREE.InstancedMesh; seeds: THREE.InstancedBufferAttribute };

export class InstancedLod {
  readonly group = new THREE.Group();
  private readonly meshes: Slot[][];
  private readonly shadowMeshes: Slot[];
  private readonly shadowReach: number;
  private readonly lastCamera = new THREE.Vector3(Infinity, 0, 0);
  private readonly lastForward = new THREE.Vector3();
  private lastReach = Infinity;
  private lastWedge = false;
  private lastNear = 0;
  private readonly positions: Float32Array;

  /**
   * @param shadow true: the nearest level casts; a proxy: only the proxy casts; false: no shadow
   * @param radius how far from its foot an instance reaches (m): a canopy leans into frame when its trunk is outside it
   * @param feet the height each instance sways from, when that is not its own origin (a bloom rides on its bush)
   */
  constructor(
    name: string,
    private readonly levels: LodLevel[],
    private readonly matrices: THREE.Matrix4[],
    shadow: boolean | ShadowProxy,
    private readonly radius = 1.5,
    private readonly feet?: ArrayLike<number>,
  ) {
    this.group.name = name;
    this.positions = new Float32Array(matrices.length * 3);
    const p = new THREE.Vector3();
    matrices.forEach((m, i) => {
      p.setFromMatrixPosition(m);
      this.positions.set([p.x, p.y, p.z], i * 3);
    });
    const capacity = Math.max(1, matrices.length);
    const slot = (part: LodPart, meshName: string): Slot => {
      const seeds = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 2), 2);
      const mesh = new THREE.InstancedMesh(sharing(part.geometry, seeds), part.material, capacity);
      mesh.count = 0;
      mesh.visible = false;
      mesh.name = meshName;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      return { mesh, seeds };
    };
    this.meshes = levels.map((level, li) =>
      level.parts.map((part) => {
        const s = slot(part, `${name}-lod${li}`);
        s.mesh.castShadow = shadow === true && li === 0;
        s.mesh.receiveShadow = true;
        return s;
      }),
    );
    const proxy = typeof shadow === 'object' ? shadow : null;
    this.shadowReach = proxy?.maxDistance ?? 0;
    this.shadowMeshes = (proxy?.parts ?? []).map((part) => {
      const s = slot(part, `${name}-shadow`);
      s.mesh.castShadow = true;
      s.mesh.layers.set(SHADOW_ONLY_LAYER);
      return s;
    });
  }

  /** triangles this group submits in the main pass right now */
  visibleTriangles(): number {
    let sum = 0;
    for (const parts of this.meshes) for (const { mesh } of parts) sum += mesh.count * ((mesh.geometry.index?.count ?? mesh.geometry.attributes.position!.count) / 3);
    return sum;
  }

  get instanceCount(): number {
    return this.matrices.length;
  }

  private put({ mesh, seeds }: Slot, at: number, i: number) {
    mesh.setMatrixAt(at, this.matrices[i]!);
    seeds.array[at * 2] = seedOf(i);
    seeds.array[at * 2 + 1] = this.feet?.[i] ?? this.positions[i * 3 + 1]!;
  }

  /** forward: the camera's horizontal view direction (unit length) */
  update(camera: THREE.Vector3, forward: THREE.Vector3, view: ViewCull = OPEN_VIEW, force = false) {
    const moved = camera.distanceToSquared(this.lastCamera) >= REBUCKET_METRES * REBUCKET_METRES;
    const turned = forward.angleTo(this.lastForward) >= REBUCKET_RADIANS;
    const reframed = view.wedge !== this.lastWedge || Math.abs(view.reach - this.lastReach) > 4 || Math.abs(view.near - this.lastNear) > 2;
    if (!force && !moved && !turned && !reframed) return;
    this.lastCamera.copy(camera);
    this.lastForward.copy(forward);
    this.lastReach = view.reach;
    this.lastWedge = view.wedge;
    this.lastNear = view.near;
    const counts = this.levels.map(() => 0);
    const limits = this.levels.map((l) => l.maxDistance * l.maxDistance);
    const reach = view.reach + this.radius;
    const pad = this.radius + REBUCKET_METRES;
    const shadowLimit = this.shadowReach * this.shadowReach;
    let shadows = 0;
    for (let i = 0; i < this.matrices.length; i++) {
      const dx = this.positions[i * 3]! - camera.x;
      const dz = this.positions[i * 3 + 2]! - camera.z;
      const d2 = dx * dx + dz * dz;
      if (d2 <= shadowLimit) {
        for (const s of this.shadowMeshes) this.put(s, shadows, i);
        shadows++;
      }
      if (d2 > view.near * view.near) {
        if (d2 > reach * reach) continue;
        const along = dx * forward.x + dz * forward.z;
        if (view.wedge) {
          // outside the wedge's nearer side by more than its own reach
          const across = Math.abs(dx * forward.z - dz * forward.x);
          if (across * WEDGE_COS - along * WEDGE_SIN > pad) continue;
        } else if (along < BEHIND_COS * Math.sqrt(d2)) continue;
      }
      const level = limits.findIndex((lim) => d2 <= lim);
      if (level < 0) continue;
      const at = counts[level]!++;
      for (const s of this.meshes[level]!) this.put(s, at, i);
    }
    const show = ({ mesh, seeds }: Slot, count: number) => {
      mesh.count = count;
      // an empty mesh would still be a draw call
      mesh.visible = count > 0;
      // only the slots in use go to the GPU (the buffers are sized for every placement)
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, count * 16);
      mesh.instanceMatrix.needsUpdate = true;
      seeds.clearUpdateRanges();
      seeds.addUpdateRange(0, count * 2);
      seeds.needsUpdate = true;
    };
    this.meshes.forEach((parts, li) => {
      for (const s of parts) show(s, counts[li]!);
    });
    for (const s of this.shadowMeshes) show(s, shadows);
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

/** move a part so it stands on the origin: centred on X/Z, base at y = 0 */
export function grounded<T extends LodPart>(part: T): T {
  part.geometry.computeBoundingBox();
  const b = part.geometry.boundingBox!; // just computed
  part.geometry.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
  return part;
}

/** each mesh in a GLB is its own variant (Poly Haven sets lay them out in a row): centred on X/Z, base at y = 0 */
export function splitVariants(scene: THREE.Object3D): LodPart[] {
  return wholeParts(scene).map(grounded);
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
