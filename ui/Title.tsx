'use client';

import { useState } from 'react';
import { CREDITS, DEDICATION, LAST_LINE } from '@/content/ending';
import { KEEPSAKE_OPEN } from '@/content/keepsake';
import { WANDER_TEXT } from '@/content/wander';
import type { Film } from '@/content/films';
import type { StoryState } from '@/game/story/state';
import { Keepsake } from './Keepsake';
import styles from './Title.module.css';

type Panel = 'menu' | 'memories' | 'films' | 'credits' | 'dedication';

/** The title screen over the live forest (PRODUCT_SPEC §4, E9): continue or begin, and what she has kept. */
export function Title({ save, onStart, films, onWatch }: { save: StoryState | null; onStart: (fresh: boolean, wander?: boolean) => void; films: readonly Film[]; onWatch: (film: Film) => void }) {
  const [panel, setPanel] = useState<Panel>('menu');
  const [confirming, setConfirming] = useState(false);
  const [keepsake, setKeepsake] = useState(false);
  const finished = save?.chapter === 'end';
  return (
    <div className={styles.veil}>
      <header className={styles.head}>
        <h1 className={styles.title}>Sage</h1>
        <p className={styles.sub}>The Guardian Fairy</p>
      </header>
      {panel === 'menu' && (
        <nav className={styles.menu} aria-label="Main menu">
          {save && !finished && <button type="button" onClick={() => onStart(false)}>Continue</button>}
          {finished && <button type="button" onClick={() => onStart(false, true)}>{WANDER_TEXT.keepWandering}</button>}
          {!confirming && <button type="button" onClick={() => (save ? setConfirming(true) : onStart(true))}>{save ? 'Begin again' : 'Begin'}</button>}
          {confirming && (
            <p className={styles.confirm}>
              Begin again? Your place in the story will be lost. Your written memories stay kept.
              <button type="button" onClick={() => onStart(true)}>Yes, begin again</button>
              <button type="button" onClick={() => setConfirming(false)}>No</button>
            </p>
          )}
          {save && save.memories.length > 0 && <button type="button" onClick={() => setPanel('memories')}>Your memories</button>}
          {films.length > 0 && <button type="button" onClick={() => setPanel('films')}>Films</button>}
          {finished && <button type="button" onClick={() => setPanel('dedication')}>Dedication</button>}
          <button type="button" onClick={() => setPanel('credits')}>Credits</button>
        </nav>
      )}
      {panel !== 'menu' && (
        <section className={styles.panel}>
          {panel === 'memories' &&
            save?.memories.map((m) => (
              <article key={m.at} className={styles.memory}>
                <h2>{m.site === 'river' ? 'At the river' : 'At the keeper’s den'}</h2>
                <p className={styles.hand}>{m.text}</p>
                <p className={styles.reply}>{m.reply}</p>
              </article>
            ))}
          {panel === 'memories' && save && save.memories.length > 0 && (
            <button type="button" className={styles.back} onClick={() => setKeepsake(true)}>{KEEPSAKE_OPEN.text}</button>
          )}
          {panel === 'films' && (
            <nav className={styles.menu} aria-label="Films">
              {films.map((film) => (
                <button key={film.id} type="button" onClick={() => onWatch(film)}>
                  {film.title}
                </button>
              ))}
            </nav>
          )}
          {panel === 'dedication' && <p className={styles.dedication}>{DEDICATION.text}</p>}
          {panel === 'credits' && (
            <dl className={styles.credits}>
              {CREDITS.map((c) => (
                <div key={c.role}>
                  <dt>{c.role}</dt>
                  <dd>{c.names}</dd>
                </div>
              ))}
            </dl>
          )}
          <button type="button" className={styles.back} onClick={() => setPanel('menu')}>Back</button>
        </section>
      )}
      {keepsake && save && <Keepsake memories={save.memories} onBack={() => setKeepsake(false)} />}
      <p className={styles.foot}>{LAST_LINE}</p>
    </div>
  );
}
