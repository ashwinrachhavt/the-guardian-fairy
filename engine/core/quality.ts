/**
 * Graphics tiers (CODING_GUIDELINES §5). Adapted from Island's quality.ts (MIT, github.com/starknightt/island).
 * High is tuned for her Mac; low must hold 30 fps on an older Windows laptop with integrated graphics.
 */
import type { Tier } from './params';

export type Knobs = {
  renderScale: number;
  maxPixelRatio: number;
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
  low: { renderScale: 0.75, maxPixelRatio: 1, shadowMapSize: 1024, shadows: true, bloom: false, ao: false, density: 0.45, lodScale: 0.52, shadowReach: 18, hairCurls: 210 },
  medium: { renderScale: 0.9, maxPixelRatio: 1.5, shadowMapSize: 2048, shadows: true, bloom: true, ao: true, density: 0.7, lodScale: 0.8, shadowReach: 24, hairCurls: 380 },
  high: { renderScale: 1, maxPixelRatio: 2, shadowMapSize: 2048, shadows: true, bloom: true, ao: true, density: 1, lodScale: 1, shadowReach: 27, hairCurls: 560 },
};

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
