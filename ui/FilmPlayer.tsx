'use client';

import { useEffect, useRef, useState } from 'react';
import type { Clip, Film } from '@/content/films';
import styles from './FilmPlayer.module.css';

/** seconds: the title on black, the fade up from it, a dissolve between shots, and the fade out at the end */
const TITLE = 2.4;
const FADE_IN = 1.1;
const DISSOLVE = 1.1;
const SOFT = 0.45;
const FADE_OUT = 1.3;

/**
 * Plays films one after another, letterboxed, cut as content/films.ts lays out: each film opens on its title over
 * black and fades up, shots join by a hard cut or a dissolve with their heads and tails trimmed, and the last shot
 * fades to black. Two video layers take turns, so the next shot is already loaded and paused on its first frame
 * when its moment comes and a cut never shows a gap. Skip moves to the next film. A shot that fails to load is
 * passed over, so a missing file never stops the story.
 */
export function FilmPlayer({ films, onDone }: { films: readonly Film[]; onDone: () => void }) {
  const [filmIndex, setFilmIndex] = useState(0);
  const [phase, setPhase] = useState<'title' | 'playing' | 'out'>('title');
  /** which of the two layers is on top, and how long its arrival takes (0 = a cut) */
  const [front, setFront] = useState<{ layer: 0 | 1; seconds: number }>({ layer: 0, seconds: 0 });
  /** the line under the picture for the shot now playing */
  const [line, setLine] = useState<string | null>(null);
  const layerA = useRef<HTMLVideoElement>(null);
  const layerB = useRef<HTMLVideoElement>(null);
  const done = useRef(onDone);
  const film = films[filmIndex];

  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  useEffect(() => {
    if (!film) return done.current();
    const a = layerA.current;
    const b = layerB.current;
    if (!a || !b) return;
    const layers = [a, b] as const;
    const timers: number[] = [];
    let frame = 0;
    let at = 0;
    let top: 0 | 1 = 0;
    let handing = false;
    let over = false;
    const later = (seconds: number, run: () => void) => timers.push(window.setTimeout(run, seconds * 1000));
    const joinSeconds = (clip: Clip) => (clip.join === 'dissolve' ? DISSOLVE : clip.join === 'soft' ? SOFT : 0);
    let voice: HTMLAudioElement | null = null;
    /** a shot begins: its line comes up a moment after the picture, and its narration plays if there is a file */
    const begin = (clip: Clip) => {
      setLine(null);
      voice?.pause();
      voice = clip.voice ? new Audio(clip.voice) : null;
      void voice?.play().catch(() => {});
      if (clip.line) later(0.5, () => setLine(clip.line));
    };
    const cue = (el: HTMLVideoElement, clip: Clip) => {
      el.src = clip.src;
      el.currentTime = clip.trimStart;
    };
    const nextFilm = () => {
      if (over) return;
      over = true;
      setPhase('title');
      setFront({ layer: 0, seconds: 0 });
      setFilmIndex((i) => i + 1);
    };
    const end = () => {
      if (handing) return;
      handing = true;
      setLine(null);
      setPhase('out');
      later(FADE_OUT, nextFilm);
    };
    /** bring the waiting layer up over `seconds` and make it the one being watched */
    const hand = (seconds: number) => {
      handing = true;
      const from = layers[top];
      top = top === 0 ? 1 : 0;
      at++;
      void layers[top].play().catch(() => {});
      setFront({ layer: top, seconds });
      const arriving = film.clips[at];
      if (arriving) begin(arriving);
      later(seconds + 0.05, () => {
        from.pause();
        const after = film.clips[at + 1];
        if (after) cue(from, after);
        handing = false;
      });
    };
    const tick = () => {
      frame = requestAnimationFrame(tick);
      if (handing || over) return;
      const el = layers[top];
      const clip = film.clips[at];
      if (!clip || !Number.isFinite(el.duration)) return;
      const left = el.duration - clip.trimEnd - el.currentTime;
      const next = film.clips[at + 1];
      if (!next) {
        if (left <= FADE_OUT) end();
      } else if (left <= Math.max(0.04, joinSeconds(next))) hand(joinSeconds(next));
    };
    // only the shot being watched can end the shot: the outgoing one runs out under every dissolve
    const failed = (event: Event) => {
      if (handing || over || event.target !== layers[top]) return;
      if (film.clips[at + 1]) hand(0);
      else end();
    };
    for (const el of layers) el.addEventListener('error', failed);
    for (const el of layers) el.addEventListener('ended', failed);

    const first = film.clips[0];
    if (!first) return nextFilm();
    cue(a, first);
    if (film.clips[1]) cue(b, film.clips[1]);
    later(TITLE, () => {
      setPhase('playing');
      void a.play().catch(() => {});
      begin(first);
      frame = requestAnimationFrame(tick);
    });
    return () => {
      over = true;
      cancelAnimationFrame(frame);
      for (const id of timers) window.clearTimeout(id);
      voice?.pause();
      setLine(null);
      for (const el of layers) {
        el.removeEventListener('error', failed);
        el.removeEventListener('ended', failed);
        el.pause();
      }
    };
  }, [film]);

  if (!film) return null;
  const layerStyle = (layer: 0 | 1) => ({ opacity: front.layer === layer ? 1 : 0, zIndex: front.layer === layer ? 2 : 1, transitionDuration: `${front.seconds}s` });
  return (
    <div className={styles.screen} role="dialog" aria-modal="true" aria-label={film.title}>
      <div className={styles.frame} style={{ opacity: phase === 'playing' ? 1 : 0, transitionDuration: `${phase === 'out' ? FADE_OUT : FADE_IN}s` }}>
        <video ref={layerA} className={styles.video} style={layerStyle(0)} muted playsInline preload="auto" />
        <video ref={layerB} className={styles.video} style={layerStyle(1)} muted playsInline preload="auto" />
      </div>
      {line && phase === 'playing' && (
        <p key={line} className={styles.line}>
          {line}
        </p>
      )}
      {phase === 'title' && (
        <p key={film.id} className={styles.title}>
          {film.title}
        </p>
      )}
      <button type="button" className={styles.skip} onClick={() => setFilmIndex((i) => i + 1)}>
        Skip
      </button>
    </div>
  );
}
