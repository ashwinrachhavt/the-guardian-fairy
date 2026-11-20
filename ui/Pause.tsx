'use client';

import { useState } from 'react';
import type { Film } from '@/content/films';
import type { Settings } from '@/game/settings';
import styles from './Pause.module.css';

/** The pause screen (Esc): resume, the few settings that matter, and the way back to the title. */
export function Pause({ settings, activeTier, onChange, onResume, onTitle, films, onWatch }: { settings: Settings; activeTier: string; onChange: (next: Settings) => void; onResume: () => void; onTitle: () => void; films: readonly Film[]; onWatch: (film: Film) => void }) {
  const [tier, setTier] = useState(settings.tier);
  return (
    <div className={styles.veil} role="dialog" aria-modal="true" aria-label="Paused">
      <section className={styles.card}>
        <h2 className={styles.title}>Paused</h2>
        <label className={styles.row}>
          <span>Volume</span>
          <input type="range" min={0} max={1} step={0.05} value={settings.volume} onChange={(e) => onChange({ ...settings, volume: Number(e.target.value) })} />
        </label>
        <label className={styles.row}>
          <span>Look sensitivity</span>
          <input type="range" min={0.3} max={2.5} step={0.1} value={settings.sensitivity} onChange={(e) => onChange({ ...settings, sensitivity: Number(e.target.value) })} />
        </label>
        <label className={styles.row}>
          <span>Show the way</span>
          <input type="checkbox" className={styles.check} checked={settings.guidance} onChange={(e) => onChange({ ...settings, guidance: e.target.checked })} />
        </label>
        <p className={styles.note}>{settings.guidance ? 'The next step is named at the top and marked on the compass and the map.' : 'No hints: only the chickadee and what you notice.'}</p>
        <label className={styles.row}>
          <span>Graphics</span>
          <select value={tier} onChange={(e) => setTier(e.target.value as Settings['tier'])}>
            <option value="auto">Automatic</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </label>
        {tier !== settings.tier && (
          <button
            type="button"
            className={styles.quiet}
            onClick={() => {
              onChange({ ...settings, tier });
              window.location.reload();
            }}
          >
            Apply graphics and reload (your place is saved)
          </button>
        )}
        <p className={styles.note}>Now running: {activeTier}</p>
        <div className={styles.actions}>
          <button type="button" className={styles.main} onClick={onResume} autoFocus>
            Resume
          </button>
          {films.map((film) => (
            <button key={film.id} type="button" className={styles.quiet} onClick={() => onWatch(film)}>
              Watch “{film.title}” again
            </button>
          ))}
          <button type="button" className={styles.quiet} onClick={onTitle}>
            Back to the title
          </button>
        </div>
        <p className={styles.keys}>WASD walk · Shift run · Space jump · Mouse look · E interact · M map · Esc pause</p>
      </section>
    </div>
  );
}
