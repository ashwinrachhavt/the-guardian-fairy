import * as THREE from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { Chickadee } from '@/engine/actors/Chickadee';

/** whether an orb landing a metre from the bird sends it off at any moment over ten seconds beside her */
function everStartled(guide: { x: number; z: number } | null): boolean {
  const bird = new Chickadee(() => 0);
  const sage = new THREE.Vector3(0, 0, 0);
  bird.setGuide(guide);
  bird.appear(sage);
  for (let i = 0; i < 600; i++) {
    bird.update(1 / 60, sage);
    if (bird.startle(bird.position.clone().add(new THREE.Vector3(1, 0, 0)))) return true;
  }
  return false;
}

describe('the chickadee and an orb landing near it', () => {
  it('flits off when it is only keeping her company', () => {
    expect(everStartled(null)).toBe(true);
  });

  it('holds its perch while it is guiding her somewhere', () => {
    expect(everStartled({ x: 0, z: -30 })).toBe(false);
  });
});
