/** Story state: the single source of truth for where the player is in the tale (TECH_SPEC §4). No three.js here. */
export const SAVE_VERSION = 2;

export type Chapter = 'bookstore' | 'river' | 'grove' | 'meadow' | 'keeper' | 'dawn' | 'end';
/** Chapter 4: follow the trail, reach the den, offer the second memory */
export type KeeperBeat = 'tracking' | 'atDen' | 'offering' | 'releasing';
export const CLUE_COUNT = 7;
/** Chapter 1 beats, in order */
export const RIVER_BEATS = ['arriving', 'hollowRevealed', 'offering', 'healing', 'transformed'] as const;
export type RiverBeat = (typeof RIVER_BEATS)[number];

import { type Animal, type VoicePuzzle } from '../puzzle/voices';

export type Sense = 'sound' | 'carried' | 'warmth';
export type Memory = { site: 'river' | 'den'; sense: Sense | null; text: string; reply: string; at: string };

export type StoryState = {
  saveVersion: typeof SAVE_VERSION;
  chapter: Chapter;
  /** the bookstore: which returned books (0..2) are back on their shelves */
  booksShelved: number[];
  /** the beat inside the current chapter; only Chapter 1 is modelled so far */
  riverBeat: RiverBeat;
  outfit: 'forest' | 'fairy';
  /** Chapter 2: which of Granny's note pages have been found (0..4) */
  pagesFound: number[];
  /** Chapter 3: the animals' voices; null until the meadow chapter begins */
  voices: VoicePuzzle | null;
  /** Chapter 4: clues found so far, in order (0..CLUE_COUNT) */
  clues: number;
  keeperBeat: KeeperBeat;
  /** Dawn: Granny has spoken */
  blessed: boolean;
  memories: Memory[];
};

/** a new story starts in the bookstore; 'forest' skips straight to the trailhead (tests, captures) */
export const initialState = (start: 'bookstore' | 'forest' = 'bookstore'): StoryState => ({
  saveVersion: SAVE_VERSION,
  chapter: start === 'bookstore' ? 'bookstore' : 'river',
  booksShelved: [],
  riverBeat: 'arriving',
  outfit: 'forest',
  pagesFound: [],
  voices: null,
  clues: 0,
  keeperBeat: 'tracking',
  blessed: false,
  memories: [],
});

export const RETURN_COUNT = 3;

export type StoryEvent =
  | { type: 'BOOK_SHELVED'; book: number }
  | { type: 'GRANNY_BOOK_FOUND' }
  | { type: 'ILLUSION_BROKEN' }
  | { type: 'JOURNAL_OPENED' }
  | { type: 'JOURNAL_CLOSED' }
  | { type: 'RIVER_MEMORY_OFFERED'; memory: Memory }
  | { type: 'RIVER_HEALED' }
  | { type: 'TRANSFORMED' }
  | { type: 'PAGE_FOUND'; page: number }
  | { type: 'GROVE_HEALED' }
  | { type: 'ANIMAL_MET'; animal: Animal }
  | { type: 'MEADOW_HEALED' }
  | { type: 'CLUE_FOUND'; clue: number }
  | { type: 'DEN_JOURNAL_OPENED' }
  | { type: 'DEN_JOURNAL_CLOSED' }
  | { type: 'DEN_MEMORY_OFFERED'; memory: Memory }
  | { type: 'MEMORIES_RELEASED' }
  | { type: 'GRANNY_BLESSED' }
  | { type: 'STORY_ENDED' };

export const NOTE_PAGE_COUNT = 5;
