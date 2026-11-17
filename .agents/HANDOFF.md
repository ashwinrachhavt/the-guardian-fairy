# Handoff

**Last updated:** 2026-11-17 (P03 window).
**State:** P03 done. `main` builds and passes `pnpm check`. Preview deploy still blocked on Vercel linking.
**Next packet:** P04: flowing creek and waterfall, the Hollowing material states, audio, the shot player and the R3 proof.

## Done in P03
- `engine/world/valley/layout.ts`: the creek valley as pure data. Creek spline, half-width, height function (floor rising to the falls, U-shaped walls, carved channel, flattened trail and clearings), four sites, the trail polyline, named spots (`trailhead`, `river-bend`, `glass-grove`, `meadow`, `falls`), the play area, and a deterministic scatter (~15k placements at high tier) with per-kind rules. Tested: deterministic, spots on dry ground, trail and clearings free of solid objects, walkable trail slope.
- Trees: EZ-Tree (MIT) baked offline in headless Chrome (`tools/veg/bake-trees.mts`, specs in `tools/veg/tree-specs.ts`). Tulip poplar (Aspen shape, 30 m), yellow birch (Ash shape, bronze bark), hemlock (Pine shape), and 3 rhododendron bushes. 3 LODs each (2 for rhododendron), webp 512. Trunk girth varies per instance; a massive poplar stands beside each named spot.
- Poly Haven (CC0) via `tools/fetch-polyhaven.mts`: ground layers (forest_leaves_02, rocky_trail, brown_mud_leaves_01, mossy_rock) and props (fern_02, moss_01, shrub_sorrel_01, rock_moss_set_02 plus a decimated far set, dead_tree_trunk, tree_stump_01). `tools/optimize-glb.mts` handles webp, meshopt and `--simplify`.
- `engine/veg/InstancedLod.ts`: distance-bucketed instancing with rebucketing on move or turn, and skipping of instances behind the camera. **Gotcha:** meshopt-quantized attributes must be dequantized before baking transforms (it is handled there).
- Terrain: per-vertex splat (trail, bank mud, slope rock) with TSL blending, darker litter with procedural moss patches, and normal maps.
- Mossy granite material for the rock scans (their albedo is ochre).
- Height fog (TSL `fogNode`, denser near the valley floor). Brighter dusk and night presets.
- Creek: a flat stand-in ribbon. P04 replaces it.
- Per-kind triangle stats in `__sage.stats().world`.

## Evidence (local)
- Shots: `artifacts/shots/2026-11-17T00-33-22/` (6 spots).
- Perf (production build, headless, author's Mac): 60 fps with p95 at 16.8 ms on both tiers. renderer.info triangles, which include the shadow pass: high 1.0–2.2M, low 0.43–0.79M. The low tier at the glass grove sits above the 500k target. Needs a check on the Windows laptop (P11).

## Critic remainder (from the independent pass; not yet addressed)
- Rhododendron reads as "boxwood": needs elongated leaves in whorls. Possibly a custom leaf texture for EZ-Tree.
- No SSAO or contact shadows; canopy shadows are soft blotches. Try GTAO on the high tier only.
- No leaf translucency (hemlock looks black against bright fog).
- No light shafts in the morning.
- Falls backdrop is a bare cliff face (P04 builds the waterfall; add rim trees and rock material there).
- Creek banks need more cobbles and a wet sheen (P04 with the water).
- Nothing moves yet: wind in TSL for leaves and ferns (P04).

## Blocked on the author (unchanged)
Vercel linking; Supabase and Hive balance (P05); AI_FOREST_VOICE approval (P05); Sage look approval and the fairy outfit route; Flow clips; text deadlines Nov 19–20.
