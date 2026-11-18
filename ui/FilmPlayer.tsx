'use client';

import { useEffect, useState } from 'react';
import type { Film } from '@/content/films';
import styles from './FilmPlayer.module.css';

/**
 * Plays films one after another, letterboxed: each film's title, then its shots in order with no gap. Skip moves to
 * the next film. A shot that fails to load is passed over, so a missing file never stops the story.
 */
export function FilmPlayer({ films, onDone }: { films: readonly Film[]; onDone: () => void }) {
  const [at, setAt] = useState({ film: 0, clip: 0 });
  const [titleShown, setTitleShown] = useState(true);
  const film = films[at.film];
  const nextFilm = () => {
    if (at.film + 1 < films.length) {
      setAt({ film: at.film + 1, clip: 0 });
      setTitleShown(true);
    } else onDone();
  };
  const nextClip = () => (film && at.clip + 1 < film.clips.length ? setAt({ film: at.film, clip: at.clip + 1 }) : nextFilm());

  useEffect(() => {
    if (!titleShown) return;
    const id = window.setTimeout(() => setTitleShown(false), 2600);
    return () => window.clearTimeout(id);
  }, [titleShown, at.film]);

  useEffect(() => {
    if (!film) onDone();
  }, [film, onDone]);

  if (!film) return null;
  const upcoming = film.clips[at.clip + 1];
  return (
    <div className={styles.screen} role="dialog" aria-modal="true" aria-label={film.title}>
      <video key={film.clips[at.clip]} className={styles.video} src={film.clips[at.clip]} autoPlay playsInline onEnded={nextClip} onError={nextClip} />
      {/* the next shot loads while this one plays, so the cut between them is clean */}
      {upcoming && <video key={upcoming} className={styles.next} src={upcoming} preload="auto" muted playsInline aria-hidden />}
      {titleShown && (
        <p key={film.id} className={styles.title}>
          {film.title}
        </p>
      )}
      <button type="button" className={styles.skip} onClick={nextFilm}>
        Skip
      </button>
    </div>
  );
}
