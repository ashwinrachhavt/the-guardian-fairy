# Tech Spec (v2.0)

The architecture for the product in `../PRODUCT_SPEC.md`, built under `../CODING_GUIDELINES.md`. Decisions: `DECISIONS.md` §6.

---

## 1. Stack

| Concern | Choice | Notes |
|---|---|---|
| App shell | **Next.js** (latest stable, App Router, Turbopack), TypeScript strict | [T1] One page route (`/`) mounts the game client-only via `dynamic(..., { ssr: false })`. |
| Hosting | Vercel (Hobby) | Preview per branch; production on the author's yes. |
| Renderer | **three.js r186+ `WebGPURenderer`**, TSL node materials, automatic WebGL 2 fallback | [T2] Same approach as Island. `?webgl=1` forces the fallback in tests. |
| UI | React 19 over the canvas, CSS modules | Menus, journal, HUD, subtitles, film player. |
| Physics | Heightfield ground + primitive colliders (capsule vs. boxes, cylinders, spheres), uniform grid broadphase | [T4] Ported from the Michi-Neko `collider_grid` and Island character controller. Rapier only if needed. |
| Audio | Web Audio API: one `AudioContext`, buses (music / ambience / sfx / ui), `PannerNode` for positional sources | Ported from Island's audio module. |
| State | Pure TS reducer + typed events; localStorage save (versioned) | |
| AI | Next.js route handlers → OpenAI-compatible API (Hive for dev) | [D3] Provider swap via env. |
| Data | Supabase Postgres, one table, server-side insert only | [D5] |
| Tests | Vitest (unit), Playwright (shots, perf, playthrough) | |
| Asset tools | `@gltf-transform/*`, `meshoptimizer`, `ktx2-encoder`, `sharp`, Blender (CLI) for the Rocketbox conversion | Same toolchain as Island. |

Versions pinned in P01 (2026-11-16): Next.js 16.4.6, React 19.3.1, three 0.187.0, TypeScript 6.0.3, Vitest 5.1.0, ESLint 10.15.0 with eslint-config-next 16.4.6, playwright-core 1.65.1, Node 24, pnpm 10.18.3.

TypeScript stays on 6.x because typescript-eslint does not support TypeScript 7 yet. Revisit when it does.

## 2. Repository layout

```
.agents/            agent brain: core docs, specs, HANDOFF.md
app/                Next.js routes: page.tsx (mount), api/forest/route.ts, api/memory/route.ts
ui/                 React UI: Title, Menu, Journal, Hud, Subtitles, FilmPlayer, Credits, tokens.ts
engine/             three.js only, no React
  core/             Renderer bootstrap, tier detection, loop, input, loader, postfx
  world/            heightfield terrain, creek spline, layout (sites, trails, spots), colliders
  veg/              trees, grass, ferns, rhododendron, scatter, wind
  water/            creek flowmap material, waterfall, pools
  sky/              sky, sun/moon, fog, time-of-day driver
  player/           character controller, camera rig, animation state machine, outfits, glasses
  actors/           chickadee, animals, bigfoot, granny-petals
  fx/               words-to-light, healing ring, bloom burst, glass material, fireflies, petals
  audio/            buses, ambience zones, positional emitters, footsteps, music director
  interiors/        bookstore scene
game/               no three.js: story reducer, chapter scripts, puzzle logic, save, hints
  story/            state.ts, events.ts, reducer.ts, checkpoints.ts
  chapters/         river.ts, grove.ts, meadow.ts, keeper.ts, dawn.ts, bookstore.ts
content/            all player-facing text by ID (draft|approved), film manifest, credits
public/assets/      optimized runtime assets (committed, budgeted)
assets-src/         raw sources (git-ignored)
assets/manifest.json  source, author, licence, bytes for every runtime asset
references/         local-only reference images (git-ignored, private)
scripts/            shots.ts, perf.ts, playthrough.ts, build-assets.ts, rocketbox-to-glb.py
tests/              unit tests mirroring game/ and app/api
CREDITS.md
```

