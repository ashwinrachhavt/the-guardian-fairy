/**
 * The names on the valley map and the line under each. Written by Claude at the author's request (2026-11-17) and
 * still drafts: the author approves or replaces each one. No Cherokee names (DECISIONS S15).
 */
export type PlaceId = 'trailhead' | 'riverBend' | 'glassGrove' | 'ford' | 'meadow' | 'falls' | 'den';
export type PlaceText = { status: 'draft' | 'approved'; name: string; line: string };

export const VALLEY_TEXT = {
  status: 'approved' as const,
  /** "laurel" is what the mountains call rhododendron */
  valley: 'Laurel Cove',
  creek: 'Songwater Creek',
  /** over the part of the map the story has not reached */
  unremembered: 'not yet remembered',
};

export const PLACE_TEXT: Record<PlaceId, PlaceText> = {
  trailhead: { status: 'approved', name: 'The Trailhead', line: 'Where the old path goes in under the trees.' },
  riverBend: { status: 'approved', name: 'The River Bend', line: 'Where the water forgot its song.' },
  glassGrove: { status: 'approved', name: 'The Glass Grove', line: 'Hemlocks turning to glass, and five lost pages.' },
  ford: { status: 'approved', name: 'The Ford', line: 'Where the trail steps across the creek.' },
  meadow: { status: 'approved', name: 'Meadow Hollow', line: 'Four voices, none of them at home.' },
  falls: { status: 'approved', name: 'The Falls', line: 'The head of the valley, where the creek comes down.' },
  den: { status: 'approved', name: 'The Keeper’s Den', line: 'At the foot of the falling water.' },
};

/** the story's chapters as the map's legend names them */
export const CHAPTER_TEXT = {
  status: 'approved' as const,
  names: ['The River Bend', 'The Glass Grove', 'Meadow Hollow', 'The Keeper', 'Dawn'] as const,
};
