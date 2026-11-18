/**
 * The films between the bookstore and the forest (SHOT_BIBLE §5). A film is its shots played in order. A shot is in
 * the game as soon as its file exists: name it by shot id in assets-src/films/ (B04.mp4, D7.mp4, R1.mp4) and run
 * `pnpm films:sync` (or `pnpm dev`, which runs it). Shots with no file are skipped, a film with none is not shown,
 * and with no films at all the story goes straight from the bookstore to the trailhead arrival.
 */
import { FILM_FILES } from './films.manifest';

export type FilmId = 'night' | 'dream' | 'drive';
export type Film = { id: FilmId; title: string; clips: string[] };

/** every shot a generator or the engine can supply, in playing order (titles from the shot bible) */
export const FILM_SHOTS: readonly { id: FilmId; title: string; shots: readonly string[] }[] = [
  // B01 to B09 are the author's cut of the birthday night (2026-11-17); the N shots are the shot bible's older list
  { id: 'night', title: 'Closing Time', shots: ['B01', 'B02', 'B03', 'B04', 'B05', 'B06', 'B07', 'B08', 'B09', 'N1', 'N2', 'N3', 'N4', 'N5', 'N6', 'N7', 'N8'] },
  { id: 'dream', title: 'The Forest Calls', shots: ['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7'] },
  { id: 'drive', title: 'Going Home', shots: ['R1', 'R2'] },
];

/** the films that can play, given which shot files exist (shot id → URL) */
export function filmsFrom(files: Readonly<Record<string, string>>): Film[] {
  return FILM_SHOTS.map(({ id, title, shots }) => ({ id, title, clips: shots.flatMap((shot) => (files[shot] ? [files[shot]] : [])) })).filter((film) => film.clips.length > 0);
}

export const FILMS: readonly Film[] = filmsFrom(FILM_FILES);
