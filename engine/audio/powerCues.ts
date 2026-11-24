/**
 * The powers' sounds as data, in the bookstore foley's shape (shopCues.ts), so they can be checked without a speaker.
 * Every one is soft: a power is felt more than heard.
 */
import type { ShopPart } from './shopCues';

export type PowerCue = 'listenIn' | 'cast' | 'boltCast' | 'boltHit' | 'glass' | 'water' | 'land' | 'earned' | 'found' | 'stoneSet' | 'ringOpens' | 'cairnLit';

/** a struck bell: a fundamental with two quiet inharmonic partials, ringing out */
const bell = (at: number, hz: number, seconds: number, level: number): ShopPart[] => [
  { kind: 'tone', at, seconds, wave: 'sine', hz, toHz: hz * 0.995, level },
  { kind: 'tone', at, seconds: seconds * 0.6, wave: 'sine', hz: hz * 2.76, toHz: hz * 2.75, level: level * 0.35 },
  { kind: 'tone', at, seconds: seconds * 0.35, wave: 'sine', hz: hz * 5.4, toHz: hz * 5.38, level: level * 0.12 },
];

export const POWER_CUES: Record<PowerCue, ShopPart[]> = {
  // a held breath: air swelling low, and a high shimmer under it
  listenIn: [
    { kind: 'noise', at: 0, seconds: 0.9, filter: 'bandpass', hz: 500, toHz: 260, q: 0.7, level: 0.04 },
    { kind: 'tone', at: 0.05, seconds: 1.1, wave: 'sine', hz: 1568, toHz: 1560, level: 0.012 },
  ],
  // the orb leaves her hand: a soft rising whoosh with a spark in it
  cast: [
    { kind: 'noise', at: 0, seconds: 0.32, filter: 'bandpass', hz: 700, toHz: 2200, q: 1.1, level: 0.05 },
    { kind: 'tone', at: 0.02, seconds: 0.25, wave: 'sine', hz: 880, toHz: 1320, level: 0.02 },
  ],
  // a bolt leaves the staff: a quick bright zip falling away from her, with one small high spark on top
  boltCast: [
    { kind: 'noise', at: 0, seconds: 0.13, filter: 'bandpass', hz: 1400, toHz: 5200, q: 1.6, level: 0.05 },
    { kind: 'tone', at: 0, seconds: 0.16, wave: 'sine', hz: 1760, toHz: 620, level: 0.03 },
    { kind: 'tone', at: 0.01, seconds: 0.22, wave: 'sine', hz: 2637, toHz: 2630, level: 0.012 },
  ],
  // and meets something: a dry crack, a low knock under it, and a short ring left behind
  boltHit: [
    { kind: 'noise', at: 0, seconds: 0.08, filter: 'bandpass', hz: 2600, toHz: 700, q: 1.2, level: 0.055 },
    { kind: 'tone', at: 0, seconds: 0.18, wave: 'sine', hz: 196, toHz: 104, level: 0.04 },
    ...bell(0.015, 1480, 0.5, 0.018),
  ],
  // glass struck by light rings clear and long
  glass: [...bell(0, 1760, 1.6, 0.05), ...bell(0.07, 2349, 1.2, 0.025)],
  // a drop into still water
  water: [
    { kind: 'tone', at: 0, seconds: 0.14, wave: 'sine', hz: 600, toHz: 1500, level: 0.05 },
    { kind: 'noise', at: 0.02, seconds: 0.4, filter: 'highpass', hz: 3500, q: 0.6, level: 0.015 },
  ],
  // it settles on leaf litter or bark
  land: [
    { kind: 'noise', at: 0, seconds: 0.18, filter: 'lowpass', hz: 900, toHz: 300, q: 0.7, level: 0.05 },
    { kind: 'tone', at: 0, seconds: 0.5, wave: 'sine', hz: 1175, toHz: 1170, level: 0.012 },
  ],
  // a gift from the forest: three bells rising, the first two the chickadee's whole tone turned upward
  earned: [...bell(0, 1175, 2.2, 0.035), ...bell(0.28, 1319, 2.2, 0.032), ...bell(0.62, 1760, 2.8, 0.035)],
  // free roam (DECISIONS E23): a find is two small bells, the second a fourth above, like something remembered
  found: [...bell(0, 1568, 1.3, 0.03), ...bell(0.13, 2093, 1.6, 0.026)],
  // a cairn stone settling on the one below: a dry knock with a little ring in it
  stoneSet: [
    { kind: 'noise', at: 0, seconds: 0.09, filter: 'bandpass', hz: 1400, toHz: 900, q: 1.4, level: 0.05 },
    { kind: 'tone', at: 0, seconds: 0.35, wave: 'sine', hz: 523, toHz: 520, level: 0.018 },
  ],
  // the fairy ring opening: bells rising around the circle, ending on the chickadee's whole tone turned upward
  ringOpens: [
    ...bell(0, 1047, 2.4, 0.026),
    ...bell(0.45, 1175, 2.4, 0.026),
    ...bell(0.9, 1319, 2.4, 0.028),
    ...bell(1.35, 1568, 2.6, 0.028),
    ...bell(1.8, 1760, 3.2, 0.03),
    ...bell(2.4, 1976, 3.4, 0.026),
    ...bell(2.6, 2093, 4.2, 0.03),
  ],
  // the cairn lit from within: a low warm chord that swells and rings out long
  cairnLit: [
    { kind: 'tone', at: 0, seconds: 4.5, wave: 'sine', hz: 196, toHz: 196, level: 0.03 },
    { kind: 'tone', at: 0.2, seconds: 4.3, wave: 'sine', hz: 294, toHz: 294, level: 0.022 },
    { kind: 'tone', at: 0.4, seconds: 4.1, wave: 'sine', hz: 392, toHz: 392, level: 0.02 },
    ...bell(0.6, 784, 3.6, 0.03),
    ...bell(1.1, 1175, 3.2, 0.022),
  ],
};
