/**
 * A sunrise sky dome (DESIGN_SYSTEM §3, dawn): peach at the horizon, rose above it and a soft warm grey overhead,
 * with a glow around the low sun. The scattering model can only make a blue sky, so dawn draws this instead.
 */
import * as THREE from 'three/webgpu';
import { mix, normalize, positionLocal, pow, smoothstep, uniform, vec3 } from 'three/tsl';

const HORIZON = vec3(0.85, 0.42, 0.2);
const MID = vec3(0.42, 0.17, 0.11);
const ZENITH = vec3(0.16, 0.07, 0.07);
const SUN_GLOW = vec3(0.85, 0.42, 0.2);

export class SunriseSky {
  readonly mesh: THREE.Mesh;
  private readonly sunDir = uniform(new THREE.Vector3(0, 0, -1));

  constructor() {
    const material = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
    const dir = normalize(positionLocal);
    const up = dir.y.clamp(0, 1);
    const sky = mix(mix(HORIZON, MID, smoothstep(0, 0.22, up)), ZENITH, smoothstep(0.18, 0.85, up));
    const toSun = dir.dot(normalize(this.sunDir)).clamp(0, 1);
    material.colorNode = sky.add(SUN_GLOW.mul(pow(toSun, 14).mul(0.3).add(pow(toSun, 90).mul(0.8))));
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), material);
    this.mesh.scale.setScalar(1400);
    this.mesh.renderOrder = -1;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  /** point the glow at the sun */
  aim(direction: THREE.Vector3) {
    this.sunDir.value.copy(direction);
  }
}
