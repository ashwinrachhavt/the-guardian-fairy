/**
 * One picture of the whole valley floor, painted from the layout when the valley is built and read by every ground
 * material by world position: where the trail runs, where the bank is wet, where the meadow is, and how much light the
 * canopy lets down. It is finer than the terrain's vertices, so the trail keeps a clean edge on any mesh.
 */
import * as THREE from 'three/webgpu';
import { cameraPosition, mix, positionWorld, smoothstep, texture, uniform, vec2 } from 'three/tsl';
import type { FloatNode } from '../../core/tsl';
import { SHADOW_REACH, SUNLIGHT } from '../../sky/sunlight';
import type { Canopy } from './canopy';
import { creekDistance, trailDistance, VALLEY, waterHalfWidth } from './layout';

const SIZE = 768;
const data = new Uint8Array(SIZE * SIZE * 4);
const map = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
map.minFilter = map.magFilter = THREE.LinearFilter;
map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
map.colorSpace = THREE.NoColorSpace;

/** how far up the bank from the waterline the ground is damp (m); the last of it, nearest the water, is wet */
export const WET_REACH = 2.6;

/** r: trail, g: wet bank (1 at the waterline, linear), b: meadow, a: the share of direct light that gets through the canopy */
export function paintGroundMap(canopy: Canopy, meadowWeight: (x: number, z: number) => number) {
  const metres = VALLEY.sizeZ / SIZE;
  for (let j = 0; j < SIZE; j++) {
    const z = (j + 0.5) * metres - VALLEY.sizeZ / 2;
    for (let i = 0; i < SIZE; i++) {
      const x = (i + 0.5) * metres - VALLEY.sizeZ / 2;
      const trail = Math.exp(-((trailDistance(x, z) / 1.35) ** 2));
      // 1 under the water, falling to 0 a few steps up the bank from wherever the waterline runs
      const wet = Math.min(1, Math.max(0, 1 - (creekDistance(x, z) - waterHalfWidth(z)) / WET_REACH)) * (1 - trail);
      const at = (j * SIZE + i) * 4;
      data[at] = Math.round(trail * 255);
      data[at + 1] = Math.round(wet * 255);
      data[at + 2] = Math.round(meadowWeight(x, z) * 255);
      data[at + 3] = Math.round((1 - 0.88 * canopy.coverAt(x, z)) * 255);
    }
  }
  map.needsUpdate = true;
}

/** 0..1: how hollow the ground is at the river bend right now. The valley writes it each frame, for the stepping
 *  stones there, which are built without the world state in hand */
export const BEND_HOLLOW = uniform(0);

/** the ground map at this fragment */
export const groundAt = () => texture(map, vec2(positionWorld.x, positionWorld.z).div(VALLEY.sizeZ).add(0.5));

/**
 * Shadows for things on the forest floor. Near the camera they are the shadow map's; past its reach the floor takes
 * the canopy's own shade from the ground map, so far ground is dappled and not a bare lit sheet. Everywhere, a crown's
 * shadow lets a little of the light through.
 */
export function underCanopy(material: THREE.NodeMaterial) {
  const receive = (shadow: FloatNode) => {
    const away = positionWorld.xz.sub(cameraPosition.xz).length();
    const far = smoothstep(SHADOW_REACH.mul(0.7), SHADOW_REACH.mul(0.96), away);
    return mix(SUNLIGHT.canopyLeak, 1, mix(shadow, groundAt().a, far));
  };
  material.receivedShadowNode = receive as unknown as typeof material.receivedShadowNode;
}
