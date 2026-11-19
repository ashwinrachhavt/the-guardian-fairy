/**
 * The colour grade (DECISIONS V1a: a storybook-ideal Smokies). It runs on the finished, tone-mapped picture: richer
 * colour where colour is thin, a gentle S-curve, and a split that warms the light and cools the shade. The time of
 * day sets the amounts (the bookstore's are zero, so it is untouched) and the Hollowing takes them away, so drained
 * ground stays pale and cold.
 */
import { dot, max, min, mix, smoothstep, uniform, vec3 } from 'three/tsl';
import type { Vec3Node } from './tsl';

export type Grade = {
  /** 1 = as rendered; applied in full to grey-ish colour and less to colour that is already strong, so nothing goes neon */
  saturation: number;
  /** 0..1 of an S-curve around mid grey */
  contrast: number;
  /** 0..1 of the split: highlights toward ember, shadows toward creek blue */
  split: number;
};

export const NEUTRAL_GRADE: Grade = { saturation: 1, contrast: 0, split: 0 };

/** written by Lighting (per time of day) and by the valley (how hollow the ground around the camera is) */
export const GRADE = {
  saturation: uniform(1),
  contrast: uniform(0),
  split: uniform(0),
  /** 0 = alive, 1 = hollow where the camera stands: the grade lets go */
  hollow: uniform(0),
};

const LUMA = vec3(0.2126, 0.7152, 0.0722);
/** what the split adds at full strength (display-referred): ember in the light, creek blue in the shade */
const WARM_LIGHT = vec3(0.045, 0.014, -0.04);
const COOL_SHADE = vec3(-0.018, 0.002, 0.026);

/** `display` is the tone-mapped, sRGB-encoded picture, 0..1 */
export function graded(display: Vec3Node): Vec3Node {
  const alive = GRADE.hollow.oneMinus();
  const c = display.clamp(0, 1);
  const luma = dot(c, LUMA);
  const chroma = max(c.r, max(c.g, c.b)).sub(min(c.r, min(c.g, c.b)));
  const boost = GRADE.saturation.sub(1).mul(alive).mul(chroma.oneMinus());
  const rich = mix(vec3(luma), c, boost.add(1)).clamp(0, 1);
  const curved = mix(rich, smoothstep(0, 1, rich), GRADE.contrast.mul(alive));
  const split = mix(COOL_SHADE, WARM_LIGHT, smoothstep(0.22, 0.7, luma)).mul(GRADE.split).mul(alive);
  return curved.add(split).clamp(0, 1) as unknown as Vec3Node;
}
