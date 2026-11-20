/** Story state: the single source of truth for where the player is in the tale (TECH_SPEC §4). No three.js here. */
export const SAVE_VERSION = 7;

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
  /** the bookstore: the returned book (0..2) she is carrying, if any */
  bookInHand: number | null;
  /** the bookstore: which returned books (0..2) are back on their shelves */
  booksShelved: number[];
  /** the bookstore: closing-up tasks done so far */
  closing: ClosingTask[];
  /** the beat inside the current chapter; only Chapter 1 is modelled so far */
  riverBeat: RiverBeat;
  /** the arrival: the small things she stopped for on the way to the creek */
  joys: ArrivalJoy[];
  /** the first trial: the river's word-stone (0..4) she is carrying, if any */
  stoneInHand: number | null;
  /** the first trial: which word-stones (0..4) lie on their stepping stones, in the order she set them */
  stonesPlaced: number[];
  /** the first trial: every word is back in the river's verse (it is not asked twice) */
  verseMended: boolean;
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
  /** the forest's gifts, one for each trial passed (DECISIONS E20) */
  powers: Powers;
  /** free roam after the credits (DECISIONS E23) */
  wander: Wander;
};

/** the hidden things of free roam: each is an index 0..FIND_COUNT-1 into game/wanderFinds.ts */
export const FIND_COUNT = 20;
export type FindKind = 'mushroom' | 'stone';
export type Wander = {
  /** the story is over, so the valley is hers to wander */
  unlocked: boolean;
  /** she chose to keep wandering: a reload returns her to free roam */
  wandering: boolean;
  /** found, in the order she found them */
  mushrooms: number[];
  stones: number[];
};

/** a new story starts in the bookstore; 'forest' skips straight to the trailhead (tests, captures) */
export const initialState = (start: 'bookstore' | 'forest' = 'bookstore'): StoryState => ({
  saveVersion: SAVE_VERSION,
  chapter: start === 'bookstore' ? 'bookstore' : 'river',
  bookInHand: null,
  booksShelved: [],
  closing: [],
  riverBeat: 'arriving',
  joys: [],
  stoneInHand: null,
  stonesPlaced: [],
  verseMended: false,
  outfit: 'forest',
  pagesFound: [],
  voices: null,
  clues: 0,
  keeperBeat: 'tracking',
  blessed: false,
  memories: [],
  powers: { listen: false, orb: false, levitate: false },
  wander: { unlocked: false, wandering: false, mushrooms: [], stones: [] },
});

/** Listen after the river, the ember orb after the grove, levitation at the transformation (DECISIONS E20) */
export const POWERS = ['listen', 'orb', 'levitate'] as const;
export type Power = (typeof POWERS)[number];
export type Powers = Record<Power, boolean>;

/**
 * The arrival's small joys (DECISIONS E18), there only while the forest is still beautiful and never required: a
 * rhododendron bloom picked from a bush by the trail, and a look up into the tall trees.
 */
export const ARRIVAL_JOYS = ['bloom', 'canopy'] as const;
export type ArrivalJoy = (typeof ARRIVAL_JOYS)[number];

export const RETURN_COUNT = 3;
/** the river's verse has five lost words, each on a stone of its own */
export const WORD_STONE_COUNT = 5;
/** after the returns are away: the door sign, the reading lamp, the ceiling lights (in the order they are offered) */
export const CLOSING_TASKS = ['sign', 'readingLamp', 'lights'] as const;
export type ClosingTask = (typeof CLOSING_TASKS)[number];

export type StoryEvent =
  | { type: 'BOOK_TAKEN'; book: number }
  | { type: 'BOOK_SHELVED'; book: number }
  | { type: 'CLOSING_DONE'; task: ClosingTask }
  | { type: 'GRANNY_BOOK_FOUND' }
  | { type: 'JOY_FOUND'; joy: ArrivalJoy }
  | { type: 'ILLUSION_BROKEN' }
  | { type: 'WORD_STONE_LIFTED'; stone: number }
  | { type: 'WORD_STONE_PLACED'; stone: number }
  | { type: 'VERSE_MENDED' }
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
  | { type: 'POWER_EARNED'; power: Power }
  | { type: 'GRANNY_BLESSED' }
  | { type: 'STORY_ENDED' }
  | { type: 'WANDER_BEGAN' }
  | { type: 'MUSHROOM_FOUND'; mushroom: number }
  | { type: 'STONE_FOUND'; stone: number };

export const NOTE_PAGE_COUNT = 5;
