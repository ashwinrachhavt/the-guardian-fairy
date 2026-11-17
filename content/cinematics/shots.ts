/**
 * Level 1 (in-engine) shot records (SHOT_BIBLE). Data only: the engine's ShotPlayer runs them live, and
 * `pnpm capture-shot <id>` records them.
 */
import type { CinematicShot } from '@/engine/cinematics/ShotPlayer';
import { TRAIL } from '@/engine/world/valley/layout';

const [startX, startZ] = TRAIL[0]!;
const [nextX, nextZ] = TRAIL[1]!;
const along = (metres: number) => {
  const len = Math.hypot(nextX - startX, nextZ - startZ);
  return { x: startX + ((nextX - startX) / len) * metres, z: startZ + ((nextZ - startZ) / len) * metres };
};

export const SHOTS: Record<string, CinematicShot> = {
  // R3: Sage arrives at the trailhead; the film becomes the game with no cut
  R3: {
    id: 'R3',
    durationSeconds: 9,
    tod: 'morning',
    look: 'illusion',
    outfit: 'forest',
    actor: { from: along(0), walkTo: along(9), startDelaySeconds: 1.2 },
    camera: {
      from: { position: [along(-2.5).x + 2.6, 0.7, along(-2.5).z], target: [along(4).x, 1.3, along(4).z] },
      to: 'gameplay',
    },
    handoff: 'gameplay',
  },
};
