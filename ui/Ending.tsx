'use client';

import { useEffect, useRef, useState } from 'react';
import { CREDITS, DEDICATION, GRANNY_BLESSING, HIDDEN_MEMORY, LAST_LINE } from '@/content/ending';
import { filmsAt } from '@/content/films';
import { KEEPSAKE_OFFER } from '@/content/keepsake';
import { WANDER_TEXT } from '@/content/wander';
import type { Memory } from '@/game/story/state';
import { Keepsake } from './Keepsake';
import styles from './Ending.module.css';

const STEPS = ['blessing', 'memory', 'dedication', 'credits'] as const;
/** the shots that lie under the credits, in order, round and round; none if the film was never made */
const CREDIT_SHOTS: readonly string[] = filmsAt('credits').flatMap((film) => film.clips.map((clip) => clip.src));

/** The healed valley at sunrise behind the credits: silent, one shot fading up after another. Nothing to press. */
function CreditsFilm() {
  const [shot, setShot] = useState(0);
  const src = CREDIT_SHOTS[shot % CREDIT_SHOTS.length];
  if (!src) return null;
  // a shot that will not play is passed over, so a missing file never leaves the credits on a black screen
  const onward = () => setShot((n) => n + 1);
  return <video key={shot} className={styles.film} src={src} muted playsInline autoPlay preload="auto" aria-hidden="true" onEnded={onward} onError={onward} />;
}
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
    <div className={`${styles.veil} ${step === 'blessing' ? styles.clear : ''} ${step === 'credits' && CREDIT_SHOTS.length > 0 ? styles.overFilm : ''}`} role="dialog" aria-modal="true" aria-label="The ending" onClick={() => next.current()}>
      {step === 'blessing' && <p key="b" className={styles.blessing}>{GRANNY_BLESSING.text}</p>}
      {step === 'memory' && (
        <article key="m" className={styles.page}>
          <p className={styles.written}>{HIDDEN_MEMORY.text.slice(0, written)}</p>
        </article>
      )}
      {step === 'dedication' && <p key="d" className={styles.dedication}>{DEDICATION.text}</p>}
      {step === 'credits' && <CreditsFilm />}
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
