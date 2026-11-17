# Handoff

**Last updated:** 2026-11-17 (P06 window).
**State:** P06 done. `main` builds and passes `pnpm check` (37 tests, 1 release-gate test skipped) and `pnpm playthrough` (Chapters 1 and 2 end to end, with reloads).
**Next packet:** P07: Chapter 3, the meadow and the animals' swapped voices.

## Done in P06
- Story: `pagesFound`, `PAGE_FOUND` (each page once, any order) and `GROVE_HEALED` (only with all five), then chapter `meadow`.
- `WorldState`: one small heal ring per note page (`page0`..`page4`) beside the four site rings, so each page thaws the trees around it.
- `engine/fx/Markers.ts`: a sheet of paper with a pulsing ember glow at each unfound page. `NOTE_PAGE_SPOTS` in the layout.
- `engine/actors/Chickadee.ts`: a primitive-built Carolina chickadee. It appears when the river heals, perches about 7 m ahead of Sage toward the story's target, and flits on in bursts when she catches up. `EngineApi.setGuide()`.
- Compass: a thin line at the top with an ember marker for the bird's bearing.
- `ui/NotePage.tsx`: a page in Granny's hand (Homemade Apple); any key or a click puts it away.
- `content/note.ts`: five **placeholder** pages, author-owned. `RELEASE=1 pnpm test` fails while any text is still a draft.
- Director, Chapter 2: markers, zones and guide for unfound pages; picking one up thaws a 15 m ring while she reads; the fifth heals the grove (glass to 0, golden light, the chickadee sings) and points the guide at the meadow. Chapter 1 now ends in soft morning light; the gold arrives with the grove.
- `.env.local` template created for the author (ignored by git).

## Bugs the playthrough caught in P06
- The note page re-armed its key listener on every parent re-render, so "press any key" was sometimes ignored. Fixed with a ref.

## Gaps
- The chickadee is built from primitives (readable, simple); no perching on branches, it lands on the ground.
- No "whistle for the chickadee" verb yet.
- Note pages are placeholders until the author writes them (due Nov 19).

## Done in P05 (previous packet)
- `game/story/`: typed state, pure reducer (events out of order are ignored, so nothing fires twice), versioned local save that resumes at a stable beat.
- `game/EngineApi.ts`: the only surface the story uses. `engine/game.ts` implements it: zones with enter and interact (E), control lock, `blendLight`, `changeWorld` (tweened uniforms), `wait`, `wear`, `lightTo`, `petalSwirl`, `feeBee`.
- `engine/core/Tweens.ts` (game-time tweens), `Lighting.blend()` (time-of-day transitions), `engine/fx/Motes.ts` (ember and rhododendron motes).
- `game/Director.ts`, Chapter 1:
  1. Entering the approach zone breaks the illusion (hollow, still water and overcast over about 4 s).
  2. The bank shows "Kneel by the water".
  3. E opens the Journal.
  4. Offering asks the forest, records the memory once and keeps it.
  5. Ember light goes to the water.
  6. Flow returns downstream, the heal ring spreads 46 m and the light turns golden.
  7. The forest's line shows.
  8. The chickadee sings.
  9. Petals swirl, and she wears the fairy outfit.

  "Not yet" closes the journal with no change. "Let Sage remember for me" offers the prepared memory.
- `app/api/forest` (OpenAI-compatible call, 3 s timeout, filter, fallback; always 200) and `app/api/memory` (Supabase REST insert with the service key; failure is silent). `game/forestVoice.ts` holds the prompt builder and the reply filter. `db/memories.sql` creates the table.
- UI: `ui/Journal.tsx` (parchment book, sense tags, Caveat handwriting, wax-seal button, "Your memories will be kept."), the E prompt pill, and the forest's line.
- `pnpm playthrough`: scripted Chapter 1 with assertions, AI off, plus a reload check. URL switches: `story=1` (story on during `test=1`), `new=1` (fresh save), `ai=off`.
- A fairy **stand-in** outfit (umber knit, moss-green legs) painted on the current body.

## Evidence (local)
- `artifacts/playthrough/` (six stages). All ten playthrough assertions pass.
- The AI path with a real key is **not** exercised yet (no key on this machine); route tests cover success, error, timeout and banned-word cases with a stubbed fetch.

## Gaps against PRODUCT_SPEC §5.4
- Her words do not literally lift off the page as glyphs; ember motes travel from Sage to the water instead.
- No rhododendron bloom burst at the bank yet.
- The chickadee is heard, not seen (the bird arrives in P06).
- No authored camera move during the healing; the follow camera stays.
- `SAGE_RIVER_MEMORY` is DRAFT text written by Claude: the author should replace or approve it.

## To switch the real services on
1. Run `db/memories.sql` in the Supabase SQL editor.
2. Set env vars (Vercel and `.env.local`): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `AI_BASE_URL=https://api-cdn.thehive.ai/api/v3`, `AI_API_KEY`, `AI_MODEL=deepseek-ai/deepseek-v4.1-flash-1017`.

## Blocked on the author (unchanged)
Vercel login as `ashwinrachha786`; Sage's look via Tripo/Meshy; service keys above; text deadlines Nov 19–20; listening to the audio once.
