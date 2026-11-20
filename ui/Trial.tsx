'use client';

import { RIVER_VERSE } from '@/content/trials';
import { nextWordStone } from '@/game/story/reducer';
import styles from './Trial.module.css';

/**
 * The first trial: the river's song as it stands. Each word-stone she sets on its stepping stone fills its gap here;
 * the word just set arrives in ember, and the gap the next word fills glows. Nothing to press: the playing happens in
 * the world. `held` keeps it up while she carries a word; otherwise it fades after a few seconds.
 */
export function VerseLines({ placed, latest, held }: { placed: readonly number[]; latest: number | null; held: boolean }) {
  const waiting = nextWordStone(placed);
  let gap = 0;
  return (
    <section className={`${styles.verse} ${styles.standing} ${held ? styles.held : styles.fading} ${placed.length === RIVER_VERSE.answers.length ? styles.whole : ''}`} role="status" aria-label="The river's verse">
      {RIVER_VERSE.lines.map((line) => (
        <p key={line}>
          {line.split('___').flatMap((text, part, parts) => {
            if (part === parts.length - 1) return [text];
            const index = gap++;
            const set = placed.includes(index);
            return [
              text,
              <span key={index} className={`${styles.gap} ${set ? styles.filled : ''} ${index === latest ? styles.arriving : ''} ${!set && index === waiting ? styles.waiting : ''}`}>
                {set ? RIVER_VERSE.answers[index] : ' '}
              </span>,
            ];
          })}
        </p>
      ))}
    </section>
  );
}
