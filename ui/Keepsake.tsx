'use client';

import { createPortal } from 'react-dom';
import { DEDICATION } from '@/content/ending';
import { KEEPSAKE_BACK, KEEPSAKE_LINE, KEEPSAKE_SAVE, KEEPSAKE_TITLE } from '@/content/keepsake';
import { keepsakeEntries } from '@/game/keepsake';
import type { Memory } from '@/game/story/state';
import styles from './Keepsake.module.css';

/**
 * One parchment page with what she wrote. It is portalled to the body so the print rules can hide the game
 * and print only the page; "Save as PDF" is the browser's own print dialog.
 */
export function Keepsake({ memories, onBack }: { memories: readonly Memory[]; onBack: () => void }) {
  const entries = keepsakeEntries(memories);
  return createPortal(
    <div className={styles.root} role="dialog" aria-modal="true" aria-label={KEEPSAKE_TITLE.text} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <div className={styles.scroll}>
        <article className={styles.page}>
          <h1 className={styles.title}>{KEEPSAKE_TITLE.text}</h1>
          <p className={styles.line}>{KEEPSAKE_LINE.text}</p>
          {entries.map((entry) => (
            <section key={`${entry.site}-${entry.date}-${entry.words.slice(0, 12)}`} className={styles.entry}>
              <h2 className={styles.heading}>
                {entry.heading}
                {entry.date && <span className={styles.date}>{entry.date}</span>}
              </h2>
              <p className={styles.hand}>{entry.words}</p>
              <p className={styles.reply}>{entry.reply}</p>
            </section>
          ))}
          {DEDICATION.status === 'approved' && <p className={styles.dedication}>{DEDICATION.text}</p>}
        </article>
      </div>
      <div className={styles.actions}>
        <button type="button" onClick={() => window.print()}>{KEEPSAKE_SAVE.text}</button>
        <button type="button" onClick={onBack} autoFocus>{KEEPSAKE_BACK.text}</button>
      </div>
    </div>,
    document.body,
  );
}
