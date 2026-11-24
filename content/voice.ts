/**
 * The forest's spoken voice (author, 2026-11-23: "the forest spirit never greets Sage and there are never any
 * voiceovers"). Only the forest's fixed lines are spoken; what it answers to her own writing is made live and stays
 * text. Granny has no voice here: her words are the author's and are shown, not spoken (DECISIONS S14).
 */
import { FOREST_ASKS, FOREST_FALLBACK } from './forest';
import { MEADOW_HUNT } from './meadow';
import { GROVE_RIDDLES, RIVER_VERSE, TRIALS } from './trials';
import { VOICE_FILES } from './voice.manifest';

/** what the forest says as she first walks in under the trees. DRAFT by Claude: the author approves or rewrites it */
export const FOREST_GREETING = {
  status: 'approved' as const,
  text: 'Sage... you came. We have been calling you for a long time. Walk with us, down to the water.',
  seconds: 11,
};

export type VoiceLine = { id: string; text: string };

/** every line the forest can speak aloud; a line is only spoken once its file is in the manifest */
export const VOICE_LINES: readonly VoiceLine[] = [
  { id: 'greeting', text: FOREST_GREETING.text },
  { id: 'river-verse-ask', text: RIVER_VERSE.ask },
  { id: 'river-ask', text: FOREST_ASKS.river },
  { id: 'river-reply', text: FOREST_FALLBACK.river },
  ...GROVE_RIDDLES.flatMap((riddle, i) => [
    { id: `riddle-${i}`, text: riddle.ask },
    { id: `riddle-${i}-where`, text: riddle.where },
  ]),
  ...Object.entries(MEADOW_HUNT.where).map(([animal, text]) => ({ id: `voice-of-${animal}`, text })),
  { id: 'meadow-home', text: MEADOW_HUNT.home },
  { id: 'chosen', text: TRIALS.chosen },
  { id: 'den-ask', text: FOREST_ASKS.den },
  { id: 'den-reply', text: FOREST_FALLBACK.den },
];

/**
 * The recording for a line as it is shown, or null. Matched by the words themselves, so a line that is reworded
 * falls silent instead of speaking the old words; the longest match wins when one line sits inside another.
 */
export function voiceFor(shown: string, files: Readonly<Record<string, string>> = VOICE_FILES): string | null {
  let best: VoiceLine | null = null;
  for (const line of VOICE_LINES) {
    if (files[line.id] === undefined || !shown.includes(line.text)) continue;
    if (!best || line.text.length > best.text.length) best = line;
  }
  return best ? (files[best.id] ?? null) : null;
}
