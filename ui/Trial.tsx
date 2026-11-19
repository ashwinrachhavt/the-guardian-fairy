'use client';

import { useMemo, useState } from 'react';
import { GROVE_RIDDLES, RIDDLE_TEXT, RIVER_VERSE } from '@/content/trials';
import { shuffledChoices } from '@/game/trials';
import styles from './Trial.module.css';

/**
 * The first trial: the river's song as it stands. Each word-stone she sets on its stepping stone fills its gap here;
 * the word just set arrives in ember. Nothing to press: the playing happens in the world.
 */
export function VerseLines({ placed, latest }: { placed: readonly number[]; latest: number }) {
  let gap = 0;
  return (
    <section className={`${styles.verse} ${styles.standing} ${placed.length === RIVER_VERSE.answers.length ? styles.whole : ''}`} role="status" aria-label="The river's verse">
      {RIVER_VERSE.lines.map((line) => (
        <p key={line}>
          {line.split('___').flatMap((text, part, parts) => {
            if (part === parts.length - 1) return [text];
            const index = gap++;
            const set = placed.includes(index);
            return [
              text,
              <span key={index} className={`${styles.gap} ${set ? styles.filled : ''} ${index === latest ? styles.arriving : ''}`}>
                {set ? RIVER_VERSE.answers[index] : ' '}
              </span>,
            ];
          })}
        </p>
      ))}
    </section>
  );
}

/** The second trial: one riddle from a glass tree, four leaves to answer with. A wrong leaf falls away. */
export function RiddleCard({ page, onDone }: { page: number; onDone: (answered: boolean) => void }) {
  const riddle = GROVE_RIDDLES[page % GROVE_RIDDLES.length]!;
  const choices = useMemo(() => shuffledChoices(riddle.answer, riddle.others, page + 1), [riddle, page]);
  const [fallen, setFallen] = useState<string[]>([]);
  const [answered, setAnswered] = useState(false);
  const choose = (choice: string) => {
    if (answered) return;
    if (choice !== riddle.answer) return setFallen((f) => [...f, choice]);
    setAnswered(true);
    window.setTimeout(() => onDone(true), 1300);
  };
  return (
    <div className={styles.veil} role="dialog" aria-modal="true" aria-label="A riddle">
      <section className={`${styles.sheet} ${styles.riddle} ${answered ? styles.mended : ''}`}>
        <p className={styles.ask}>{RIDDLE_TEXT.heading}</p>
        <p className={styles.question}>{riddle.ask}</p>
        <div className={styles.pool}>
          {choices.map((choice) => (
            <button key={choice} type="button" className={`${styles.word} ${answered && choice === riddle.answer ? styles.right : ''}`} disabled={fallen.includes(choice) || (answered && choice !== riddle.answer)} onClick={() => choose(choice)}>
              {choice}
            </button>
          ))}
        </div>
        <p className={styles.note} role="status">
          {fallen.length && !answered ? RIDDLE_TEXT.wrong : ' '}
        </p>
        {!answered && (
          <button type="button" className={styles.leave} onClick={() => onDone(false)}>
            {RIDDLE_TEXT.leave}
          </button>
        )}
      </section>
    </div>
  );
}
