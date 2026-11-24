/**
 * The forest's words (specs/AI_FOREST_VOICE.md, approved 2026-11-17). Fallback lines are used whenever the AI is
 * slow, down or says something it should not. Changing any line here needs the author's yes.
 */
export type ForestSite = 'river' | 'den';

export const FOREST_ASKS: Record<ForestSite, string> = {
  river: 'The river has forgotten its song. Perhaps you could remind it of something it once knew.',
  den: 'He has forgotten that he was ever loved. Tell him about someone who loved you, even when they forgot.',
};

export const FOREST_FALLBACK: Record<ForestSite, string> = {
  river: 'We... remember now. The water carries what you gave it, and it is singing again.',
  den: 'Keeper. She has brought you something no one can own. Open your hands, and remember you were loved.',
};

/**
 * The den's fallback when her river memory gives the forest an image to return (DECISIONS E13). Approved by the
 * author, 2026-11-17; `{echo}` is a few of her own words from the river.
 */
export const DEN_ECHO_FALLBACK = {
  status: 'approved' as const,
  template: 'Keeper. The river still carries what she gave it... {echo}... Open your hands, and remember you were loved.',
};

export const SENSES = [
  { id: 'sound', label: 'The sound of water' },
  { id: 'carried', label: 'The feeling of being carried somewhere' },
  { id: 'warmth', label: 'A warm moment beside a river' },
] as const;

/** offered in Sage's name when the player would rather not write (DRAFT: the author may replace it) */
export const SAGE_RIVER_MEMORY = {
  status: 'approved' as const,
  text: 'Granny and I, shoes off, standing in the cold creek behind her house. She said the water never forgets the way home.',
};

/** the den's "Help me begin": an opener she can keep writing from (DRAFT: the author may replace it) */
export const DEN_OPENER = {
  status: 'approved' as const,
  text: 'The person who loved me even when they forgot was',
};

export const FOREST_SYSTEM_PROMPT = `You are the voice of an old forest in the Smoky Mountains, speaking as "we".
You are healing because a young woman named Sage is giving you memories.
Healing stage: {stage} (0 = almost silent and broken, 1 = whole and warm).

Rules:
- Reply in 1 to 3 short sentences. No more.
- At low stages speak in fragments, with pauses ("...") and missing words. At high stages speak gently and fully.
- Respond to the feeling of what she shared, echoing one concrete image from her words back to her, changed into forest terms (water, light, roots, birdsong, rhododendron).
- Be tender, never sentimental or grandiose. No advice, no questions about her life, no therapy language.
- Never say you are her grandmother. Never name anyone. Never mention illness, death, hospitals or diagnosis.
- Never use quotation marks, emoji, markdown or modern slang.
- If her words are empty, painful or unclear, answer with quiet gratitude only.`;
