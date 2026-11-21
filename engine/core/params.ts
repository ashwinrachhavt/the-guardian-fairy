export const TIERS = ['low', 'medium', 'high'] as const;
export type Tier = (typeof TIERS)[number];

/** 'shop' is the bookstore's interior light: low sun through the windows, warm lamps; 'shopDusk' is the same room at blue hour, lamps out */
export const TIMES_OF_DAY = ['morning', 'overcast', 'golden', 'dusk', 'night', 'dawn', 'shop', 'shopDusk'] as const;
export type TimeOfDay = (typeof TIMES_OF_DAY)[number];

export type Params = {
  scene: 'testfield';
  spot: string | null;
  /** play this shot id on start */
  shot: string | null;
  /** forest state for captures: illusion (default), hollow, restored */
  look: 'illusion' | 'hollow' | 'restored';
  tod: TimeOfDay;
  tier: Tier | null;
  /** ?knobs=name:value,...: replaces some of the tier's quality knobs (measuring) */
  knobs: string | null;
  forceWebGL: boolean;
  freeze: boolean;
  hud: boolean;
  debug: boolean;
  /** automated capture: no pointer lock, deterministic start */
  test: boolean;
  /** ?powers=all: every power usable whatever the story has given (testing) */
  allPowers: boolean;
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
    shot: get('shot'),
    look: oneOf(get('look'), ['illusion', 'hollow', 'restored'] as const) ?? 'illusion',
    tod: oneOf(get('tod'), TIMES_OF_DAY) ?? 'morning',
    tier: oneOf(get('tier'), TIERS),
    knobs: get('knobs'),
    forceWebGL: get('webgl') === '1',
    freeze: get('freeze') === '1',
    hud: get('hud') !== '0',
    debug: honored,
    test: get('test') === '1',
    allPowers: get('powers') === 'all',
  };
}