## 3. Runtime architecture

```
React (ui/) ── subscribes ──> GameBus (typed, coarse events)
     │                              ▲
     └─ dispatch(StoryEvent) ──> game/story reducer ──> StoryState ──> Director
                                                                   │
                                     engine/ systems read state and tween uniforms
```

- **Director** (in `game/`) turns `StoryState` changes into engine commands through a narrow interface (`EngineApi`): set time-of-day target, set site healed, play camera shot, spawn fx, set guidance target, play music cue. The engine never decides story.
- **Main loop** (engine): input → controller → physics → camera → actors → fx → audio listener → render. There's one `requestAnimationFrame`, with fixed-step physics at 60 Hz and an accumulator.
- **Scenes:** `bookstore` and `forest` are separate engine scenes. Switching disposes the previous one. The forest preloads during films.

## 4. Story state

```ts
type Chapter = 'bookstore' | 'river' | 'grove' | 'meadow' | 'keeper' | 'dawn' | 'end';
type StoryState = {
  saveVersion: 1;
  chapter: Chapter;
  beat: string;                 // chapter-local beat id, typed per chapter
  outfit: 'bookstore' | 'forest' | 'fairy';
  timeOfDay: 'morning' | 'overcast' | 'golden' | 'dusk' | 'night' | 'dawn';
  healed: { river: number; grove: number; meadow: number; valley: number }; // 0..1
  pagesFound: PageId[];         // grove
  voicesRestored: AnimalId[];   // meadow
  cluesFound: ClueId[];         // keeper
  memories: { site: 'river' | 'den'; text: string; reply: string; at: string }[];
  seenFilms: FilmId[];
};
```

Events, all in the past tense:
- `GAME_STARTED`
- `BOOK_SHELVED`
- `GRANNY_BOOK_FOUND`
- `FILM_FINISHED`
- `ILLUSION_BROKEN`
- `JOURNAL_OPENED`
- `RIVER_MEMORY_OFFERED`
- `TRANSFORMED`
- `PAGE_FOUND`
- `VOICE_RESTORED`
- `VOICE_MISMATCHED`
- `CLUE_FOUND`
- `DEN_ENTERED`
- `DEN_MEMORY_OFFERED`
- `GRANNY_BLESSED`
- `DEDICATION_SHOWN`

Rules:
- The reducer is pure and ignores illegal events (with a dev warning).
- Each memory-offered event fires exactly once.
- **Checkpoints:** start of each chapter, plus after each memory offering. Physics state is never saved; respawn happens at the checkpoint spot.

## 5. Server routes

