/**
 * The films between the bookstore and the forest (SHOT_BIBLE §5). A film is its shots played in order, edited by
 * the cut list below. A shot is in the game as soon as its file exists: name it by shot id in assets-src/films/
 * (B04.mp4, D7.mp4, R1.mp4), with its narration beside it if there is one (assets-src/films/audio/B04.mp3), and run `pnpm films:sync` (or `pnpm dev`, which runs it). Shots with no file are
 * skipped, a film with none is not shown, and with no films at all the story goes straight from the bookstore to
 * the trailhead arrival.
 */
import { FILM_AUDIO, FILM_FILES } from './films.manifest';

export type FilmId = 'night' | 'dream' | 'drive' | 'named' | 'morning';
/**
 * where in the story a film plays: between the bookstore and the trailhead, in the meadow when the forest names her,
 * or silently behind the credits (the ending screen plays that one itself; the story never stops for it)
 */
export type FilmSlot = 'opening' | 'naming' | 'credits';
/**
 * How a shot arrives: a hard cut when the camera angle changes inside a scene, a soft cut (a very short dissolve)
 * between two shots from the same angle, where a hard cut would read as a jump, or a full dissolve where time or
 * place has moved on.
 */
export type Join = 'cut' | 'soft' | 'dissolve';
/** one shot in a film: its file, how it joins the shot before it, and seconds trimmed off its head and tail */
export type Clip = { shot: string; src: string; join: Join; trimStart: number; trimEnd: number; line: string | null; voice: string | null };
export type Film = { id: FilmId; title: string; at: FilmSlot; clips: Clip[] };

/** every shot a generator or the engine can supply, in playing order (titles from the shot bible) */
export const FILM_SHOTS: readonly { id: FilmId; title: string; at: FilmSlot; shots: readonly string[] }[] = [
  // B01 to B09 with their lettered bridge shots are the author's cut of the birthday night (2026-11-17); the N shots
  // are the shot bible's older list
  { id: 'night', title: 'Closing Time', at: 'opening', shots: ['B01', 'B02', 'B03', 'B03A', 'B04', 'B04A', 'B05', 'B06', 'B07', 'B08', 'B08A', 'B09', 'D00', 'N1', 'N2', 'N3', 'N4', 'N5', 'N6', 'N7', 'N8'] },
  // D01 to D08 are the author's dream storyboard (2026-11-18); D00, falling asleep, closes the night film above so it
  // runs on from B09 with no title card between. The single-digit D shots are the shot bible's older list
  { id: 'dream', title: 'The Forest Calls', at: 'opening', shots: ['D01', 'D02', 'D03', 'D04', 'D05', 'D06', 'D07', 'D08', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7'] },
  { id: 'drive', title: 'Going Home', at: 'opening', shots: ['R1', 'R2'] },
  // the forest gathers around her after the third trial (prompts/forest-comes-to-her.md); the title is the author's
  // own phrase for the moment
  { id: 'named', title: 'The Forest Comes to Her', at: 'naming', shots: ['F1', 'F2', 'F3', 'F4'] },
  // the healed valley at sunrise, made by the author in Intangible (2026-11-23) to lie under the credits; the title is a
  // DRAFT by Claude
  { id: 'morning', title: 'Morning in the Cove', at: 'credits', shots: ['E01', 'E02', 'E03', 'E04', 'E05'] },
];

/**
 * The cut list. A shot not named here dissolves in untrimmed, which is the safe join between two generated clips.
 * Night film: the street, the drive and the walk in are separate moments (dissolves). From the cake to the candle
 * going out is one scene in one room, mostly from one camera position, so those joins are soft cuts; only the move
 * in to Granny's photograph and back out is a hard cut. Where a shot does not share a keyframe with its neighbour,
 * the generator's still first frames are trimmed off so the action carries across. Opening the book and the bedroom
 * are later (dissolves).
 */
const CUTS: Readonly<Record<string, Partial<Pick<Clip, 'join' | 'trimStart' | 'trimEnd'>>>> = {
  B01: { trimEnd: 0.2 },
  B02: { join: 'dissolve', trimStart: 0.3 },
  B03: { join: 'dissolve' },
  B03A: { join: 'dissolve', trimStart: 0.2 },
  // she looks at the photograph first and down at the candle after: leave while her eyes are still on it, so the
  // close-up of the photograph is what she is looking at
  B04: { join: 'soft', trimStart: 0.4, trimEnd: 2.5 },
  B04A: { join: 'cut', trimStart: 0.3, trimEnd: 0.3 },
  // B05, B06 and B07 (regenerated 2026-11-18) share keyframes: B05 starts and ends on K1, B06 runs K1 to K2 (candle
  // lit, lamp dimmed), B07 runs K2 to K3 (candle out). Each ends on the frame the next begins on, so they join
  // untrimmed with a soft cut that only hides the encoder's difference between two copies of one frame.
  B05: { join: 'cut', trimStart: 0.2 },
  B06: { join: 'soft' },
  B07: { join: 'soft' },
  // B07 ends in a blue, lamp-dimmed room and B08 is an older shot with the lamp bright, from the other side of the
  // table: the long dissolve reads as time passing
  B08: { join: 'dissolve' },
  B08A: { join: 'cut', trimStart: 0.3 },
  B09: { join: 'dissolve' },
  // D00 was generated from B09 but opens by setting the book down a second time; by 1.3 s the book is on the
  // nightstand and she is seated as B09 leaves her, turning to the pillow
  D00: { join: 'soft', trimStart: 1.3 },
  // one moment in the meadow seen from four angles: hard cuts, with the generator's still first frames trimmed
  F2: { join: 'cut', trimStart: 0.2 },
  F3: { join: 'cut', trimStart: 0.2 },
  F4: { join: 'cut', trimStart: 0.2 },
};

/**
 * A line of Sage's thought under a shot: the story in words, and the script for the narration the author will
 * record. DRAFTS by Claude (2026-11-17) for the author to rewrite; a shot with no line plays silent and bare.
 */
export const FILM_LINES = {
  status: 'approved' as const,
  lines: {
    B01: 'Closing time. The shop goes quiet, and so do I.',
    B03: 'The same day comes round every year.',
    B03A: 'One small cake. One candle.',
    B04: 'Happy birthday, Granny.',
    B04A: 'It is also the day you walked into the forest and did not come back.',
    B06: 'You taught me to listen with my whole heart.',
    B07: 'I am still listening.',
    B08: 'Your book found its way back to me today.',
    B09: 'Goodnight, Granny.',
  } as Readonly<Record<string, string>>,
};

/** the films that can play, given which shot files exist (shot id → URL) and which narration files exist */
export function filmsFrom(files: Readonly<Record<string, string>>, voices: Readonly<Record<string, string>> = {}): Film[] {
  return FILM_SHOTS.map(({ id, title, at, shots }) => ({
    id,
    title,
    at,
    clips: shots.flatMap((shot): Clip[] => (files[shot] ? [{ shot, src: files[shot], join: 'dissolve', trimStart: 0, trimEnd: 0, line: FILM_LINES.lines[shot] ?? null, voice: voices[shot] ?? null, ...CUTS[shot] }] : [])),
  })).filter((film) => film.clips.length > 0);
}

export const FILMS: readonly Film[] = filmsFrom(FILM_FILES, FILM_AUDIO);

/** the films that play at one point in the story */
export const filmsAt = (slot: FilmSlot, films: readonly Film[] = FILMS): readonly Film[] => films.filter((film) => film.at === slot);
