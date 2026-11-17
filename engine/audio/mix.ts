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
};

export type AmbienceLevels = { creek: number; falls: number; wind: number; birds: number; insects: number; lowpassHz: number };

const falloff = (distance: number, full: number, silent: number) => Math.min(1, Math.max(0, (silent - distance) / (silent - full)));

export function ambienceLevels(s: Surroundings): AmbienceLevels {
  const alive = 1 - s.hollow;
  return {
    creek: falloff(s.creekDistance, 2, 38) ** 2 * s.flow * 0.5,
    falls: falloff(s.fallsDistance, 6, 90) ** 2 * s.flow * 0.7,
    // wind never stops; in the Hollow it is nearly all that is left
    wind: 0.1 + s.hollow * 0.06,
    birds: s.night ? 0 : alive * 0.5,
    insects: s.night ? alive * 0.25 : 0,
    // the Hollow muffles the world to about 800 Hz; healing opens the filter
    lowpassHz: 800 + alive * alive * 17200,
  };
}
