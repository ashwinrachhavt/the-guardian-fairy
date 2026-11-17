'use client';

import { useState } from 'react';
import { FILMS } from '@/content/films';
import styles from './FilmPlayer.module.css';

/** Plays the approved films one after another, letterboxed, with a skip control. A film that fails to load is skipped. */
export function FilmPlayer({ onDone }: { onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const film = FILMS[index];
  const next = () => (index + 1 < FILMS.length ? setIndex(index + 1) : onDone());
  if (!film) return null;
  return (
    <div className={styles.screen} role="dialog" aria-modal="true" aria-label={film.title}>
      <video key={film.id} className={styles.video} src={film.src} autoPlay playsInline onEnded={next} onError={next} />
      <button type="button" className={styles.skip} onClick={next}>Skip</button>
    </div>
  );
}
