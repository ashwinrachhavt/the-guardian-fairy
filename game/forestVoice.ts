/** Builds the forest's AI request and filters its reply (specs/AI_FOREST_VOICE.md). Pure: no network here. */
import { DEN_ECHO_FALLBACK, FOREST_FALLBACK, FOREST_SYSTEM_PROMPT, type ForestSite } from '@/content/forest';
import { echoPhrase } from './echo';

const STAGE: Record<ForestSite, number> = { river: 0.15, den: 0.85 };
/** words the forest never says (AI_FOREST_VOICE.md post-filter) */
export const BANNED = /grandmother|grandma|granny|nana|died|death|dead|illness|sick|hospital|schizo|diagnos|i am your/i;
const MAX_CHARS = 320;
const MAX_SENTENCES = 3;

export type ChatMessage = { role: 'system' | 'user'; content: string };

/** `river` is what she gave the river earlier; at the den the forest lets one image of it return */
export function forestMessages(site: ForestSite, memory: string, sense: string | null, river: string | null = null): ChatMessage[] {
  const echo = river?.trim() ? ` This morning she gave the river these words: ${river.trim()}. Let one image from them come back, changed into forest terms, as you speak to him.` : '';
  const user =
    site === 'river'
      ? `She remembers (${sense ?? 'a memory'}): ${memory}`
      : `She tells the keeper about someone who loved her: ${memory}. Speak to the keeper on her behalf, so he remembers being loved.${echo}`;
  return [
    { role: 'system', content: FOREST_SYSTEM_PROMPT.replace('{stage}', String(STAGE[site])) },
    { role: 'user', content: user },
  ];
}

/** the cleaned reply, or null when it must be replaced by the fallback line */
export function filterReply(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const clean = raw.replace(/["“”*_#`]/g, '').replace(/\s+/g, ' ').trim();
  if (!clean || BANNED.test(clean)) return null;
  const sentences = clean.match(/[^.!?…]+(?:[.!?…]+|$)/g) ?? [clean];
  const kept = sentences.slice(0, MAX_SENTENCES).join('').trim();
  return kept.length > MAX_CHARS ? null : kept;
}

/** the line used whenever the AI cannot answer: at the den it carries a few of her river words when it can */
export function fallbackLine(site: ForestSite, river: string | null = null): string {
  const echo = site === 'den' && river ? echoPhrase(river) : null;
  return echo ? DEN_ECHO_FALLBACK.template.replace('{echo}', echo) : FOREST_FALLBACK[site];
}
