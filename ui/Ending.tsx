'use client';

import { useEffect, useRef, useState } from 'react';
import { CREDITS, DEDICATION, GRANNY_BLESSING, HIDDEN_MEMORY, LAST_LINE } from '@/content/ending';
import styles from './Ending.module.css';

const STEPS = ['blessing', 'memory', 'dedication', 'credits'] as const;
type Step = (typeof STEPS)[number];

/**
 * Dawn's words, one screen at a time: Granny's blessing over the world, the memory the river gives back writing
 * itself onto a journal page, the dedication, then the credits. A key or click moves on.
 */
export function Ending({ from, onBlessed, onDone }: { from: Step; onBlessed: () => void; onDone: () => void }) {
  const [step, setStep] = useState<Step>(from);
  const [written, setWritten] = useState(0);
  const next = useRef(() => {});
  useEffect(() => {
    next.current = () => {
      if (step === 'blessing') onBlessed();
      const i = STEPS.indexOf(step);
      if (i === STEPS.length - 1) onDone();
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
          <p className={styles.last}>{LAST_LINE}</p>
          <dl className={styles.list}>
            {CREDITS.map((c) => (
              <div key={c.role} className={styles.row}>
                <dt>{c.role}</dt>
                <dd>{c.names}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <p className={styles.hint}>Press any key</p>
    </div>
  );
}
