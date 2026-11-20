'use client';

import { useState } from 'react';
import { DEN_OPENER, FOREST_ASKS, SENSES, type ForestSite } from '@/content/forest';
import type { JournalEntry } from '@/game/Director';
import type { Sense } from '@/game/story/state';
import styles from './Journal.module.css';

/** Sage's journal (DESIGN_SYSTEM §8): the forest asks on the left page, she writes on the right. */
export function Journal({ site, onDone }: { site: ForestSite; onDone: (entry: JournalEntry | null) => void }) {
  const [sense, setSense] = useState<Sense | null>(null);
  const [text, setText] = useState('');
  const [offered, setOffered] = useState(false);
  const offer = (entry: JournalEntry) => {
    setOffered(true);
    onDone(entry);
  };
  return (
    <div className={styles.veil} role="dialog" aria-modal="true" aria-label="Sage's journal">
      <div className={`${styles.book} ${offered ? styles.closing : ''}`}>
        <section className={styles.page}>
          <p className={styles.ask}>{FOREST_ASKS[site]}</p>
          {site === 'river' && <p className={styles.label}>What would you remember?</p>}
          <div className={styles.senses} hidden={site !== 'river'}>
            {SENSES.map((s) => (
              <button key={s.id} type="button" className={`${styles.sense} ${sense === s.id ? styles.senseOn : ''}`} aria-pressed={sense === s.id} onClick={() => setSense(s.id)}>
                {s.label}
              </button>
            ))}
          </div>
        </section>
        <section className={styles.page}>
          <label className={styles.label} htmlFor="memory">Your memory</label>
          <textarea id="memory" className={styles.writing} value={text} maxLength={1200} autoFocus placeholder={site === 'den' ? 'Someone who loved me was…' : 'Write it here, in your own words…'} onChange={(e) => setText(e.target.value)} />
          <div className={styles.actions}>
            <button type="button" className={styles.seal} disabled={offered || (site === 'den' && !text.trim())} onClick={() => offer({ sense, text })}>
              Offer this memory
            </button>
            <p className={styles.kept}>Your memories will be kept.</p>
            {site === 'den' && (
              <button type="button" className={styles.quiet} disabled={offered || text.trim() !== ''} onClick={() => setText((current) => (current.trim() === '' ? `${DEN_OPENER.text} ` : current))}>
                Help me begin
              </button>
            )}
            {site === 'river' && (
              <button type="button" className={styles.quiet} disabled={offered} onClick={() => offer({ sense, text: '' })}>
                Let Sage remember for me
              </button>
            )}
            <button type="button" className={styles.quiet} disabled={offered} onClick={() => onDone(null)}>
              Not yet
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
