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
};

export const LIGHT_PRESETS: Record<TimeOfDay, LightPreset> = {
  morning: { sunElevation: 24, sunAzimuth: 110, sunColor: 0xffe2ae, sunIntensity: 3.2, skyColor: 0xd6e4e0, groundColor: 0x56683f, hemiIntensity: 1.5, fogColor: 0xd3dac6, fogDensity: 0.011, exposure: 1.15, turbidity: 6, rayleigh: 1.6, backdrop: 'sky' },
  overcast: { sunElevation: 40, sunAzimuth: 150, sunColor: 0xcfd8e2, sunIntensity: 0.9, skyColor: 0xb4c2d0, groundColor: 0x4a5258, hemiIntensity: 2.0, fogColor: 0xa9b6c2, fogDensity: 0.013, exposure: 1.15, turbidity: 20, rayleigh: 4, backdrop: 'flat' },
  golden: { sunElevation: 22, sunAzimuth: 240, sunColor: 0xffc27a, sunIntensity: 3.4, skyColor: 0xe2d8bc, groundColor: 0x5c5a34, hemiIntensity: 1.25, fogColor: 0xe0c9a0, fogDensity: 0.008, exposure: 0.95, turbidity: 4, rayleigh: 1.2, backdrop: 'sky' },
  dusk: { sunElevation: 6, sunAzimuth: 260, sunColor: 0xff8a4c, sunIntensity: 1.9, skyColor: 0x7a7f9a, groundColor: 0x2e2a2a, hemiIntensity: 0.95, fogColor: 0x6d6a7e, fogDensity: 0.014, exposure: 1.25, turbidity: 8, rayleigh: 2.5, backdrop: 'sky' },
  night: { sunElevation: 35, sunAzimuth: 200, sunColor: 0x9db4d8, sunIntensity: 1.3, skyColor: 0x4a5a80, groundColor: 0x1c242c, hemiIntensity: 1.7, fogColor: 0x232e42, fogDensity: 0.012, exposure: 2.6, turbidity: 2, rayleigh: 0.3, backdrop: 'flat' },
  shop: { sunElevation: 16, sunAzimuth: 90, sunColor: 0xffb46a, sunIntensity: 4.2, skyColor: 0xf2d6b0, groundColor: 0x6a4a34, hemiIntensity: 0.55, fogColor: 0xf0c890, fogDensity: 0.0004, exposure: 1.0, turbidity: 6, rayleigh: 2, backdrop: 'flat' },
  shopDusk: { sunElevation: 4, sunAzimuth: 90, sunColor: 0xd88a74, sunIntensity: 1.1, skyColor: 0x7a90c8, groundColor: 0x34364a, hemiIntensity: 1.7, fogColor: 0x6f7ba0, fogDensity: 0.0004, exposure: 1.35, turbidity: 6, rayleigh: 2, backdrop: 'flat' },
  dawn: { sunElevation: 5, sunAzimuth: 120, sunColor: 0xffb59a, sunIntensity: 2.8, skyColor: 0xe0b8a8, groundColor: 0x4a4034, hemiIntensity: 1.4, fogColor: 0xe3b7a6, fogDensity: 0.012, exposure: 1.1, turbidity: 5, rayleigh: 2, backdrop: 'sunrise' },
};
