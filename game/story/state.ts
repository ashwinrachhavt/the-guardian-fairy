/** Story state: the single source of truth for where the player is in the tale (TECH_SPEC §4). No three.js here. */
export const SAVE_VERSION = 1;

export type Chapter = 'river' | 'grove' | 'meadow' | 'keeper' | 'dawn';
/** Chapter 1 beats, in order */
export const RIVER_BEATS = ['arriving', 'hollowRevealed', 'offering', 'healing', 'transformed'] as const;
export type RiverBeat = (typeof RIVER_BEATS)[number];

import { type Animal, type VoicePuzzle } from '../puzzle/voices';

export type Sense = 'sound' | 'carried' | 'warmth';
export type Memory = { site: 'river' | 'den'; sense: Sense | null; text: string; reply: string; at: string };

export type StoryState = {
  saveVersion: typeof SAVE_VERSION;
  chapter: Chapter;
  /** the beat inside the current chapter; only Chapter 1 is modelled so far */
  riverBeat: RiverBeat;
  outfit: 'forest' | 'fairy';
  /** Chapter 2: which of Granny's note pages have been found (0..4) */
  pagesFound: number[];
  /** Chapter 3: the animals' voices; null until the meadow chapter begins */
  voices: VoicePuzzle | null;
  memories: Memory[];
};

export const initialState = (): StoryState => ({
  saveVersion: SAVE_VERSION,
  chapter: 'river',
  riverBeat: 'arriving',
  outfit: 'forest',
  pagesFound: [],
  voices: null,
  memories: [],
});

export type StoryEvent =
  | { type: 'ILLUSION_BROKEN' }
  | { type: 'JOURNAL_OPENED' }
  | { type: 'JOURNAL_CLOSED' }
  | { type: 'RIVER_MEMORY_OFFERED'; memory: Memory }
  | { type: 'RIVER_HEALED' }
  | { type: 'TRANSFORMED' }
  | { type: 'PAGE_FOUND'; page: number }
  | { type: 'GROVE_HEALED' }
  | { type: 'ANIMAL_MET'; animal: Animal }
  | { type: 'MEADOW_HEALED' };

export const NOTE_PAGE_COUNT = 5;
