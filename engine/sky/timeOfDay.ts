import { NEUTRAL_GRADE, type Grade } from '../core/grade';
import type { TimeOfDay } from '../core/params';

/** Lighting presets per story beat (DESIGN_SYSTEM §3). Angles in degrees; colors as hex. */
export type LightPreset = {
  sunElevation: number;
  sunAzimuth: number;
  sunColor: number;
  sunIntensity: number;
  skyColor: number;
  groundColor: number;
  hemiIntensity: number;
  fogColor: number;
  fogDensity: number;
  exposure: number;
  /** SkyMesh scattering (higher = hazier) */
  turbidity: number;
  rayleigh: number;
  /** 'sky' draws the scattering dome; 'flat' fills the background with the fog colour (overcast, night); 'sunrise' draws the warm gradient dome */
  backdrop: 'sky' | 'flat' | 'sunrise';
  /** the colour grade for this light (core/grade.ts) */
  grade: Grade;
  /** how much of the sun's colour the mist catches when looking toward it (0 = none) */
  sunGlow: number;
  /** light let through leaves, as a fraction of their colour */
  leafGlow: number;
  /** the share of this light that reaches the floor inside a canopy's shadow (moonlight needs more, or the night floor is flat) */
  canopyLeak: number;
  /** how far the shadow map's edge is blurred, in texels: moonlight through a crown is soft pools, not cut shapes */
  shadowBlur: number;
  /** 0..1: how much of the night the forest floor wears: under the moon earth is dark and rough, the path a little
   *  warm, so the ground never reads as snow (the blue stays in the sky and the mist) */
  moonFloor: number;
};

export const LIGHT_PRESETS: Record<TimeOfDay, LightPreset> = {
  morning: { sunElevation: 24, sunAzimuth: 110, sunColor: 0xffe2ae, sunIntensity: 3.4, skyColor: 0xd9e8e4, groundColor: 0x71804a, hemiIntensity: 1.55, fogColor: 0xdfe2c4, fogDensity: 0.0115, exposure: 1.15, turbidity: 6, rayleigh: 1.6, backdrop: 'sky', grade: { saturation: 1.3, contrast: 0.22, split: 0.5 }, sunGlow: 0.55, leafGlow: 0.14, canopyLeak: 0.07, shadowBlur: 1.6, moonFloor: 0 },
  overcast: { sunElevation: 40, sunAzimuth: 150, sunColor: 0xcfd8e2, sunIntensity: 0.9, skyColor: 0xb4c2d0, groundColor: 0x4a5258, hemiIntensity: 2.0, fogColor: 0xa9b6c2, fogDensity: 0.013, exposure: 1.15, turbidity: 20, rayleigh: 4, backdrop: 'flat', grade: { saturation: 1.12, contrast: 0.12, split: 0.15 }, sunGlow: 0, leafGlow: 0.1, canopyLeak: 0.3, shadowBlur: 3, moonFloor: 0 },
  golden: { sunElevation: 22, sunAzimuth: 240, sunColor: 0xffc27a, sunIntensity: 3.6, skyColor: 0xe8dcba, groundColor: 0x7c6c3a, hemiIntensity: 1.35, fogColor: 0xf0d09c, fogDensity: 0.0085, exposure: 1.0, turbidity: 4, rayleigh: 1.2, backdrop: 'sky', grade: { saturation: 1.32, contrast: 0.25, split: 0.7 }, sunGlow: 0.6, leafGlow: 0.16, canopyLeak: 0.07, shadowBlur: 1.6, moonFloor: 0 },
  dusk: { sunElevation: 6, sunAzimuth: 260, sunColor: 0xff8a4c, sunIntensity: 1.9, skyColor: 0x7a7f9a, groundColor: 0x2e2a2a, hemiIntensity: 0.95, fogColor: 0x6d6a7e, fogDensity: 0.014, exposure: 1.25, turbidity: 8, rayleigh: 2.5, backdrop: 'sky', grade: { saturation: 1.22, contrast: 0.2, split: 0.55 }, sunGlow: 0.5, leafGlow: 0.08, canopyLeak: 0.12, shadowBlur: 2.5, moonFloor: 0.25 },
  night: { sunElevation: 42, sunAzimuth: 200, sunColor: 0xa9c2f0, sunIntensity: 0.95, skyColor: 0x4f68a8, groundColor: 0x1c2a40, hemiIntensity: 1.45, fogColor: 0x243560, fogDensity: 0.0105, exposure: 2.6, turbidity: 2, rayleigh: 0.3, backdrop: 'flat', grade: { saturation: 1.25, contrast: 0.25, split: 0.3 }, sunGlow: 0.25, leafGlow: 0.03, canopyLeak: 0.38, shadowBlur: 4, moonFloor: 1 },
  shop: { sunElevation: 16, sunAzimuth: 90, sunColor: 0xffb46a, sunIntensity: 4.2, skyColor: 0xf2d6b0, groundColor: 0x6a4a34, hemiIntensity: 0.55, fogColor: 0xf0c890, fogDensity: 0.0004, exposure: 1.0, turbidity: 6, rayleigh: 2, backdrop: 'flat', grade: NEUTRAL_GRADE, sunGlow: 0, leafGlow: 0.1, canopyLeak: 0, shadowBlur: 1, moonFloor: 0 },
  shopDusk: { sunElevation: 4, sunAzimuth: 90, sunColor: 0xe09a84, sunIntensity: 1.6, skyColor: 0x8da4dc, groundColor: 0x555a7c, hemiIntensity: 3.0, fogColor: 0x6f7ba0, fogDensity: 0.0004, exposure: 1.6, turbidity: 6, rayleigh: 2, backdrop: 'flat', grade: NEUTRAL_GRADE, sunGlow: 0, leafGlow: 0.1, canopyLeak: 0, shadowBlur: 1, moonFloor: 0 },
  dawn: { sunElevation: 7, sunAzimuth: 120, sunColor: 0xffb59a, sunIntensity: 3.0, skyColor: 0xecc4b4, groundColor: 0x6c5444, hemiIntensity: 1.5, fogColor: 0xf2c4ac, fogDensity: 0.011, exposure: 1.1, turbidity: 5, rayleigh: 2, backdrop: 'sunrise', grade: { saturation: 1.28, contrast: 0.2, split: 0.6 }, sunGlow: 0.6, leafGlow: 0.14, canopyLeak: 0.08, shadowBlur: 2, moonFloor: 0 },
};
