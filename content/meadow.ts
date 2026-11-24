/**
 * The third trial as a hunt (author, 2026-11-23: the animals were all in one place, so there was nothing to find).
 * Only the deer kept to the meadow; the others wandered when their voices went. Every line here is a DRAFT by Claude
 * for the author to approve or rewrite. The places are the ones the valley map names.
 */
import type { Animal } from '@/game/puzzle/voices';

export const MEADOW_HUNT = {
  status: 'approved' as const,
  /** said as a voice comes into her hands: whose it is, and where that one went */
  where: {
    deer: 'This is the deer’s voice. The deer never left the meadow.',
    frog: 'This is a frog’s voice. The frog went looking for still water: the wide pool beside the Glass Grove.',
    raven: 'This is a raven’s voice. The raven flew back down the valley, to the lone rock at the River Bend.',
    hummingbird: 'This is a hummingbird’s voice. It stopped at the laurel by the Ford, where the trail crosses the creek.',
  } satisfies Record<Animal, string>,
  /** every voice is its own again and she is away from the meadow */
  home: 'Every voice is its own again, and they are going home. Follow them back to the meadow.',
};
