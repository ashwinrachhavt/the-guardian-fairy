/** How far each healing reaches (m). The Director tweens the world to these; the map draws the same rings. */
import { SITES } from '@/engine/world/valley/layout';

/** a radius that covers the whole valley from anywhere in it */
export const HEALED = 600;
/** the first healing: the bend and its banks, not yet the grove */
export const RIVER_HEAL_RADIUS = 46;
/** each page thaws the trees around it */
export const PAGE_HEAL_RADIUS = 15;
export const GROVE_HEAL_RADIUS = SITES.glassGrove.radius + 30;
export const MEADOW_HEAL_RADIUS = SITES.meadow.radius + 40;
