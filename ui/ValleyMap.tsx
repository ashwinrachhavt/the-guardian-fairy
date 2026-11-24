'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { CHAPTER_TEXT, PLACE_TEXT, VALLEY_TEXT, type PlaceId } from '@/content/places';
import type { StoryState } from '@/game/story/state';
import { aliveAt, animalMarks, chapterIndex, knownPlaces, MAP_PLACES, valleyDrawing, valleyLook, type MapPlace } from '@/game/valleyMap';
import { MUSHROOMS, STONES } from '@/game/wanderFinds';
import { FIND_COUNT } from '@/game/story/state';
import { tallyLine, WANDER_TEXT } from '@/content/wander';
import styles from './ValleyMap.module.css';

/**
 * The map is drawn in metres and laid on its side so the story reads left to right: the trailhead on the left, the
 * falls on the right. Map x runs up the valley (−z), map y is world x.
 */
const Z_RIGHT = -182;
const Z_LEFT = 214;
const X_TOP = -72;
const W = Z_LEFT - Z_RIGHT;
const H = 144;
const mx = (z: number) => Z_LEFT - z;
const my = (x: number) => x - X_TOP;
const path = (points: readonly (readonly [number, number])[]) => points.map(([x, z], i) => `${i ? 'L' : 'M'}${mx(z).toFixed(1)} ${my(x).toFixed(1)}`).join(' ');
const NUMERALS = ['I', 'II', 'III', 'IV'] as const;
/** where each name sits relative to its mark, so no two labels collide */
const LABEL_DY: Record<PlaceId, number> = { trailhead: 15, riverBend: -11, glassGrove: 17, ford: -9, meadow: -13, falls: 17, den: -8 };

type View = { k: number; x: number; y: number };
const clampView = (v: View): View => {
  const k = Math.min(4, Math.max(1, v.k));
  return { k, x: Math.min(0, Math.max(W - W * k, v.x)), y: Math.min(0, Math.max(H - H * k, v.y)) };
};

