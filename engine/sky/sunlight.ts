/** The sun (or moon) as the shaders see it: Lighting writes these once per change of light; mist and leaves read them. */
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';

export const SUNLIGHT = {
  /** unit vector toward the sun, world space */
  direction: uniform(new THREE.Vector3(0, 1, 0)),
  color: uniform(new THREE.Color(0xffffff)),
  /** light let through leaves, as a fraction of their colour; rises several-fold when looking through them at the sun */
  leafGlow: uniform(0.1),
};
