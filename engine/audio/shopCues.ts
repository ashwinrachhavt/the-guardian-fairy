/**
 * The bookstore's small foley as data (DESIGN_SYSTEM §9): a handful of soft parts per cue, so the sounds can be
 * checked without a speaker. Ambience.shop() turns the parts into WebAudio nodes. Levels stay far below the footsteps'
 * loudest peak so a cue never startles.
 */
export type ShopCue = 'pickup' | 'slide' | 'sign' | 'switch' | 'lights' | 'refuse';

export type ShopPart =
  /** a burst of noise through one filter, fading out; `toHz` sweeps the filter */
  | { kind: 'noise'; at: number; seconds: number; filter: BiquadFilterType; hz: number; toHz?: number; q: number; level: number }
  /** a short pitched knock or click */
  | { kind: 'tone'; at: number; seconds: number; wave: OscillatorType; hz: number; toHz: number; level: number };

const click = (at: number, level: number): ShopPart[] => [
  { kind: 'noise', at, seconds: 0.02, filter: 'highpass', hz: 2800, q: 0.7, level },
  { kind: 'tone', at: at + 0.004, seconds: 0.05, wave: 'triangle', hz: 240, toHz: 150, level: level * 0.7 },
];
const clack = (at: number, level: number): ShopPart[] => [
  { kind: 'noise', at, seconds: 0.05, filter: 'bandpass', hz: 1500, q: 1.2, level },
  { kind: 'tone', at, seconds: 0.09, wave: 'triangle', hz: 520, toHz: 300, level: level * 0.8 },
];

export const SHOP_CUES: Record<ShopCue, ShopPart[]> = {
  // cloth and paper lifting off the cart, then a small wooden touch
  pickup: [
    { kind: 'noise', at: 0, seconds: 0.16, filter: 'bandpass', hz: 1600, toHz: 2400, q: 0.9, level: 0.05 },
    { kind: 'tone', at: 0.12, seconds: 0.07, wave: 'sine', hz: 170, toHz: 120, level: 0.035 },
  ],
  // a spine sliding along the shelf, ending in a soft thud against the back panel
  slide: [
    { kind: 'noise', at: 0, seconds: 0.34, filter: 'bandpass', hz: 1100, toHz: 600, q: 0.8, level: 0.06 },
    { kind: 'tone', at: 0.3, seconds: 0.1, wave: 'sine', hz: 140, toHz: 95, level: 0.07 },
  ],
  // the sign knocks on the door, swings, and knocks again
  sign: [
    ...clack(0, 0.07),
    { kind: 'noise', at: 0.1, seconds: 0.5, filter: 'bandpass', hz: 3200, q: 4, level: 0.012 },
    ...clack(0.2, 0.05),
    ...clack(0.38, 0.025),
  ],
  switch: click(0, 0.1),
  // the wall switch is heavier, and the ceiling lamps tick as they cool
  // not yet: two soft, low knocks, the second fainter, like a stone turned over in the palm (the forest's gentle no)
  refuse: [
    { kind: 'tone', at: 0, seconds: 0.14, wave: 'sine', hz: 196, toHz: 165, level: 0.05 },
    { kind: 'noise', at: 0, seconds: 0.05, filter: 'bandpass', hz: 900, q: 1.1, level: 0.02 },
    { kind: 'tone', at: 0.17, seconds: 0.16, wave: 'sine', hz: 175, toHz: 147, level: 0.035 },
  ],
  lights: [...click(0, 0.12), { kind: 'tone', at: 0.03, seconds: 0.12, wave: 'sine', hz: 110, toHz: 80, level: 0.05 }, ...click(0.45, 0.02), ...click(0.8, 0.015)],
};
