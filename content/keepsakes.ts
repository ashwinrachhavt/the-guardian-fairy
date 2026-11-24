/**
 * Three small things from the author's story (pasted 2026-11-20; the author asked for them in the game the same day):
 * the bark boat Granny set on the creek, her red lighter, and the fireflies that carry pieces of the forest's memory.
 * None is required. Granny's lines here are the author's own sentences, copied from the story (chapters one, four and
 * five): never reword them. The prompts are drafts by Claude for the author to approve or rewrite.
 */
export const KEEPSAKES = {
  status: 'approved' as const,
  boat: {
    prompt: 'Set a bark boat on the water',
    /** the child and Granny at the water's edge, said as the boat goes */
    lines: ['“Where will it go?”', '“Where the water takes it.”', '“How does the water know?”', '“It remembers the way.”'] as const,
  },
  lighter: {
    prompt: 'Light the lantern with Granny’s lighter',
    line: '“A person should always have a way to make a fire.”',
  },
  fireflies: {
    prompt: 'Hold out your hand to the light',
    /** what each light shows her, in the story's order whichever she reaches first */
    lines: [
      'Granny sitting by the old oil lamp, reading aloud.',
      'Granny walking in the woods with a canvas bag.',
      'Granny bending beside a wounded fox.',
      'Granny standing alone in the rain, facing something immense among the trees.',
    ] as const,
  },
};
