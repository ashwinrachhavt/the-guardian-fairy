'use client';

import { useEffect, useRef, useState } from 'react';
import { CREDITS, DEDICATION, GRANNY_BLESSING, HIDDEN_MEMORY, LAST_LINE } from '@/content/ending';
import { KEEPSAKE_OFFER } from '@/content/keepsake';
import { WANDER_TEXT } from '@/content/wander';
import type { Memory } from '@/game/story/state';
import { Keepsake } from './Keepsake';
import styles from './Ending.module.css';

const STEPS = ['blessing', 'memory', 'dedication', 'credits'] as const;
type Step = (typeof STEPS)[number];

/**
 * Dawn's words, one screen at a time: Granny's blessing over the world, the memory the river gives back writing
 * itself onto a journal page, the dedication, then the credits. A key or click moves on.
 */
export function Ending({ from, memories, onBlessed, onDone }: { from: Step; memories: readonly Memory[]; onBlessed: () => void; onDone: (choice: 'wander' | null) => void }) {
  const [step, setStep] = useState<Step>(from);
  const [written, setWritten] = useState(0);
  const [keepsake, setKeepsake] = useState(false);
  const next = useRef(() => {});
  useEffect(() => {
    next.current = () => {
      // the keepsake page has its own buttons: keys and clicks must not close the ending behind it
      if (keepsake) return;
      if (step === 'blessing') onBlessed();
      const i = STEPS.indexOf(step);
      if (i === STEPS.length - 1) onDone(null);
      else setStep(STEPS[i + 1]!);
    };
  });
  useEffect(() => {
    const go = () => next.current();
    const armed = window.setTimeout(() => window.addEventListener('keydown', go), 900);
    return () => {
      window.clearTimeout(armed);
      window.removeEventListener('keydown', go);
    };
  }, []);
  useEffect(() => {
    if (step !== 'memory') return;
    // the river writes her memory back, a few letters at a time
    const id = window.setInterval(() => setWritten((n) => Math.min(HIDDEN_MEMORY.text.length, n + 2)), 45);
    return () => window.clearInterval(id);
  }, [step]);

  return (
    <div className={`${styles.veil} ${step === 'blessing' ? styles.clear : ''}`} role="dialog" aria-modal="true" aria-label="The ending" onClick={() => next.current()}>
      {step === 'blessing' && <p key="b" className={styles.blessing}>{GRANNY_BLESSING.text}</p>}
      {step === 'memory' && (
        <article key="m" className={styles.page}>
          <p className={styles.written}>{HIDDEN_MEMORY.text.slice(0, written)}</p>
        </article>
      )}
      {step === 'dedication' && <p key="d" className={styles.dedication}>{DEDICATION.text}</p>}
      {step === 'credits' && (
        <section key="c" className={styles.credits}>
          <h2 className={styles.title}>Sage</h2>
          <p className={styles.sub}>The Guardian Fairy</p>
          <p className={styles.last}>{LAST_LINE}</p>
          <dl className={styles.list}>
            {CREDITS.map((c) => (
              <div key={c.role} className={styles.row}>
                <dt>{c.role}</dt>
                <dd>{c.names}</dd>
              </div>
            ))}
          </dl>
          <button type="button" className={styles.keep} onClick={(e) => { e.stopPropagation(); onDone('wander'); }} onKeyDown={(e) => e.stopPropagation()}>
            {WANDER_TEXT.keepWandering}
          </button>
          {memories.length > 0 && (
            <button type="button" className={styles.keep} onClick={(e) => { e.stopPropagation(); setKeepsake(true); }} onKeyDown={(e) => e.stopPropagation()}>
              {KEEPSAKE_OFFER.text}
            </button>
          )}
        </section>
      )}
      {keepsake && <Keepsake memories={memories} onBack={() => setKeepsake(false)} />}
      <p className={styles.hint}>Press any key</p>
    </div>
  );
}
