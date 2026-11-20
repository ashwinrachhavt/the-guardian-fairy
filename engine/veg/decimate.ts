/**
 * Cheaper copies of a mesh, made once at load, for the distances where its detail cannot be seen and for the shadow
 * pass. The baked assets stay as they are; these are derived from them.
 */
import * as THREE from 'three/webgpu';
import { mulberry32 } from '../core/random';

const indexOf = (g: THREE.BufferGeometry): ArrayLike<number> => g.index?.array ?? Array.from({ length: g.attributes.position!.count }, (_, i) => i);

/** a geometry with the given triangles and only the vertices they use; `keep[v]` names the vertex that stands for v */
function rebuilt(source: THREE.BufferGeometry, triangles: number[], keep?: Uint32Array, positions?: Float32Array): THREE.BufferGeometry {
  const slot = new Map<number, number>();
  const order: number[] = [];
  const index = triangles.map((v) => {
    const from = keep ? keep[v]! : v;
    let at = slot.get(from);
    if (at === undefined) {
      at = order.length;
      slot.set(from, at);
      order.push(from);
    }
    return at;
  });
  const out = new THREE.BufferGeometry();
  for (const name of Object.keys(source.attributes)) {
    const attr = source.getAttribute(name) as THREE.BufferAttribute;
    const size = attr.itemSize;
    const data = new Float32Array(order.length * size);
    order.forEach((from, at) => {
      for (let k = 0; k < size; k++) data[at * size + k] = name === 'position' && positions ? positions[from * 3 + k]! : attr.getComponent(from, k);
    });
    out.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  out.setIndex(index);
  return out;
}

/**
 * Vertex clustering: every vertex in a cell of `cellMetres` becomes one. Good for solid things (rocks, logs, stumps,
 * trunks) seen from far off; it would shred a plant made of cards. Vertices far apart in the texture do not merge, so
 * the bark does not smear across a seam.
 */
export function clustered(source: THREE.BufferGeometry, cellMetres: number): THREE.BufferGeometry {
  const position = source.getAttribute('position');
  const uv = source.getAttribute('uv') as THREE.BufferAttribute | undefined;
  const count = position.count;
  const keep = new Uint32Array(count);
  const sums: number[] = [];
  const cells = new Map<string, number>();
  for (let v = 0; v < count; v++) {
    const key = `${Math.floor(position.getX(v) / cellMetres)},${Math.floor(position.getY(v) / cellMetres)},${Math.floor(position.getZ(v) / cellMetres)},${uv ? `${Math.floor(uv.getX(v) * 6)},${Math.floor(uv.getY(v) * 6)}` : ''}`;
    let cell = cells.get(key);
    if (cell === undefined) {
      cell = v;
      cells.set(key, v);
      sums[v * 4] = sums[v * 4 + 1] = sums[v * 4 + 2] = sums[v * 4 + 3] = 0;
    }
    keep[v] = cell;
    sums[cell * 4]! += position.getX(v);
    sums[cell * 4 + 1]! += position.getY(v);
    sums[cell * 4 + 2]! += position.getZ(v);
    sums[cell * 4 + 3]! += 1;
  }
  // each cell's vertex sits at the middle of what it replaced
  const moved = new Float32Array(count * 3);
  for (const cell of cells.values()) for (let k = 0; k < 3; k++) moved[cell * 3 + k] = sums[cell * 4 + k]! / sums[cell * 4 + 3]!;
  const index = indexOf(source);
  const triangles: number[] = [];
  for (let t = 0; t + 2 < index.length; t += 3) {
    const [a, b, c] = [keep[index[t]!]!, keep[index[t + 1]!]!, keep[index[t + 2]!]!];
    if (a !== b && b !== c && a !== c) triangles.push(index[t]!, index[t + 1]!, index[t + 2]!);
  }
  return rebuilt(source, triangles, keep, moved);
}

/**
 * Foliage made of separate cards: keep about `share` of the cards and grow each about its own middle, so a far crown
 * keeps its outline with a fraction of the triangles. A crown that is one welded surface loses pairs of triangles
 * instead.
 */
export function thinned(source: THREE.BufferGeometry, share: number, grow: number, seed = 3): THREE.BufferGeometry {
  const position = source.getAttribute('position');
  const index = indexOf(source);
  const parent = new Uint32Array(position.count).map((_, i) => i);
  const find = (v: number): number => {
    while (parent[v] !== v) v = parent[v] = parent[parent[v]!]!;
    return v;
  };
  for (let t = 0; t + 2 < index.length; t += 3) {
    const a = find(index[t]!);
    parent[find(index[t + 1]!)] = a;
    parent[find(index[t + 2]!)] = a;
  }
  const rand = mulberry32(seed);
  const cards = new Map<number, boolean>();
  for (let v = 0; v < position.count; v++) if (!cards.has(find(v))) cards.set(find(v), rand() < share);
  const triangles: number[] = [];
  const welded = cards.size < 12;
  for (let t = 0; t + 2 < index.length; t += 3) {
    // welded: drop quads (pairs of triangles) at random
    const kept = welded ? mulberry32(seed + Math.floor(t / 6))() < share : cards.get(find(index[t]!));
    if (kept) triangles.push(index[t]!, index[t + 1]!, index[t + 2]!);
  }
  const moved = new Float32Array(position.array.length);
  for (let v = 0; v < position.count; v++) moved.set([position.getX(v), position.getY(v), position.getZ(v)], v * 3);
  if (!welded) {
    const middle = new Map<number, [number, number, number, number]>();
    for (let v = 0; v < position.count; v++) {
      const m = middle.get(find(v)) ?? [0, 0, 0, 0];
      m[0] += position.getX(v);
      m[1] += position.getY(v);
      m[2] += position.getZ(v);
      m[3] += 1;
      middle.set(find(v), m);
    }
    for (let v = 0; v < position.count; v++) {
      const m = middle.get(find(v))!; // every vertex's card was counted just above
      for (let k = 0; k < 3; k++) moved[v * 3 + k] = m[k]! / m[3] + (moved[v * 3 + k]! - m[k]! / m[3]) * grow;
    }
  }
  return rebuilt(source, triangles, undefined, moved);
}

/**
 * A model that is several plants laid out in a row in one mesh (a Poly Haven shrub set): cut it at the gaps along its
 * long axis, so each plant can be placed on its own.
 */
export function splitRow(source: THREE.BufferGeometry, minGapMetres: number): THREE.BufferGeometry[] {
  const position = source.getAttribute('position');
  const index = indexOf(source);
  source.computeBoundingBox();
  const box = source.boundingBox!; // just computed
  const axis = box.max.x - box.min.x >= box.max.z - box.min.z ? 'getX' : 'getZ';
  const spans: [number, number, number][] = [];
  for (let t = 0; t + 2 < index.length; t += 3) {
    const along = [position[axis](index[t]!), position[axis](index[t + 1]!), position[axis](index[t + 2]!)];
    spans.push([Math.min(...along), Math.max(...along), t]);
  }
  spans.sort((a, b) => a[0] - b[0]);
  const pieces: number[][] = [];
  let end = -Infinity;
  for (const [from, to, t] of spans) {
    if (from > end + minGapMetres) pieces.push([]);
    pieces[pieces.length - 1]!.push(index[t]!, index[t + 1]!, index[t + 2]!);
    end = Math.max(end, to);
  }
  return pieces.map((triangles) => rebuilt(source, triangles));
}
