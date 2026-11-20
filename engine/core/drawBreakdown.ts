/**
 * Debug only: where one frame's draw calls and triangles go, by pass (shadow map, main scene, post) and by the
 * scene's top-level groups, so a budget number can be explained before anything is cut for it.
 */
import * as THREE from 'three/webgpu';

export type DrawRow = { pass: 'shadow' | 'main' | 'post'; group: string; draws: number; triangles: number };

type InfoUpdate = (object: THREE.Object3D, count: number, instanceCount: number) => void;

/** the scene child an object belongs to, and the valley's own child for vegetation and ground (`valley/fern-0`) */
function groupOf(object: THREE.Object3D): string {
  const path: string[] = [];
  for (let o: THREE.Object3D | null = object; o && !(o as THREE.Scene).isScene; o = o.parent) path.unshift(o.name || o.type);
  if (path.length === 0) return object.name || object.type;
  const top = path[0]!;
  return top === 'valley' && path[1] ? `valley/${path[1].replace(/-\d+$/, '')}` : top;
}

export async function drawBreakdown(renderer: THREE.WebGPURenderer, shadowMap: () => unknown): Promise<DrawRow[]> {
  const info = renderer.info as unknown as { update: InfoUpdate };
  const original = info.update;
  const rows = new Map<string, DrawRow>();
  let recording = false;
  info.update = function (object, count, instanceCount) {
    if (recording) {
      const target = renderer.getRenderTarget();
      const pass: DrawRow['pass'] = target !== null && target === shadowMap() ? 'shadow' : object.parent ? 'main' : 'post';
      const group = groupOf(object);
      const key = `${pass}|${group}`;
      const row = rows.get(key) ?? { pass, group, draws: 0, triangles: 0 };
      row.draws++;
      if ((object as THREE.Mesh).isMesh) row.triangles += instanceCount * (count / 3);
      rows.set(key, row);
    }
    original.call(this, object, count, instanceCount);
  };
  const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  try {
    // the loop resets the counters at the start of an animation frame: record exactly the frame between two of them
    await frame();
    recording = true;
    await frame();
    recording = false;
  } finally {
    info.update = original;
  }
  return [...rows.values()].sort((a, b) => b.triangles - a.triangles);
}
