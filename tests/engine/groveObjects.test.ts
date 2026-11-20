import { describe, expect, it } from 'vitest';
import * as THREE from 'three/webgpu';
import { acornGeometry, bloomGeometry, featherGeometry, frondGeometry, stoneGeometry } from '@/engine/fx/GroveObjects';

/** the longest side each object should have (m): true scale, except the acorn, which is shown large enough to read */
const SHAPES = [
  ['feather', featherGeometry, 0.18],
  ['acorn', acornGeometry, 0.07],
  ['frond', frondGeometry, 0.35],
  ['stone', stoneGeometry, 0.1],
  ['bloom', bloomGeometry, 0.1],
] as const;

describe('grove objects', () => {
  for (const [name, build, length] of SHAPES) {
    it(`the ${name} is the size it claims and rests on the ground`, () => {
      const geometry = build();
      geometry.computeBoundingBox();
      const box = geometry.boundingBox ?? new THREE.Box3();
      const size = box.getSize(new THREE.Vector3());
      expect(Math.max(size.x, size.y, size.z)).toBeGreaterThan(length * 0.8);
      expect(Math.max(size.x, size.y, size.z)).toBeLessThan(length * 1.3);
      expect(box.min.y).toBeCloseTo(0, 5);
      const position = geometry.getAttribute('position');
      const normal = geometry.getAttribute('normal');
      expect(Array.from(position.array).every(Number.isFinite)).toBe(true);
      expect(Array.from(normal.array).every(Number.isFinite)).toBe(true);
      // one draw call each: every part shares the same attributes, so the merge kept them all
      for (const attribute of ['color', 'rough', 'grain']) expect(geometry.getAttribute(attribute).count).toBe(position.count);
    });
  }
});
