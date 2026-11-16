/**
 * P01 test field: rolling ground, boulders and trunk stand-ins for proving movement, collision and camera.
 * Replaced by the authored creek valley in P03.
 */
import { Heightfield } from './Heightfield';
import type { Circle } from './Colliders';

export type Spot = { x: number; z: number; yaw: number };

export type TestFieldLayout = {
  heightfield: Heightfield;
  boulders: (Circle & { y: number; seed: number })[];
  trunks: (Circle & { height: number })[];
  spots: Record<string, Spot>;
};

export const FIELD_SIZE = 160;

/** deterministic PRNG so every run and every screenshot sees the same field */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function groundHeight(x: number, z: number): number {
  const hills = Math.sin(x * 0.045) * Math.cos(z * 0.038) * 2.2 + Math.sin((x + z) * 0.11) * 0.35 + Math.cos(x * 0.21 - z * 0.17) * 0.12;
  const rim = Math.max(0, Math.hypot(x, z) - FIELD_SIZE * 0.36) * 0.35;
  const spawnFlat = Math.exp(-(x * x + z * z) / 60);
  return hills * (1 - spawnFlat) + rim;
}

export function buildTestField(seed = 7): TestFieldLayout {
  const heightfield = Heightfield.fromFunction(161, FIELD_SIZE, groundHeight);
  const rand = mulberry32(seed);
  const clearOfSpawn = (x: number, z: number) => Math.hypot(x, z) > 6;
  const inPlay = (x: number, z: number) => Math.hypot(x, z) < FIELD_SIZE * 0.4;

  const boulders: TestFieldLayout['boulders'] = [];
  while (boulders.length < 40) {
    const x = (rand() - 0.5) * FIELD_SIZE * 0.8;
    const z = (rand() - 0.5) * FIELD_SIZE * 0.8;
    if (!clearOfSpawn(x, z) || !inPlay(x, z)) continue;
    const r = 0.5 + rand() * 1.4;
    boulders.push({ x, z, r: r * 0.85, y: heightfield.heightAt(x, z), seed: Math.floor(rand() * 1e6) });
  }

  const trunks: TestFieldLayout['trunks'] = [];
  while (trunks.length < 90) {
    const x = (rand() - 0.5) * FIELD_SIZE * 0.85;
    const z = (rand() - 0.5) * FIELD_SIZE * 0.85;
    if (!clearOfSpawn(x, z) || !inPlay(x, z)) continue;
    if (boulders.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + 1.5)) continue;
    trunks.push({ x, z, r: 0.25 + rand() * 0.35, height: 14 + rand() * 12 });
  }

  const spots: Record<string, Spot> = {
    spawn: { x: 0, z: 0, yaw: 0 },
    boulders: { x: 12, z: -14, yaw: 0.6 },
    trees: { x: -18, z: -20, yaw: -0.4 },
    hill: { x: 30, z: 10, yaw: 1.8 },
  };
  return { heightfield, boulders, trunks, spots };
}
