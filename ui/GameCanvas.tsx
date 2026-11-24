'use client';

import { useEffect, useRef, useState } from 'react';
import { FOREST_ASKS, type ForestSite } from '@/content/forest';
import { voiceFor } from '@/content/voice';
import type { GameStatus } from '@/engine/game';
import type { JournalEntry } from '@/game/Director';
import styles from './GameCanvas.module.css';
import { Journal } from './Journal';
import { NotePage } from './NotePage';
import { Ending } from './Ending';
import { Title } from './Title';
import { FilmPlayer } from './FilmPlayer';
import { filmsAt, type Film, type FilmSlot } from '@/content/films';
import { Pause } from './Pause';
import { ValleyMap } from './ValleyMap';
import { VerseLines } from './Trial';
import { trialsPassed } from '@/game/trials';
import { PLACE_TEXT } from '@/content/places';
import { knownPlaces, placeAt } from '@/game/valleyMap';
import { loadSettings, saveSettings, type Settings } from '@/game/settings';
import type { EngineApi } from '@/game/EngineApi';
import type { Memory, StoryState } from '@/game/story/state';

type JournalRequest = { site: ForestSite; resolve: (entry: JournalEntry | null) => void };
type Line = { text: string; id: number };
/** how each carried voice is named on screen: by its sound, never by its owner (that is the puzzle) */
const CARRIED_WORDS: Record<string, string> = { frog: 'a croaking voice', raven: 'a cawing voice', hummingbird: 'a humming voice', deer: 'a bellowing voice' };
type EndingRequest = { from: 'blessing' | 'memory'; memories: readonly Memory[]; onBlessed: () => void; resolve: (choice: 'wander' | null) => void };
/** set once a slot's films have played in the story; the menus then offer them again, and not before */
const FILMS_SEEN_KEY: Readonly<Record<FilmSlot, string>> = { opening: 'sage.films.seen', naming: 'sage.films.seen.naming', credits: 'sage.films.seen.credits' };
// the credits film is a backdrop, never stopped for and never marked seen, so the menus do not offer it
const FILM_SLOTS: readonly FilmSlot[] = ['opening', 'naming'];
const replayable = (): readonly Film[] => {
  if (typeof window === 'undefined') return [];
  const all = new URLSearchParams(window.location.search).get('films') === 'all';
  return FILM_SLOTS.flatMap((slot) => (all || window.localStorage.getItem(FILMS_SEEN_KEY[slot]) === '1' ? filmsAt(slot) : []));
};
/** where a bearing sits on the compass line, as a percentage across it */
const compassLeft = (degrees: number) => 50 + Math.max(-48, Math.min(48, (degrees / 90) * 48));
type PageRequest = { page: number; found: number; resolve: () => void };

