/**
 * The image from her river memory that the forest gives back at the den (DECISIONS E13). Pure.
 * Prefers a whole noun phrase that runs to the end of its clause ("the cold creek behind her house"), skips anything
 * the forest may not say, and otherwise takes a short clause of her own.
 */
import { BANNED } from './forestVoice';

const DETERMINERS = new Set(['the', 'a', 'an', 'her', 'his', 'my', 'our', 'their', 'its']);
const MIN_WORDS = 2;
const MAX_WORDS = 7;

const allowed = (words: string[]) => words.length >= MIN_WORDS && words.length <= MAX_WORDS && !BANNED.test(words.join(' '));
const asEcho = (words: string[]) => {
  const phrase = words.join(' ');
  return words[0] === 'I' ? phrase : phrase.charAt(0).toLowerCase() + phrase.slice(1);
};

export function echoPhrase(memory: string): string | null {
  const clauses = memory
    .split(/[.,;:!?—–\n]+/)
    .map((c) => c.trim().split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)))
    .filter((words) => words.length);
  let best: string[] | null = null;
  for (const words of clauses) {
    words.forEach((word, j) => {
      const run = words.slice(j);
      if (DETERMINERS.has(word.toLowerCase()) && allowed(run) && run.length > (best?.length ?? 0)) best = run;
    });
  }
  if (best) return asEcho(best);
  const short = clauses.find(allowed);
  return short ? asEcho(short) : null;
}
