/**
 * Chapter 3: the animals have forgotten whose voice is whose (PRODUCT_SPEC §5.6). Each holds another's voice.
 * Sage takes a voice from one animal and carries it to its owner, who gives up the wrong voice it was holding in
 * turn. Pure rules; the Director animates the result.
 */
export const ANIMALS = ['deer', 'frog', 'raven', 'hummingbird'] as const;
export type Animal = (typeof ANIMALS)[number];

export type VoicePuzzle = {
  /** whose voice each animal has right now; null = it gave its wrong voice away and waits for its own */
  holding: Record<Animal, Animal | null>;
  /** the voice Sage carries */
  carried: Animal | null;
  /** wrong offers since the last right one (drives the hint) */
  misses: number;
};

/** the deer croaks, the frog caws, the raven hums, the hummingbird bellows */
export const initialVoices = (): VoicePuzzle => ({
  holding: { deer: 'frog', frog: 'raven', raven: 'hummingbird', hummingbird: 'deer' },
  carried: null,
  misses: 0,
});

export const MISSES_BEFORE_HINT = 2;
export const isRestored = (p: VoicePuzzle, animal: Animal) => p.holding[animal] === animal;
export const allRestored = (p: VoicePuzzle) => ANIMALS.every((a) => isRestored(p, a));

export type VoiceAction =
  | { kind: 'listen'; animal: Animal; voice: Animal }
  | { kind: 'take'; animal: Animal; voice: Animal }
  | { kind: 'restore'; animal: Animal; released: Animal | null }
  | { kind: 'refuse'; animal: Animal; voice: Animal; hint: Animal | null };

/** what happens when Sage interacts with an animal, and the puzzle afterwards */
export function interact(p: VoicePuzzle, animal: Animal): { puzzle: VoicePuzzle; action: VoiceAction } {
  const held = p.holding[animal];
  if (isRestored(p, animal)) return { puzzle: p, action: { kind: 'listen', animal, voice: animal } };
  if (p.carried === null) {
    // empty-handed: she can only take a voice from an animal that still has a wrong one
    if (held === null) return { puzzle: p, action: { kind: 'refuse', animal, voice: animal, hint: null } };
    return { puzzle: { ...p, holding: { ...p.holding, [animal]: null }, carried: held }, action: { kind: 'take', animal, voice: held } };
  }
  if (p.carried === animal) {
    return { puzzle: { holding: { ...p.holding, [animal]: animal }, carried: held, misses: 0 }, action: { kind: 'restore', animal, released: held } };
  }
  const misses = p.misses + 1;
  return { puzzle: { ...p, misses }, action: { kind: 'refuse', animal, voice: p.carried, hint: misses >= MISSES_BEFORE_HINT ? p.carried : null } };
}

/** what E would do at this animal */
export function promptFor(p: VoicePuzzle, animal: Animal): string {
  if (isRestored(p, animal) || p.carried === null) return `Listen to the ${animal}`;
  return `Offer the voice to the ${animal}`;
}
