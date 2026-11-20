/**
 * The powers' sounds as data, in the bookstore foley's shape (shopCues.ts), so they can be checked without a speaker.
 * Every one is soft: a power is felt more than heard.
 */
import type { ShopPart } from './shopCues';

export type PowerCue = 'listenIn' | 'cast' | 'glass' | 'water' | 'land' | 'earned';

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
};
