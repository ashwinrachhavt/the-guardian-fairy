# Handoff

**Last updated:** 2026-11-17 (P04 window).
**State:** P04 done. `main` builds and passes `pnpm check` (16 tests). Vercel is still not linked (see Blocked).
**Next packet:** P05: story reducer and Director, the Journal, `/api/forest`, `/api/memory`, and Chapter 1 end to end.

## Done in P04
- `engine/world/WorldState.ts`: the Hollowing as GPU uniforms (`hollow`, `glass`, `flowFront`, healing radius per site) with TSL helpers `hollowAt()` and `glassAt()` and CPU mirrors `hollowAtPoint()` and `flowAtZ()`. `setLook('illusion' | 'hollow' | 'restored')`. URL `?look=`; debug `__sage.setLook()` and `__sage.setWorld()`.
- `engine/veg/materials.ts`: one node material per source material, with wind sway by kind (trunk, canopy, bush, plant), the Hollow drain (colour to lifted silver-grey), and grove glass (cool body, fresnel rim, fine cracks of light). Sage is deliberately not drained: she is the only colour in the Hollow.
- `engine/world/valley/creek.ts`: the creek ribbon with scrolling noise ripples, foam, fresnel sky tint and shadows; still water is a pale flat mirror; flow follows `flowFront` downstream. The falls: an arced sheet with scrolling streaks, plus mist sprites. The cliff at `fallsZ` is steepened.
- `engine/audio/`: procedural Web Audio (no files): creek, falls, wind, insects, bird phrases, the chickadee `feeBee()`, footsteps from the stride phase. Levels come from pure rules in `mix.ts` (tested): the Hollow silences birds and still water, and lowpasses to 800 Hz. Starts on the first click or key.
- `engine/cinematics/ShotPlayer.ts` + `content/cinematics/shots.ts`: data-driven shots; a `'gameplay'` camera key resolves to the follow camera's resting pose, eased onto where the actor really stopped. UI letterboxes during shots. `?shot=R3` plays on load; `__sage.playShot(id)`.
- `pnpm capture-shot R3`: records the shot and measures the handoff. **R3 passes: 0.000 m camera jump, 0.000 m settle.**
- Night and dusk presets brightened.

## Evidence (local)
- Shots: `artifacts/shots/2026-11-17T02-21-50/` and `…T02-19-50/`. R3: `artifacts/cinematic-reviews/R3/`.
- Perf (production build, headless, author's Mac): 60 fps with p95 at 16.8 ms on both tiers; triangles including the shadow pass: high 1.0–2.2M, low 0.44–0.80M.
- Audio could not be listened to from the harness: the context reaches `running` and a walk, `feeBee` and a look switch raise no errors. **The author should listen once.**

## Critic remainder (second independent pass)
- Creek still reads flat in open light: needs depth tint, foam around rocks and banks, 3–4 small drops with white water, pebble edges.
- Falls cliff is a straight wall with bare sky above: displace it, add ledges, a tree line on top.
- No plunge pool or foam ring under the falls.
- Glass has no refraction (transmission is costly; try on the high tier only).
- Meadow has no grass; shrubs are near-black (leaf translucency); no rhododendron blooms yet (blooms arrive with healing in P05).
- From P03's pass, still open: rhododendron leaf shape, SSAO, light shafts.

## Blocked on the author
- **Vercel:** the CLI must be logged in as `ashwinrachha786`; the browser keeps approving as another account. A stray project exists under `ashwinrachhavt` and should be deleted (ask first).
- **Sage's look is rejected.** Generation steps are in `specs/CREDIT_SPEND_SHEET.md §5a`; the author asked Claude to run Tripo/Meshy in the built-in browser once signed in. The Rocketbox Sage remains as a stand-in.
- Supabase service key and Hive key balance (P05 needs both; the Supabase URL is `https://iqfrbsniohwgydyzkmhd.supabase.co`).
- Text deadlines Nov 19–20.
