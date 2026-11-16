import { describe, expect, it } from 'vitest';
import { cleanGpuName, guessTier } from '@/engine/core/quality';

describe('tier detection', () => {
  it('reads the GPU out of an ANGLE renderer string', () => {
    expect(cleanGpuName('ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)')).toBe('Intel(R) UHD Graphics 620');
    expect(cleanGpuName('ANGLE (Apple, ANGLE Metal Renderer: Apple M2 Pro, Unspecified Version)')).toBe('Apple M2 Pro');
  });

  it('puts integrated Windows graphics on low and Apple silicon on high', () => {
    expect(guessTier('Intel(R) UHD Graphics 620')).toBe('low');
    expect(guessTier('Apple M2 Pro')).toBe('high');
    expect(guessTier('Apple M1')).toBe('medium');
    expect(guessTier('NVIDIA GeForce RTX 3060')).toBe('high');
    expect(guessTier('Google SwiftShader')).toBe('low');
  });
});
