'use client';

import { useEffect, useRef, useState } from 'react';
import type { GameStatus } from '@/engine/game';
import styles from './GameCanvas.module.css';

export function GameCanvas() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<GameStatus>({ kind: 'loading', step: 'Opening the book' });
  const [debugLine, setDebugLine] = useState<string | null>(null);
  const [debugPublished, setDebugPublished] = useState(false);
  const [cinematic, setCinematic] = useState(false);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let disposed = false;
    let dispose: (() => void) | null = null;
    import('@/engine/game')
      .then(({ startGame }) =>
        startGame(stage, (s) => {
          if (disposed) return;
          if (s.kind === 'cinematic') setCinematic(s.active);
          else setStatus(s);
        }),
      )
      .then((handle) => {
        if (disposed) return handle.dispose();
        if (handle.debug) {
          window.__sage = handle.debug;
          setDebugPublished(true);
        }
        dispose = () => {
          if (window.__sage === handle.debug) delete window.__sage;
          handle.dispose();
        };
      })
      .catch((err: unknown) => {
        if (!disposed) setStatus({ kind: 'error', message: err instanceof Error ? err.message : String(err) });
      });
    return () => {
      disposed = true;
      dispose?.();
    };
  }, []);

  useEffect(() => {
    if (!debugPublished || !window.__sage?.params.hud) return;
    const id = window.setInterval(() => {
      const s = window.__sage?.stats();
      if (s) setDebugLine(`${s.backend} · ${s.tier} · ${s.fps.toFixed(0)} fps · p95 ${s.frameMsP95.toFixed(1)} ms\n${s.drawCalls} draws · ${(s.triangles / 1000).toFixed(0)}k tris`);
    }, 500);
    return () => window.clearInterval(id);
  }, [debugPublished]);

  const ready = status.kind === 'ready';
  const hideHud = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('hud') === '0';
  return (
    <div className={styles.stage} ref={stageRef}>
      <div className={`${styles.overlay} ${ready ? styles.hidden : ''}`} aria-hidden={ready}>
        <h1 className={styles.title}>Sage</h1>
        {status.kind === 'loading' && <p className={styles.step}>{status.step}…</p>}
        {status.kind === 'error' && <p className={styles.error}>The forest could not open: {status.message}</p>}
      </div>
      <div className={`${styles.bar} ${styles.barTop} ${cinematic ? styles.barOn : ''}`} />
      <div className={`${styles.bar} ${styles.barBottom} ${cinematic ? styles.barOn : ''}`} />
      {ready && !hideHud && !cinematic && <p className={styles.hint}>Click to look around · WASD to walk · Shift to run</p>}
      {debugLine && <div className={styles.debug}>{debugLine}</div>}
    </div>
  );
}
