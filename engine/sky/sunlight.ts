/** The sun (or moon) as the shaders see it: Lighting writes these once per change of light; mist and leaves read them. */
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';

export const SUNLIGHT = {
  /** unit vector toward the sun, world space */
  direction: uniform(new THREE.Vector3(0, 1, 0)),
  color: uniform(new THREE.Color(0xffffff)),
  /** light let through leaves, as a fraction of their colour; rises several-fold when looking through them at the sun */
  leafGlow: uniform(0.1),
  /** the share of sun or moon that reaches the floor through a canopy's shadow: a real crown is never a solid lid */
  canopyLeak: uniform(0.06),
  /** 0..1: the night's hold on the forest floor (LightPreset.moonFloor) */
  moonFloor: uniform(0),
};

/** objects on this layer are drawn into the shadow map and never into the picture (cheap stand-ins that cast) */
export const SHADOW_ONLY_LAYER = 1;
/** shadows are real within this distance of the camera (m); beyond it the floor takes the canopy's average shade.
 *  The valley sets it for the tier: every caster inside it is drawn a second time, into the shadow map */
export const SHADOW_REACH = uniform(27);