export function GameCanvas() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Extract<GameStatus, { kind: 'loading' | 'ready' | 'error' }>>({ kind: 'loading', step: 'Opening the book' });
  const [debugLine, setDebugLine] = useState<string | null>(null);
  const [debugPublished, setDebugPublished] = useState(false);
  const [cinematic, setCinematic] = useState(false);
  const [prompt, setPrompt] = useState<string | null>(null);
  const [journal, setJournal] = useState<JournalRequest | null>(null);
  const [line, setLine] = useState<Line | null>(null);
  const [notePage, setNotePage] = useState<PageRequest | null>(null);
  /** the river's verse: up while she carries a word, and for a few seconds as each word-stone is set down */
  const [verse, setVerse] = useState<{ placed: readonly number[]; latest: number | null; held: boolean; shown: number } | null>(null);
  /** how many of the forest's three trials are passed: the buds that have opened */
  const [blooms, setBlooms] = useState(0);
  const [bearing, setBearing] = useState<number | null>(null);
  /** where the next step is, when guidance is on */
  const [way, setWay] = useState<{ bearingDegrees: number; metres: number } | null>(null);
  const [carried, setCarried] = useState<string | null>(null);
  const [objective, setObjective] = useState<string | null>(null);
  const [ending, setEnding] = useState<EndingRequest | null>(null);
  const [black, setBlack] = useState(false);
  const [paused, setPaused] = useState(false);
  const [settings, setSettings] = useState<Settings | null>(null);
  const apiRef = useRef<EngineApi | null>(null);
  /** the live story, once it has begun */
  const storyRef = useRef<(() => StoryState) | null>(null);
  /** the valley map (M): the story and where Sage stood when it was opened */
  const [map, setMap] = useState<{ story: StoryState; sage: { x: number; z: number; heading: number }; revealAll: boolean; next: { x: number; z: number } | null } | null>(null);
  /** the name of the place she has just walked into, shown for a few seconds */
  const [placeName, setPlaceName] = useState<string | null>(null);
  /** she is out in the valley (the map and its hint are for there) */
  const [inValley, setInValley] = useState(false);
  /** films on screen now: the story's own run after the bookstore, or one chosen for replay */
  const [films, setFilms] = useState<{ list: readonly Film[]; done: () => void } | null>(null);
  /** the title screen: null while playing; `save` is the story to continue, if any */
  const [title, setTitle] = useState<{ save: StoryState | null; start: (fresh: boolean, wander?: boolean) => void } | null>(null);
  /** free roam's count, shown for a few seconds after each find */
  const [tally, setTally] = useState<{ text: string; id: number } | null>(null);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let disposed = false;
    let dispose: (() => void) | null = null;
    let lineTimer = 0;
    let announceTimer = 0;
    let verseTimer = 0;
    let tallyTimer = 0;
    const query = new URLSearchParams(window.location.search);
    // captures and perf runs (?test=1) look at the bare world unless they ask for the story
    const storyOn = query.get('test') !== '1' || query.get('story') === '1';
    Promise.all([import('@/engine/game'), import('@/game/Director'), import('@/game/services'), import('@/game/story/save'), import('@/game/story/state')])
      .then(async ([{ startGame }, { Director }, { browserServices }, { loadStory, clearStory, hasSave }, { initialState }]) => {
        const handle = await startGame(stage, (s) => {
          if (disposed) return;
          if (s.kind === 'cinematic') setCinematic(s.active);
          else if (s.kind === 'prompt') setPrompt(s.text);
          else if (s.kind === 'guide') setBearing(s.bearingDegrees);
          else if (s.kind === 'waypoint') setWay(s.mark);
          else setStatus(s);
        });
        if (disposed) return handle.dispose();
        apiRef.current = handle.api;
        const saved = loadSettings(window.localStorage);
        handle.api.setVolume(saved.volume);
        handle.api.setSensitivity(saved.sensitivity);
        handle.api.setGuidance(saved.guidance);
        setSettings(saved);
        if (handle.debug) {
          window.__sage = handle.debug;
          setDebugPublished(true);
        }
        if (storyOn) {
          const store = window.localStorage;
          const begin = (fresh: boolean, wander = false) => {
            if (fresh) clearStory(store);
            setTitle(null);
            handle.api.titleView(false);
            const initial = fresh || !hasSave(store) ? initialState(query.get('start') === 'forest' ? 'forest' : 'bookstore') : loadStory(store);
            /** the forest says a line aloud when there is a recording of those words; the text shows either way */
            const speak = (shown: string) => {
              const clip = voiceFor(shown);
              if (clip) handle.api.speak(clip);
            };
            const director = new Director(
              initial,
              handle.api,
              {
                openJournal: (site) => {
                  speak(FOREST_ASKS[site]);
                  return new Promise((resolve) => setJournal({ site, resolve }));
                },
                setCarried: (voice) => setCarried(voice),
                setObjective: (text) => setObjective(text),
                playEnding: (from, onBlessed) => new Promise((resolve) => setEnding({ from, memories: storyRef.current?.().memories ?? [], onBlessed, resolve })),
                showPage: (page, found) => new Promise((resolve) => setNotePage({ page, found, resolve })),
                showVerse: (placed, latest, held) => {
                  // a new slip each time it fades in afresh; one held up stays the same slip while it changes
                  setVerse((was) => ({ placed, latest, held, shown: (was?.shown ?? 0) + (held && was?.held ? 0 : 1) }));
                  window.clearTimeout(verseTimer);
                  if (!held) verseTimer = window.setTimeout(() => setVerse(null), 6500);
                },
                announce: (text) => {
                  setPlaceName(text);
                  window.clearTimeout(announceTimer);
                  announceTimer = window.setTimeout(() => setPlaceName(null), 4200);
                },
                fade: (on) =>
                  new Promise((resolve) => {
                    setBlack(on);
                    window.setTimeout(resolve, 900);
                  }),
                playFilms: (at) =>
                  filmsAt(at).length
                    ? new Promise<void>((resolve) =>
                        setFilms({
                          list: filmsAt(at),
                          done: () => {
                            // once seen, the films can be watched again from the menus
                            window.localStorage.setItem(FILMS_SEEN_KEY[at], '1');
                            resolve();
                          },
                        }),
                      )
                    : Promise.resolve(),
                tally: (text) => {
                  setTally({ text, id: Date.now() });
                  window.clearTimeout(tallyTimer);
                  tallyTimer = window.setTimeout(() => setTally(null), 3200);
                },
                say: (text, seconds) => {
                  speak(text);
                  setLine({ text, id: Date.now() });
                  window.clearTimeout(lineTimer);
                  lineTimer = window.setTimeout(() => setLine(null), seconds * 1000);
                },
                unsay: (text) => setLine((line) => (line?.text === text ? null : line)),
              },
              browserServices(store, query.get('ai') !== 'off'),
            );
            window.__story = () => director.current;
            storyRef.current = () => director.current;
            if (wander) void director.keepWandering();
          };
          // captures and the playthrough skip the title; a person always sees it
          if (query.get('test') === '1') begin(query.get('new') === '1');
          else {
            handle.api.titleView(true);
            setTitle({ save: hasSave(store) ? loadStory(store) : null, start: begin });
          }
        }
        dispose = () => {
          window.clearTimeout(lineTimer);
          if (window.__sage === handle.debug) delete window.__sage;
          delete window.__story;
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

  const closeMap = () => {
    apiRef.current?.setPaused(false);
    setMap(null);
  };
  const travel = (spot: string) => {
    // a short fade hides the jump
    setBlack(true);
    window.setTimeout(() => {
      apiRef.current?.teleport(spot);
      closeMap();
      setBlack(false);
    }, 700);
  };

  // nothing of the world shows behind a film
  useEffect(() => {
    apiRef.current?.setCovered(films !== null);
  }, [films]);

  const busy = journal !== null || notePage !== null || ending !== null || title !== null || films !== null || cinematic;
  useEffect(() => {
    // Esc pauses and resumes, but never interrupts a page she is reading or writing
    const onKey = (e: KeyboardEvent) => {
      if (busy || status.kind !== 'ready' || map) return;
      if (e.code === 'KeyM' && !paused) {
        // the map is for the valley: there is nothing to chart indoors
        const sage = apiRef.current?.whereIsSage();
        const story = storyRef.current?.();
        if (!sage || !story) return;
        apiRef.current?.setPaused(true);
        setMap({ story, sage, next: settings?.guidance === false ? null : (apiRef.current?.waypoint() ?? null), revealAll: new URLSearchParams(window.location.search).get('map') === 'all' });
        return;
      }
      if (e.code !== 'Escape') return;
      setPaused((p) => {
        apiRef.current?.setPaused(!p);
        return !p;
      });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, status.kind, map, paused, settings?.guidance]);

  useEffect(() => {
    // a place name fades in when she walks into a site (PRODUCT_SPEC §5.3); the den is named only once she knows of it
    let last: string | null = null;
    let timer = 0;
    const id = window.setInterval(() => {
      const sage = apiRef.current?.whereIsSage();
      const story = storyRef.current?.();
      setInValley(Boolean(sage && story));
      if (story) setBlooms(trialsPassed(story));
      const here = sage && story ? placeAt(sage.x, sage.z) : null;
      const name = here && story && (here.id !== 'den' || knownPlaces(story).has('den')) ? PLACE_TEXT[here.id].name : null;
      if (name === last) return;
      last = name;
      if (!name) return;
      setPlaceName(name);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setPlaceName(null), 4200);
    }, 500);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(timer);
    };
  }, []);

  const ready = status.kind === 'ready';
  const hideHud = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('hud') === '0';
  const quiet = paused || map !== null || cinematic || journal !== null || notePage !== null || ending !== null || title !== null || black;
  return (
    <div className={styles.stage} ref={stageRef}>
      <div className={`${styles.overlay} ${ready ? styles.hidden : ''}`} aria-hidden={ready}>
        <h1 className={styles.title}>Sage</h1>
        <p className={styles.sub}>The Guardian Fairy</p>
        {status.kind === 'loading' && <p className={styles.step}>{status.step}…</p>}
        {status.kind === 'error' && <p className={styles.error}>The forest could not open: {status.message}</p>}
      </div>
      <div className={`${styles.bar} ${styles.barTop} ${cinematic ? styles.barOn : ''}`} />
      <div className={`${styles.bar} ${styles.barBottom} ${cinematic ? styles.barOn : ''}`} />
      {ready && !hideHud && !quiet && objective && settings?.guidance !== false && (
        <p key={objective} className={styles.objective} role="status">
          {objective}
        </p>
      )}
      {ready && !quiet && prompt && (
        <p className={styles.prompt}>
          <kbd className={styles.key}>E</kbd>
          {prompt}
        </p>
      )}
      {ready && !hideHud && !quiet && !prompt && !line && <p className={styles.hint}>Click to look around · WASD to walk · Shift to run · Space to jump{inValley ? ' · M for the map' : ''}</p>}
      {ready && tally && !paused && map === null && (
        <p key={tally.id} className={styles.tally} role="status">
          {tally.text}
        </p>
      )}
      {ready && !hideHud && !quiet && placeName && (
        <p key={placeName} className={styles.placeName} role="status">
          {placeName}
        </p>
      )}
      {map && <ValleyMap story={map.story} sage={map.sage} next={map.next} revealAll={map.revealAll} onTravel={travel} onClose={closeMap} />}
      {line && (
        <p key={line.id} className={styles.line} role="status">
          {line.text}
        </p>
      )}
      {journal && (
        <Journal
          site={journal.site}
          onDone={(entry) => {
            journal.resolve(entry);
            // offering closes after the book's fade; "not yet" closes at once. Only this request is closed:
            // she can reopen the journal before a delayed close lands.
            const close = () => setJournal((current) => (current === journal ? null : current));
            if (entry) window.setTimeout(close, 600);
            else close();
          }}
        />
      )}
      {ready && verse && !paused && map === null && <VerseLines key={verse.shown} placed={verse.placed} latest={verse.latest} held={verse.held} />}
      {ready && !hideHud && !quiet && inValley && (
        <div className={styles.blooms} role="img" aria-label={`${blooms} of 3 trials passed`}>
          {[0, 1, 2].map((i) => (
            <span key={i} className={i < blooms ? styles.bloomOpen : styles.bloomShut} />
          ))}
        </div>
      )}
      {notePage && (
        <NotePage
          page={notePage.page}
          found={notePage.found}
          onDone={() => {
            notePage.resolve();
            setNotePage((current) => (current === notePage ? null : current));
          }}
        />
      )}
      {ready && !hideHud && !quiet && (bearing !== null || way !== null) && (
        <div className={styles.compass} aria-hidden>
          {bearing !== null && <span className={styles.bird} style={{ left: `${compassLeft(bearing)}%`, opacity: Math.abs(bearing) > 100 ? 0.45 : 1 }} />}
          {way && (
            <span className={styles.way} style={{ left: `${compassLeft(way.bearingDegrees)}%` }}>
              {/* the arrow leans toward the side to turn to; behind her it points down */}
              <span className={styles.wayArrow} style={{ transform: `rotate(${Math.abs(way.bearingDegrees) > 100 ? 180 : Math.max(-60, Math.min(60, way.bearingDegrees))}deg)` }} />
              <span className={styles.wayMetres}>{way.metres} m</span>
            </span>
          )}
        </div>
      )}
      {ending && (
        <Ending
          from={ending.from}
          memories={ending.memories}
          onBlessed={ending.onBlessed}
          onDone={(choice) => {
            ending.resolve(choice);
            setEnding(null);
          }}
        />
      )}
      {ready && !quiet && carried && (
        <p className={styles.carried} role="status">
          <span className={styles.wave} aria-hidden />
          Carrying {CARRIED_WORDS[carried] ?? 'a voice'}
        </p>
      )}
      <div className={`${styles.black} ${black ? styles.blackOn : ''}`} aria-hidden />
      {films && (
        <FilmPlayer
          films={films.list}
          onDone={() => {
            films.done();
            setFilms(null);
          }}
        />
      )}
      {paused && settings && (
        <Pause
          settings={settings}
          activeTier={status.kind === 'ready' ? status.tier : ''}
          onChange={(next) => {
            setSettings(next);
            saveSettings(window.localStorage, next);
            apiRef.current?.setVolume(next.volume);
            apiRef.current?.setSensitivity(next.sensitivity);
            apiRef.current?.setGuidance(next.guidance);
          }}
          onResume={() => {
            apiRef.current?.setPaused(false);
            setPaused(false);
          }}
          onTitle={() => window.location.reload()}
          films={replayable()}
          onWatch={(film) => setFilms({ list: [film], done: () => {} })}
        />
      )}
      {ready && title && <Title save={title.save} onStart={title.start} films={replayable()} onWatch={(film) => setFilms({ list: [film], done: () => {} })} />}
      {debugLine && <div className={styles.debug}>{debugLine}</div>}
    </div>
  );
}
