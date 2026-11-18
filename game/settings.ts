/** Player settings, kept in the browser. Unknown or broken values fall back to the defaults. */
export type Settings = { volume: number; sensitivity: number; tier: 'auto' | 'low' | 'medium' | 'high';
  /** show where to go next: the line at the top, the waypoint on the compass and the map, the embers at the place */
  guidance: boolean;
};
export const DEFAULT_SETTINGS: Settings = { volume: 0.8, sensitivity: 1, tier: 'auto', guidance: true };
const KEY = 'sage.settings';
type Store = Pick<Storage, 'getItem' | 'setItem'>;
const clamp = (v: unknown, lo: number, hi: number, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback);

export function loadSettings(store: Store): Settings {
  try {
    const raw = JSON.parse(store.getItem(KEY) ?? '{}') as Partial<Settings>;
    return {
      volume: clamp(raw.volume, 0, 1, DEFAULT_SETTINGS.volume),
      sensitivity: clamp(raw.sensitivity, 0.3, 2.5, DEFAULT_SETTINGS.sensitivity),
      tier: raw.tier === 'low' || raw.tier === 'medium' || raw.tier === 'high' ? raw.tier : 'auto',
      guidance: raw.guidance !== false,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(store: Store, settings: Settings) {
  try {
    store.setItem(KEY, JSON.stringify(settings));
  } catch {
    // storage blocked: settings last for this visit only
  }
}
