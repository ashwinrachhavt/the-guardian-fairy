/** Smokies cove species (DESIGN_SYSTEM §7) as EZ-Tree presets plus overrides. LOD1/2 shed branch levels and leaves. */
export type TreeSpec = {
  species: 'poplar' | 'birch' | 'hemlock' | 'rhodo';
  variant: string;
  preset: string;
  seed: number;
  /** metres */
  height: number;
  overrides: Record<string, unknown>;
  /** per-LOD overrides merged over `overrides` (index = LOD level) */
  lods: Record<string, unknown>[];
};

/** stems far from the camera need few sides and sections; leaves carry the silhouette */
const LEAN = (sections: number, segments: number) => ({ sections: { '0': sections, '1': Math.max(2, sections - 4), '2': 2, '3': 2 }, segments: { '0': segments, '1': Math.max(3, segments - 2), '2': 3, '3': 3 } });
const LODS_DECIDUOUS = [
  { branch: LEAN(12, 8) },
  { branch: { levels: 2, ...LEAN(6, 5) }, leaves: { count: 6 } },
  { branch: { levels: 1, ...LEAN(4, 4) }, leaves: { count: 4, size: 5 } },
];
const LODS_CONIFER = [
  { branch: LEAN(12, 8) },
  { branch: LEAN(6, 5), leaves: { count: 10 } },
  { branch: LEAN(4, 4), leaves: { count: 6 } },
];

const poplar = (variant: string, seed: number): TreeSpec => ({
  // tulip poplar: tall straight grey trunk, crown held high
  species: 'poplar', variant, preset: 'Aspen Large', seed, height: 30,
  overrides: { bark: { type: 'oak', tint: 0xb9b4ab }, leaves: { type: 'oak', tint: 0x8fb45c } },
  lods: LODS_DECIDUOUS,
});
const birch = (variant: string, seed: number): TreeSpec => ({
  // yellow birch: spreading, curling bronze bark
  species: 'birch', variant, preset: 'Ash Medium', seed, height: 20,
  overrides: { bark: { type: 'birch', tint: 0xc9a27a }, leaves: { tint: 0x86ad5e } },
  lods: LODS_DECIDUOUS,
});
const hemlock = (variant: string, seed: number): TreeSpec => ({
  species: 'hemlock', variant, preset: 'Pine Large', seed, height: 24,
  overrides: { bark: { tint: 0x8a7a6a }, leaves: { tint: 0x55704a } },
  lods: LODS_CONIFER,
});

/** Catawba rhododendron thicket: dense, glossy dark leaves, sprawling multi-stem bush */
const rhodo = (variant: string, preset: string, seed: number): TreeSpec => ({
  species: 'rhodo', variant, preset, seed, height: 3.2,
  overrides: { bark: { tint: 0x6b5a48 }, leaves: { type: 'oak', tint: 0x4a6a3c, size: 3.2 } },
  lods: [{ branch: LEAN(4, 4) }, { branch: { levels: 2, ...LEAN(3, 3) }, leaves: { count: 6 } }],
});

export const TREE_SPECS: TreeSpec[] = [
  rhodo('a', 'Bush 1', 7), rhodo('b', 'Bush 2', 19), rhodo('c', 'Bush 1', 29),
  poplar('a', 11), poplar('b', 23),
  birch('a', 31), birch('b', 47),
  hemlock('a', 53), hemlock('b', 67),
];
