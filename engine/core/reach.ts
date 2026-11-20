/**
 * Draws a set piece only while the camera is within reach of it. Far down the valley the mist has it anyway, but the
 * GPU would still draw every part of it (the den's hoard from the river bend, the meadow's animals from the trailhead).
 * It wraps the piece in a group of its own, so the story can still show and hide the piece itself.
 */
import * as THREE from 'three/webgpu';

export class Reach {
  readonly group = new THREE.Group();
  private readonly metresSquared: number;

  constructor(
    piece: THREE.Object3D,
    private readonly centre: { x: number; z: number },
    metres: number,
  ) {
    // the same name, so a draw breakdown still says what it is
    this.group.name = piece.name;
    this.metresSquared = metres * metres;
    piece.parent?.add(this.group);
    this.group.add(piece);
  }

  update(camera: THREE.Vector3) {
    const dx = camera.x - this.centre.x;
    const dz = camera.z - this.centre.z;
    this.group.visible = dx * dx + dz * dz < this.metresSquared;
  }
}