**`POST /api/forest`**: the forest's voice.
- **Body (zod):** `{ site: 'river'|'den'|'whisper'|'hint', memory?: string (≤2000 chars), sense?: string, chapter, sessionId }`.
- **Behavior:**
  1. Build messages from `AI_FOREST_VOICE.md`.
  2. Call `AI_BASE_URL/chat/completions` with `AI_MODEL`, `max_tokens` 120, temperature 0.8, and a 3 s abort.
  3. Post-filter: strip quotes and markdown, cap at 3 sentences, reject a banned list (Granny's name, illness words, "I am your grandmother").
- **Response:** `{ text, source: 'ai'|'fallback' }`. Any error returns the site's fallback line from `content/`, with HTTP 200.
- **Rate limit:** 30 calls per session per hour, in memory.

**`POST /api/memory`**: the keepsake.
- **Body:** `{ site, sense?, text, reply, sessionId }`.
- **Behavior:** insert with the service role key.
- **Response:** `{ ok }`. Failures are silent to the player; the client keeps a local queue and retries once on the next load.

**Supabase**
```sql
create table memories (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  session_id text not null,
  site text not null check (site in ('river','den')),
  sense text,
  memory_text text not null,
  forest_reply text
);
alter table memories enable row level security; -- no policies: only the service role can read/write
```

## 6. Asset pipeline

1. **Fetch.** Download raw sources into `assets-src/<kind>/<name>/` and record each in `assets/manifest.json`.
2. **Build.** `pnpm assets:build` does the following:
   - textures → KTX2 (UASTC for normals, ETC1S for albedo), resized per tier (1K and 2K)
   - meshes → glTF with meshopt and quantization
   - audio → Ogg Vorbis 96–128 kbps, with seamless loop points
   - films → H.264 MP4 at 1080p ~6 Mbps, plus a 720p variant for the low tier
3. **Sage.** Built in four steps:
   1. A Rocketbox `Female_Adult_*` (MIT) goes through `scripts/rocketbox-to-glb.py` (Blender CLI) to become a GLB.
   2. Outfit textures are repainted per outfit, the same approach as Island's `paint_outfit`.
   3. Quaternius UAL clips are retargeted.
   4. Glasses are a procedural mesh parented to the head bone.

   **Hair:** evaluate Rocketbox hair against the reference. If it's unacceptable, use a hair-card mesh. Spend Meshy/Tripo credits only per `CREDIT_SPEND_SHEET.md`.
4. **Fairy outfit.** If a Rocketbox repaint plus added skirt and cloak meshes can't reach the look, use a Meshy 6 Lite or Tripo generation, rigged with Mixamo and swapped in during the transformation shot.
5. **Size budget:** the bookstore ≤ 12 MB, the forest ≤ 40 MB, the films streamed separately (not counted). Measure with `pnpm perf`.

## 7. Key techniques

- **Terrain:** an authored heightfield (generated by a script from the layout spline and noise, Island's `gen-island` approach), with splat-blended Poly Haven layers (leaf litter, rock, moss, mud near water).
- **Vegetation:**
  - **Trees:** procedural (Island-style), or EZ-Tree tuned per species with 2–3 LODs and impostors beyond 60 m.
  - **Grass and litter:** GPU-instanced in camera-centered chunks (Michi-Neko `grass.js`, `instanced_chunks.js`).
  - **Wind:** TSL vertex animation.
- **Creek:** a mesh along the creek spline with a flowmap material and a `flow` uniform. Still state: mirror-like, with no player reflection (the planar or SSR reflection excludes the player layer), no foam, no sound. Running state: scrolling normals, foam where `flow` and rock proximity are high, and the audio emitter gain follows `flow`. Healing animates `flow` downstream along the spline parameter.
- **Glass material:** a TSL node mixing bark/leaf PBR with a refractive and iridescent glass term, using `glassAmount` per instance. A ringing audio emitter is tied to the average glassAmount.
- **Words to light:**
  1. Capture the journal text glyphs (canvas 2D) into a texture atlas.
  2. Spawn a GPU particle per glyph at its projected screen position.
  3. Curl-noise drift toward the target (riverbed or Bigfoot).
  4. Dissolve into `ember-300` sparks.
- **Time of day:** one driver interpolates sun direction, sky, fog, exposure, ambience mix and music state between beat presets from DESIGN_SYSTEM §3.
- **Quality tiers:**
  1. Probe the GPU adapter info and run a 2 s benchmark on the loading screen.
  2. Pick low, medium or high.
  3. The user can override in Settings.

## 8. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Sage's character doesn't read as her | Decide in Packet 2, with the author comparing side by side. Fallbacks: hair-card swap, then a Meshy generation. The camera stays mostly behind her. |
| WebGPU/TSL quirks on Safari or an old iGPU | Test on WebGL 2 from day 1 (`?webgl=1`); low tier disables SSR, refraction and shadows on foliage. |
| Video clips inconsistent | Every clip starts from a keyframe still made from the same character sheet. Use cuts and soft focus, not long close-ups. |
| AI says something wrong at a tender moment | Banned list, strict sentence cap, fallback lines, and the author approves the persona prompt. |
| Running out of 5-hour windows | Packets are ordered by risk. The cut order is in PRODUCT_SPEC §7. Every packet ends deployable. |
| Large downloads | Budgets enforced by `pnpm perf`; forest streams during films. |
