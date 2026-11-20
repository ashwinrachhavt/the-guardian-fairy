import { describe, expect, it } from 'vitest';
import * as THREE from 'three/webgpu';
import { Reach } from '@/engine/core/reach';

describe('Reach', () => {
  const setUp = () => {
    const scene = new THREE.Scene();
    const piece = new THREE.Group();
    piece.name = 'den';
    scene.add(piece);
    return { scene, piece, reach: new Reach(piece, { x: 0, z: 0 }, 100) };
  };

  it('stands between the piece and its parent, under the same name', () => {
    const { scene, piece, reach } = setUp();
    expect(piece.parent).toBe(reach.group);
    expect(reach.group.parent).toBe(scene);
    expect(reach.group.name).toBe('den');
  });

  it('is drawn only while the camera is within reach, and leaves the piece its own visibility', () => {
    const { piece, reach } = setUp();
    piece.visible = false;
    reach.update(new THREE.Vector3(150, 5, 0));
    expect(reach.group.visible).toBe(false);
    reach.update(new THREE.Vector3(60, 5, 60));
    expect(reach.group.visible).toBe(true);
    expect(piece.visible).toBe(false);
  });
});
