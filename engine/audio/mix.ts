/** Pure ambience mixing rules (DESIGN_SYSTEM §9): what the listener should hear, from where she stands. */
export type Surroundings = {
  /** metres to the creek centreline and to the falls */
  creekDistance: number;
  fallsDistance: number;
  /** 0..1 running water where she stands */
  flow: number;
  /** 0..1 hollow where she stands */
  hollow: number;
  night: boolean;
  /** 0..1 how far she is listening (hold Q): the world goes quiet so she can hear what it remembers */
  listen?: number;
};
/** how much of the ambience Listen takes away at full strength, and how far it closes the filter */
const LISTEN_DUCK = 0.65;

export type AmbienceLevels = { creek: number; falls: number; wind: number; birds: number; insects: number; lowpassHz: number };

const falloff = (distance: number, full: number, silent: number) => Math.min(1, Math.max(0, (silent - distance) / (silent - full)));

export function ambienceLevels(s: Surroundings): AmbienceLevels {
  const alive = 1 - s.hollow;
  const hush = 1 - LISTEN_DUCK * Math.min(1, Math.max(0, s.listen ?? 0));
  return {
    creek: falloff(s.creekDistance, 2, 38) ** 2 * s.flow * 0.5 * hush,
    falls: falloff(s.fallsDistance, 6, 90) ** 2 * s.flow * 0.7 * hush,
    // wind never stops; in the Hollow it is nearly all that is left
    wind: (0.1 + s.hollow * 0.06) * hush,
    birds: s.night ? 0 : alive * 0.5 * hush,
    insects: s.night ? alive * 0.25 * hush : 0,
    // the Hollow muffles the world to about 800 Hz; healing opens the filter, and listening closes it a little
    lowpassHz: (800 + alive * alive * 17200) * (0.5 + 0.5 * hush),
  };
}
