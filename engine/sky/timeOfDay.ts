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
  /** 'sky' draws the scattering dome; 'flat' fills the background with the fog colour (overcast, night) */
  backdrop: 'sky' | 'flat';
};

export const LIGHT_PRESETS: Record<TimeOfDay, LightPreset> = {
  morning: { sunElevation: 15, sunAzimuth: 110, sunColor: 0xf3d9a4, sunIntensity: 2.4, skyColor: 0xcfd9de, groundColor: 0x3b4630, hemiIntensity: 0.9, fogColor: 0xc9cdbf, fogDensity: 0.012, exposure: 0.9, turbidity: 6, rayleigh: 1.6, backdrop: 'sky' },
  overcast: { sunElevation: 40, sunAzimuth: 150, sunColor: 0xc8ced2, sunIntensity: 0.5, skyColor: 0x9aa3a8, groundColor: 0x3a3f38, hemiIntensity: 1.4, fogColor: 0x9aa3a8, fogDensity: 0.016, exposure: 0.85, turbidity: 20, rayleigh: 4, backdrop: 'flat' },
  golden: { sunElevation: 22, sunAzimuth: 240, sunColor: 0xffc27a, sunIntensity: 3.0, skyColor: 0xd8d2c0, groundColor: 0x4a4a2c, hemiIntensity: 0.8, fogColor: 0xe0c9a0, fogDensity: 0.008, exposure: 0.95, turbidity: 4, rayleigh: 1.2, backdrop: 'sky' },
  dusk: { sunElevation: 6, sunAzimuth: 260, sunColor: 0xff8a4c, sunIntensity: 1.9, skyColor: 0x7a7f9a, groundColor: 0x2e2a2a, hemiIntensity: 0.95, fogColor: 0x6d6a7e, fogDensity: 0.014, exposure: 1.25, turbidity: 8, rayleigh: 2.5, backdrop: 'sky' },
  night: { sunElevation: 35, sunAzimuth: 200, sunColor: 0x9db4d8, sunIntensity: 0.9, skyColor: 0x3a4660, groundColor: 0x141a1e, hemiIntensity: 1.05, fogColor: 0x1e2838, fogDensity: 0.016, exposure: 1.9, turbidity: 2, rayleigh: 0.3, backdrop: 'flat' },
  dawn: { sunElevation: 5, sunAzimuth: 95, sunColor: 0xffb59a, sunIntensity: 1.8, skyColor: 0xd9c6c4, groundColor: 0x3a3a30, hemiIntensity: 0.8, fogColor: 0xe7d2c8, fogDensity: 0.012, exposure: 0.95, turbidity: 5, rayleigh: 2, backdrop: 'sky' },
};