export function ValleyMap({ story, sage, next, revealAll, onTravel, onClose }: { story: StoryState; sage: { x: number; z: number; heading: number } | null; next: { x: number; z: number } | null; revealAll: boolean; onTravel: (spot: string) => void; onClose: () => void }) {
  const drawing = useMemo(() => valleyDrawing(), []);
  const look = useMemo(() => valleyLook(story), [story]);
  const known = useMemo(() => (revealAll ? new Set(MAP_PLACES.map((p) => p.id)) : knownPlaces(story)), [story, revealAll]);
  const [picked, setPicked] = useState<MapPlace | null>(null);
  const [view, setView] = useState<View>({ k: 1, x: 0, y: 0 });
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ px: number; py: number; view: View } | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyM') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  /** metres per CSS pixel right now, for turning mouse travel into map travel */
  const scale = () => W / (svgRef.current?.getBoundingClientRect().width ?? W);
  const onWheel = (e: React.WheelEvent) => {
    const box = svgRef.current?.getBoundingClientRect();
    if (!box) return;
    const cx = ((e.clientX - box.left) / box.width) * W;
    const cy = ((e.clientY - box.top) / box.height) * H;
    setView((v) => {
      const k = Math.min(4, Math.max(1, v.k * (e.deltaY < 0 ? 1.18 : 1 / 1.18)));
      // keep the point under the cursor where it is
      return clampView({ k, x: cx - ((cx - v.x) / v.k) * k, y: cy - ((cy - v.y) / v.k) * k });
    });
  };

  // the mist starts a little past the farthest place the story has reached
  const frontierZ = Math.min(...MAP_PLACES.filter((p) => known.has(p.id)).map((p) => p.z)) - 30;
  const mistX = mx(frontierZ);
  const allKnown = known.size === MAP_PLACES.length;
  const floor = `${path(drawing.rimLeft)} ${path([...drawing.rimRight].reverse()).replace('M', 'L')} Z`;
  const now = chapterIndex(story);
  const current = MAP_PLACES.find((p) => p.chapter === now + 1 && p.id !== 'den') ?? null;
  const fallsX = mx(drawing.fallsZ);
  const creekAtFalls = drawing.creek.find(([, z]) => z <= drawing.fallsZ)?.[0] ?? 0;

  return (
    <div className={styles.veil} role="dialog" aria-modal="true" aria-label={`Map of ${VALLEY_TEXT.valley}`}>
      <section className={styles.sheet}>
        <header className={styles.head}>
          <p className={styles.kicker}>A map of</p>
          <h2 className={styles.title}>{VALLEY_TEXT.valley}</h2>
        </header>
        <svg
          ref={svgRef}
          className={styles.map}
          viewBox={`0 0 ${W} ${H}`}
          onWheel={onWheel}
          onPointerDown={(e) => {
            drag.current = { px: e.clientX, py: e.clientY, view };
            (e.currentTarget as Element).setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (d) setView(clampView({ k: d.view.k, x: d.view.x + (e.clientX - d.px) * scale(), y: d.view.y + (e.clientY - d.py) * scale() }));
          }}
          onPointerUp={() => (drag.current = null)}
        >
          <defs>
            <clipPath id="floor"><path d={floor} /></clipPath>
            <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5" /></filter>
            <filter id="glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="2.2" /></filter>
            <linearGradient id="mist" x1="0" x2="1">
              <stop offset="0" stopColor="#efe6d0" stopOpacity="0" />
              <stop offset="1" stopColor="#efe6d0" stopOpacity="0.93" />
            </linearGradient>
            <path id="creekLine" d={path(drawing.creek)} />
          </defs>
          <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
            {/* the slopes: contour lines stepping away from the valley floor */}
            {[12, 24, 38].map((off, i) => (
              <g key={off} className={styles.contour} opacity={0.5 - i * 0.14}>
                <path d={path(drawing.rimLeft.map(([x, z]) => [x - off, z] as const))} />
                <path d={path(drawing.rimRight.map(([x, z]) => [x + off, z] as const))} />
              </g>
            ))}
            <path d={floor} className={look.hollow ? styles.floorHollow : styles.floorAlive} />
            <g clipPath="url(#floor)" filter="url(#soft)">
              {look.rings.map((ring, i) => (
                <circle key={i} cx={mx(ring.z)} cy={my(ring.x)} r={ring.r} className={styles.healed} />
              ))}
            </g>
            <path d={floor} className={styles.rim} />
            {drawing.trees.map((t, i) => {
              const alive = aliveAt(look, t.x, t.z);
              const cls = !alive && look.glass && t.inGrove && t.kind !== 'rhodo' ? styles.glass : alive ? styles[t.kind] : styles.drained;
              return <circle key={i} cx={mx(t.z)} cy={my(t.x)} r={t.r} className={cls} />;
            })}
            {/* the cliff at the head of the valley, and the water coming down it */}
            <line x1={fallsX} x2={fallsX} y1={my(drawing.rimLeft.at(-1)![0])} y2={my(drawing.rimRight.at(-1)![0])} className={styles.cliff} />
            <use href="#creekLine" className={styles.creekBank} />
            <use href="#creekLine" className={look.flowing ? styles.creek : styles.creekStill} />
            {look.flowing && <use href="#creekLine" className={styles.creekShine} />}
            <circle cx={fallsX - 4} cy={my(creekAtFalls)} r={5.5} className={look.flowing ? styles.pool : styles.poolStill} />
            <path d={path(drawing.trail)} className={styles.trail} />
            <text className={styles.creekName} dy={-4.5}>
              <textPath href="#creekLine" startOffset="31%">{VALLEY_TEXT.creek}</textPath>
            </text>
            {!allKnown && (
              <g>
                <rect x={mistX - 34} y={0} width={34} height={H} fill="url(#mist)" />
                <rect x={mistX} y={0} width={Math.max(0, W - mistX)} height={H} fill="#efe6d0" opacity={0.93} />
                <text x={mistX + (W - mistX) / 2} y={H / 2} className={styles.unremembered}>{VALLEY_TEXT.unremembered}</text>
              </g>
            )}
            {MAP_PLACES.filter((p) => known.has(p.id)).map((p) => {
              const text = PLACE_TEXT[p.id];
              const isCurrent = current?.id === p.id;
              return (
                <g
                  key={p.id}
                  className={`${styles.place} ${picked?.id === p.id ? styles.placeOn : ''}`}
                  transform={`translate(${mx(p.z)} ${my(p.x)})`}
                  role="button"
                  tabIndex={0}
                  aria-label={text.name}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => setPicked(p)}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setPicked(p)}
                >
                  {isCurrent && <circle r={8.5} className={styles.beacon} />}
                  <circle r={p.chapter && p.id !== 'den' ? 5.2 : 2.6} className={styles.mark} />
                  {p.chapter && p.id !== 'den' && <text className={styles.numeral} dy={1.9}>{NUMERALS[p.chapter - 1]}</text>}
                  <text className={styles.name} dy={LABEL_DY[p.id]}>{text.name}</text>
                </g>
              );
            })}
            {/* the third trial: an animal she has been to is marked where it wandered, so a place found is not lost again */}
            {animalMarks(story).map((m) => (
              <g key={m.animal} className={styles.animal} transform={`translate(${mx(m.z)} ${my(m.x)})`} aria-label={`The ${m.animal}`}>
                <circle r={2.2} />
                <text dy={-3.8}>{m.animal}</text>
              </g>
            ))}
            {/* free roam: only what she has found is marked; nothing still hidden is ever shown */}
            {story.wander.wandering && (
              <g aria-hidden>
                {story.wander.mushrooms.map((i) => MUSHROOMS[i] && <circle key={`m${i}`} cx={mx(MUSHROOMS[i].z)} cy={my(MUSHROOMS[i].x)} r={1.9} className={styles.foundMushroom} />)}
                {story.wander.stones.map((i) => STONES[i] && <path key={`s${i}`} d="M0 -2.3 L2 0 L0 2.3 L-2 0 Z" transform={`translate(${mx(STONES[i].z)} ${my(STONES[i].x)})`} className={styles.foundStone} />)}
              </g>
            )}
            {next && (
              <g className={styles.next} aria-label="The next step">
                {sage && <line x1={mx(sage.z)} y1={my(sage.x)} x2={mx(next.z)} y2={my(next.x)} />}
                <g transform={`translate(${mx(next.z)} ${my(next.x)})`}>
                  <circle r={6} className={styles.nextRing} />
                  <path d="M0 -3.2 L2.6 0 L0 3.2 L-2.6 0 Z" />
                </g>
              </g>
            )}
            {sage && (
              <g transform={`translate(${mx(sage.z)} ${my(sage.x)})`} className={styles.sage} aria-label="Sage">
                <circle r={5} className={styles.sageGlow} filter="url(#glow)" />
                {/* she faces (sin h, cos h) in world x, z: on the map that is (−cos h, sin h) */}
                <path d="M4.6 0 L-2.6 2.9 L-1.2 0 L-2.6 -2.9 Z" transform={`rotate(${(Math.atan2(Math.sin(sage.heading), -Math.cos(sage.heading)) * 180) / Math.PI})`} />
              </g>
            )}
          </g>
          {/* fixed furniture: the scale bar */}
          <g className={styles.scale} transform={`translate(${W - 66} ${H - 9})`}>
            <path d="M0 0 H50 M0 -1.6 V1.6 M25 -1 V1 M50 -1.6 V1.6" />
            <text x={25} y={-3.2}>50 metres</text>
          </g>
        </svg>
        <ol className={styles.chapters} aria-label="The story so far">
          {CHAPTER_TEXT.names.map((name, i) => (
            <li key={name} className={i < now ? styles.done : i === now ? styles.now : styles.ahead}>
              <span className={styles.dot} aria-hidden />
              {i <= now || revealAll ? name : '· · ·'}
            </li>
          ))}
        </ol>
        {story.wander.wandering && (
          <p className={styles.counts}>
            <span><span className={styles.foundMushroom} aria-hidden />{tallyLine(WANDER_TEXT.mushrooms, story.wander.mushrooms.length, FIND_COUNT)}</span>
            <span><span className={styles.foundStone} aria-hidden />{tallyLine(WANDER_TEXT.stones, story.wander.stones.length, FIND_COUNT)}</span>
          </p>
        )}
        <footer className={styles.foot}>
          {picked ? (
            <div className={styles.card}>
              <p className={styles.cardName}>{PLACE_TEXT[picked.id].name}</p>
              <p className={styles.cardLine}>{PLACE_TEXT[picked.id].line}</p>
              {picked.spot && (
                <button type="button" className={styles.go} onClick={() => onTravel(picked.spot!)}>
                  Go there
                </button>
              )}
            </div>
          ) : (
            <p className={styles.help}>Choose a place · scroll to look closer · drag to move the map</p>
          )}
          <button type="button" className={styles.close} onClick={onClose}>
            <kbd>M</kbd> Close the map
          </button>
        </footer>
      </section>
    </div>
  );
}
