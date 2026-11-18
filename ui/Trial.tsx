'use client';

import { useMemo, useState } from 'react';
import { GROVE_RIDDLES, RIDDLE_TEXT, RIVER_VERSE } from '@/content/trials';
import { shuffledChoices, wrongGaps } from '@/game/trials';
import styles from './Trial.module.css';

/**
 * The first trial: the river's song with gaps in it and its lost words drifting below. A word goes into the first
 * empty gap; a filled gap gives its word back. When every gap is full the verse is checked: right, it is mended;
 * wrong, the misplaced words are marked and, after two tries, the first of them is set right for her.
 */
export function VersePuzzle({ onDone }: { onDone: (mended: boolean) => void }) {
  const answers = RIVER_VERSE.answers;
  const pool = useMemo(() => [...answers, ...RIVER_VERSE.strays].sort((a, b) => a.localeCompare(b)), [answers]);
  const [placed, setPlaced] = useState<(string | null)[]>(() => answers.map(() => null));
  const [wrong, setWrong] = useState<number[]>([]);
  const [tries, setTries] = useState(0);
  const [mended, setMended] = useState(false);

  const settle = (next: (string | null)[]) => {
    setPlaced(next);
    if (next.some((w) => w === null)) return setWrong([]);
    const misplaced = wrongGaps(next, answers);
    if (misplaced.length === 0) {
      setWrong([]);
      setMended(true);
      window.setTimeout(() => onDone(true), 1800);
      return;
    }
    setWrong(misplaced);
    setTries((t) => t + 1);
    // never stuck: after two tries the river gives one word back itself
    if (tries + 1 >= 2) {
      const first = misplaced[0]!;
      window.setTimeout(() => setPlaced((now) => now.map((w, i) => (i === first ? answers[i]! : w === answers[first] ? null : w))), 1200);
    }
  };
  const place = (word: string) => {
    const gap = placed.indexOf(null);
    if (gap >= 0 && !mended) settle(placed.map((w, i) => (i === gap ? word : w)));
  };
  const lift = (gap: number) => !mended && settle(placed.map((w, i) => (i === gap ? null : w)));

  let gap = 0;
  return (
    <div className={styles.veil} role="dialog" aria-modal="true" aria-label="The river's verse">
      <section className={`${styles.sheet} ${mended ? styles.mended : ''}`}>
        <p className={styles.ask}>{RIVER_VERSE.ask}</p>
        <div className={styles.verse}>
          {RIVER_VERSE.lines.map((line) => (
            <p key={line}>
              {line.split('___').flatMap((text, part, parts) => {
                if (part === parts.length - 1) return [text];
                const index = gap++;
                const word = placed[index];
                return [
                  text,
                  <button key={index} type="button" className={`${styles.gap} ${word ? styles.filled : ''} ${wrong.includes(index) ? styles.wrong : ''}`} onClick={() => lift(index)} aria-label={word ? `Take back ${word}` : `Gap ${index + 1}`}>
                    {word ?? ' '}
                  </button>,
                ];
              })}
            </p>
          ))}
        </div>
        <div className={styles.pool} aria-label="The drifting words">
          {pool.map((word) => (
            <button key={word} type="button" className={styles.word} disabled={placed.includes(word) || mended} onClick={() => place(word)}>
              {word}
            </button>
          ))}
        </div>
        <p className={styles.note} role="status">
          {mended ? ' ' : wrong.length ? RIVER_VERSE.hint : ' '}
        </p>
        {!mended && (
          <button type="button" className={styles.leave} onClick={() => onDone(false)}>
            {RIDDLE_TEXT.leave}
          </button>
        )}
      </section>
    </div>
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
