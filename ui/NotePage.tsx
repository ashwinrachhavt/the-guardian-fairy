'use client';

import { useEffect, useRef } from 'react';
import { NOTE_PAGES } from '@/content/note';
import styles from './NotePage.module.css';

/** One of Granny's pages, in her hand. Any key or a click puts it away. */
export function NotePage({ page, found, onDone }: { page: number; found: number; onDone: () => void }) {
  // the parent re-renders often (compass, forest lines); the key listener must be armed once, not on every render
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const dismiss = () => done.current();
    // a short guard so the E that picked the page up does not also dismiss it
    const armed = window.setTimeout(() => window.addEventListener('keydown', dismiss, { once: true }), 500);
    return () => {
      window.clearTimeout(armed);
      window.removeEventListener('keydown', dismiss);
    };
  }, []);
  const entry = NOTE_PAGES[page];
  return (
    <div className={styles.veil} role="dialog" aria-modal="true" aria-label="A page of Granny's note" onClick={onDone}>
      <article className={styles.sheet}>
        <p className={styles.text}>{entry?.text}</p>
        <footer className={styles.foot}>
          <span>
            Page {found} of {NOTE_PAGES.length}
          </span>
          <span>Press any key</span>
        </footer>
      </article>
    </div>
  );
}
