/**
 * Shared by the harnesses that walk the two hunts: where she stands to send a voice to each wandered animal (a few
 * steps off on open ground, not in the frog's pool or the hummingbird's laurel), and the side a hiding place is
 * looked at from.
 */
import { ANIMALS_WANDERED, TRAIL } from '../../engine/world/valley/layout';

export type WanderedAnimal = keyof typeof ANIMALS_WANDERED;
const STEP_OFF: Record<WanderedAnimal, readonly [number, number]> = { deer: [3, 3], frog: [3.6, 0.6], raven: [3.2, -3], hummingbird: [-3.2, 1.6] };

export function standOff(animal: WanderedAnimal): { x: number; z: number } {
  const at = ANIMALS_WANDERED[animal];
  return { x: at.x + STEP_OFF[animal][0], z: at.z + STEP_OFF[animal][1] };
}

/** the unit vector from a place toward the nearest point of the trail: the side she comes to it from */
export function towardTrail(at: { x: number; z: number }): [number, number] {
  let best: [number, number] = [1, 0];
  let bestDistance = Infinity;
  for (let i = 0; i < TRAIL.length - 1; i++) {
    const [ax, az] = TRAIL[i]!;
    const [bx, bz] = TRAIL[i + 1]!;
    const t = Math.max(0, Math.min(1, ((at.x - ax) * (bx - ax) + (at.z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
    const [dx, dz] = [ax + (bx - ax) * t - at.x, az + (bz - az) * t - at.z];
    const d = Math.hypot(dx, dz);
    if (d < bestDistance && d > 1e-6) [best, bestDistance] = [[dx / d, dz / d], d];
  }
  return best;
}
