/**
 * The films between the bookstore and the forest (SHOT_BIBLE). Only files listed here and approved by the author
 * are played; with none, the story goes straight from the bookstore to the trailhead arrival shot.
 * Put finished files in public/films/ and add them in order.
 */
export type Film = { id: 'night' | 'dream' | 'drive'; src: string; title: string };

export const FILMS: readonly Film[] = [];
