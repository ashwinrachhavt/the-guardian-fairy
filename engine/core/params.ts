export const TIERS = ['low', 'medium', 'high'] as const;
export type Tier = (typeof TIERS)[number];

export const TIMES_OF_DAY = ['morning', 'overcast', 'golden', 'dusk', 'night', 'dawn'] as const;
export type TimeOfDay = (typeof TIMES_OF_DAY)[number];

export type Params = {
  scene: 'testfield';
  spot: string | null;
  tod: TimeOfDay;
  tier: Tier | null;
  forceWebGL: boolean;
  freeze: boolean;
  hud: boolean;
  debug: boolean;
  /** automated capture: no pointer lock, deterministic start */
  test: boolean;
};

function oneOf<T extends string>(value: string | null, options: readonly T[]): T | null {
  return value !== null && (options as readonly string[]).includes(value) ? (value as T) : null;
}

/** URL test switches (CODING_GUIDELINES §2). Production ignores all of them unless ?debug=1. */
export function readParams(search: string, production: boolean): Params {
  const q = new URLSearchParams(search);
  const debug = q.get('debug') === '1';
  const honored = !production || debug;
  const get = (k: string) => (honored ? q.get(k) : null);
  return {
    scene: 'testfield',
    spot: get('spot'),
    tod: oneOf(get('tod'), TIMES_OF_DAY) ?? 'morning',
    tier: oneOf(get('tier'), TIERS),
    forceWebGL: get('webgl') === '1',
    freeze: get('freeze') === '1',
    hud: get('hud') !== '0',
    debug: honored,
    test: get('test') === '1',
  };
}
