/**
 * Graphics tiers (CODING_GUIDELINES §5). Adapted from Island's quality.ts (MIT, github.com/starknightt/island).
 * High is tuned for her Mac; low must hold 30 fps on an older Windows laptop with integrated graphics.
 */
import type { Tier } from './params';

export type Knobs = {
  renderScale: number;
  maxPixelRatio: number;
  /** the drawing buffer never holds more than this many megapixels, whatever the screen: a Retina panel asks for 6 */
  pixelBudget: number;
  /** frames drawn a second at most; a 120 Hz display would otherwise double the work. Measuring lifts it (`?knobs=frameCap:1000`) */
  frameCap: number;
  /** shrink the drawing buffer when frames run late (off for measuring a fixed size) */
  governor: boolean;
  /** rays per pixel for ambient occlusion */
  aoSamples: number;
  /** the bloom's blur chain, as a share of the picture's width and height */
  bloomScale: number;
  /** contrast-adaptive sharpening of the finished picture, which is drawn smaller than the screen and stretched: 0 is the strongest, 2 none; null leaves the pass out */
  sharpness: number | null;
  /** multisampling on the scene pass: every sample is shaded for depth and stored, so it costs with the pixel count */
  antialias: boolean;
  shadowMapSize: number;
  shadows: boolean;
  bloom: boolean;
  /** screen-space ambient occlusion: soft contact shadow under leaves, rocks and roots */
  ao: boolean;
  /** vegetation density multiplier (used from P03) */
  density: number;
  /** multiplies every LOD and cull distance */
  lodScale: number;
  /** shadows are cast within this distance of the camera (m); past it the floor takes the canopy's average shade */
  shadowReach: number;
  /** ringlets in Sage's hair (each ~250 triangles) */
  hairCurls: number;
};

export const KNOBS: Record<Tier, Knobs> = {
  low: { renderScale: 0.75, maxPixelRatio: 1, antialias: true, pixelBudget: 2.1, frameCap: 60, governor: true, aoSamples: 8, bloomScale: 0.5, sharpness: null, shadowMapSize: 1024, shadows: true, bloom: false, ao: false, density: 0.45, lodScale: 0.52, shadowReach: 18, hairCurls: 210 },
  medium: { renderScale: 0.9, maxPixelRatio: 1.5, antialias: true, pixelBudget: 2.4, frameCap: 60, governor: true, aoSamples: 8, bloomScale: 0.25, sharpness: 0.7, shadowMapSize: 2048, shadows: true, bloom: true, ao: true, density: 0.7, lodScale: 0.8, shadowReach: 24, hairCurls: 380 },
  high: { renderScale: 1, maxPixelRatio: 2, antialias: true, pixelBudget: 2.8, frameCap: 60, governor: true, aoSamples: 8, bloomScale: 0.25, sharpness: 0.7, shadowMapSize: 2048, shadows: true, bloom: true, ao: true, density: 1, lodScale: 1, shadowReach: 27, hairCurls: 560 },
};

/**
 * `?knobs=ao:0,renderScale:0.7`: a tier with some knobs replaced, for measuring what each one costs. Unknown names
 * and values that are not numbers are ignored.
 */
export function withOverrides(knobs: Knobs, overrides: string | null): Knobs {
  if (!overrides) return knobs;
  const out: Record<string, number | boolean | null> = { ...knobs };
  for (const pair of overrides.split(',')) {
    const [name, raw] = pair.split(':');
    const value = Number(raw);
    if (!name || !(name in knobs) || !Number.isFinite(value)) continue;
    if (name === 'sharpness') out[name] = value < 0 ? (null as unknown as number) : value;
    else out[name] = typeof knobs[name as keyof Knobs] === 'boolean' ? value !== 0 : value;
  }
  return out as Knobs;
}

/** the GPU name from an ANGLE renderer string ("ANGLE (Intel, Intel(R) UHD Graphics 620 (0x...) Direct3D11 ...)") */
export function cleanGpuName(renderer: string): string {
  const metal = /ANGLE Metal Renderer: ([^,)]+)/i.exec(renderer);
  if (metal?.[1]) return metal[1].trim();
  const m = /^ANGLE \((?:[^,]+), (.+?)(?: \(0x[0-9a-f]+\))?(?: Direct3D| OpenGL| Vulkan| Metal|, )/i.exec(renderer);
  return (m?.[1] ?? renderer).replace(/\s+/g, ' ').trim();
}

export function guessTier(gpuName: string): Tier {
  const n = gpuName.toLowerCase();
  if (/swiftshader|llvmpipe|software|basic render/.test(n)) return 'low';
  if (/apple m[1-9]/.test(n)) return /apple m1(?! (pro|max|ultra))/.test(n) ? 'medium' : 'high';
  if (/apple/.test(n)) return 'high';
  if (/rtx|rx\s*[67]\d\d\d|arc\(tm\) a7/.test(n)) return 'high';
  if (/gtx|rx\s*\d{3,4}|iris xe|radeon\(tm\) 7\d0m/.test(n)) return 'medium';
  if (/intel|radeon\(tm\) graphics|vega|uhd|hd graphics/.test(n)) return 'low';
  return 'medium';
}

export function webglRendererName(): string {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return '';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
  } catch {
    return '';
  }
}
