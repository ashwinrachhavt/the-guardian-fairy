# Coding Guidelines and Working Environment

Core document, loaded every session. It defines how code is written, how the environment is reproduced, and how an agent proves its work. The stack and module design are in `specs/TECH_SPEC.md`. What to build and in which order is in `specs/WORK_PACKETS.md`.

---

## 1. Session protocol (every agent, every window)

1. **Start:**
   1. Read `.agents/HANDOFF.md`.
   2. Run `git status` and `git log -5`.
   3. Run `pnpm install --frozen-lockfile`.
   4. Run `pnpm check`.

   If check is red, fix that first.
2. **Pick one packet** from `specs/WORK_PACKETS.md`. Work only on it, and write its exit criteria down before starting.
3. **Work in small verified steps.** After each meaningful change, run the game and look at it. Use the `shots` harness, not your imagination.
4. **Before the window ends**, at about 4h30 into a 5-hour window, whether or not the packet is finished:
   1. Commit.
   2. Push.
   3. Deploy a preview.
   4. Rewrite `.agents/HANDOFF.md`: what is done, what is in progress, the exact next step, known bugs, and the preview URL.

   A window that ends without a handoff is a failed window.
5. **Escalate to the author only for:**
   - story canon not covered by `specs/DECISIONS.md`
   - spending credits or money
   - production deploys
   - widening scope

   For everything else, decide, record it in HANDOFF, and keep going.

## 2. Reproducible environment

- **Node:** the version in `.nvmrc` (Node 24). Package manager: **pnpm**, version pinned in `package.json#packageManager`. Never use npm or yarn.
- **Exact versions:** no `^` or `~` in `package.json`. Lockfile committed. Upgrades happen only in a dedicated commit.
- **Env vars**, all listed in `.env.example`, never committed with values:
  - `AI_PROVIDER`
  - `AI_BASE_URL`
  - `AI_API_KEY`
  - `AI_MODEL`
  - `SUPABASE_URL`
  - `SUPABASE_SERVICE_ROLE_KEY`

  Client-exposed vars must be prefixed `NEXT_PUBLIC_` and must never be secrets.
- **Scripts** (`package.json`), which are the only supported entry points:

| Script | Does |
|---|---|
| `pnpm dev` | Next.js dev server on a fixed port (3100); fails if the port is taken |
| `pnpm build` | Typecheck, then production build |
| `pnpm check` | Typecheck, lint, unit tests. Must pass before every commit |
| `pnpm test` | Vitest unit tests |
| `pnpm shots` | Playwright: opens fixed camera spots × times of day × tiers and writes PNGs to `artifacts/shots/<timestamp>/` |
| `pnpm perf` | Playwright: frame time p50/p95/p99, draw calls, triangles per spot and tier, written to `artifacts/perf/` |
| `pnpm playthrough` (from P08) | Playwright: scripted full run using the debug API, asserting every chapter completes |
| `pnpm assets:build` (from P03) | Raw sources in `assets-src/` → optimized runtime files in `public/assets/` (KTX2, meshopt, Ogg) |

- **Deterministic URLs** for testing and screenshots. These are honored in dev and preview, and ignored in production unless `?debug=1`:
  - `?scene=bookstore|forest`
  - `?chapter=1..4|dawn`
  - `?spot=<name>`
  - `?tod=morning|overcast|golden|dusk|night|dawn`
  - `?tier=low|medium|high`
  - `?seed=<n>`
  - `?freeze=1`
  - `?hud=0`
  - `?ai=off`
- **Debug API**: `window.__sage` in dev and preview, which can:
  - teleport, set the time of day or chapter
  - complete the current beat
  - dump state
  - toggle colliders
  - report renderer info

## 3. Architecture rules

- **Three layers, one direction of dependency:** `engine/` (three.js, no React) ← `game/` (story state, chapters, rules; no three.js imports except through engine interfaces) ← `app/` and `ui/` (Next.js and React). React never touches three.js objects. The engine never imports React.
- **One source of truth for story state:** a typed, pure reducer in `game/story/`. Events are named in the past tense (`RIVER_MEMORY_OFFERED`, `PAGE_FOUND`). The world reads state and reacts; it never keeps a parallel truth.
- **Content is data:**
  - All player-facing text lives in `content/` as typed modules keyed by ID, with a `status: 'draft' | 'approved'` field.
  - The build fails in production if any `draft` text is reachable.
  - Author-owned text (note, folk tale, Granny's words, dedication, hidden memory) is never edited by agents except to fix formatting.
- **No per-frame React state.** The engine runs its own `requestAnimationFrame` loop. The UI subscribes to coarse events such as `prompt-changed` and `chapter-changed`.
- **Server boundary:** AI and Supabase calls go only through `app/api/*` route handlers. Validate request bodies with zod, rate-limit per session, never log memory text, and return a fallback on every error path.
- **Reuse before writing:**
  - Port proven systems from the MIT references (Island, Michi-Neko) into `engine/`, keeping their licence headers.
  - Add a line to `CREDITS.md` naming the source file.
  - Rewrite them in TypeScript to our conventions, but don't redesign working algorithms.

## 4. TypeScript and code style

- **Strict mode,** `noUncheckedIndexedAccess`. No `any`; use `unknown` and narrow. No non-null `!` except on DOM roots with a comment.
- **Model the domain:** use discriminated unions for chapter, beat and time-of-day states, and exhaustive `switch` with an `assertNever` default.
- **Functions and files:**
  - Small functions and named exports.
  - One concept per file.
  - Files over ~400 lines get split along a real seam.
- **Naming:** say what it is in the domain (`creekFlow`, `glassAmount`, `voiceWisp`). Avoid `data`, `info`, `manager` and `handler2`.
- **Units:** meters, seconds, radians, and Y-up. Name units when ambiguous (`fadeSeconds`).
- **Comments** explain *why*, never *what*. Delete commented-out code.
- **No speculative abstraction:**
  - No plugin systems, ECS, generic event buses or config-driven engines.
  - Three similar call sites earn a helper; two do not.
- **Errors:** fail loudly in dev (throw), degrade gracefully in production (fallback and log). Never swallow an error silently.

## 5. three.js and performance rules

- **Renderer:** `WebGPURenderer` with automatic WebGL 2 fallback. Write materials in **TSL** (node materials) so one shader path serves both backends. Test both by forcing `?webgl=1` in `pnpm shots`.
- **Budgets per tier** (enforced by `pnpm perf`):

| | High (Mac) | Low (Windows iGPU) |
|---|---|---|
| Frame time p95 | ≤ 16.7 ms | ≤ 33 ms |
| Draw calls | ≤ 400 | ≤ 200 |
| Visible triangles | ≤ 1.5 M | ≤ 500 k |
| Textures | ≤ 2K, KTX2 | ≤ 1K, KTX2 |
| Shadows | 2 cascades, 2048 | 1 cascade, 1024 |
| Pixel ratio | ≤ 2 | 1 |

- **Instancing and allocation:**
  - Instance everything repeated: trees, grass, rocks, ferns, flowers.
  - No per-frame allocations in hot paths; reuse vectors.
  - Update uniforms, never rebuild materials.
- **Disposal:** dispose geometry, materials and textures when a scene unloads (bookstore → forest).
- **Downloads and loading:**
  - Total compressed download is ≤ 60 MB, with ≤ 10 MB before the title screen is interactive.
  - Stream the forest while the films play.
  - Compile shaders behind the loading screen.
- **Asset rules:**
  - Raw sources stay out of git (`assets-src/` is ignored).
  - Runtime assets go through `pnpm assets:build`.
  - Every asset gets an entry in `assets/manifest.json` (source URL, author, licence, bytes) and in `CREDITS.md`.

## 6. Testing and proof

- **Unit tests (Vitest):**
  - the story reducer (every event, every illegal transition)
  - content validation (no missing IDs, no reachable drafts)
  - save migration
  - AI route fallbacks
  - the voice-swap puzzle logic
- **Behavior over implementation:** test what the player experiences (state after events), not private functions.
- **Visual proof is mandatory for visual work:**
  1. Run `pnpm shots` before and after.
  2. Put both into `artifacts/`.
  3. Look at them yourself.

  Never claim something "looks good" without screenshots.
- **The critic pass** at the end of every packet with visual changes:
  1. Spawn a separate agent that did not write the code.
  2. Give it the shots and the references in `DESIGN_SYSTEM.md §9`.
  3. It lists concrete gaps (lighting, density, materials, scale, animation, UI) ranked by "would Sage notice in the first minute", with no praise.
  4. Fix the top gaps, then record the remaining ones in HANDOFF.
- **Playthrough:** `pnpm playthrough` must pass before any merge to `main` from Packet 8 onward.

## 7. Git and deploy

- Branches: `main` is always deployable. Packet work goes on `feat/p<NN>-<slug>`, merged to `main` by fast-forward or squash once `pnpm check` and the packet's exit criteria pass.
- Commits are small and imperative ("Add creek flow uniform and still-water state"). Never commit secrets, raw assets, `artifacts/` or `.env*` (except `.env.example`).
- Every push to a branch produces a Vercel preview. **Production deploys only with the author's yes.** Tag the last known good production deploy `lkg-YYYYMMDD`.

## 8. Privacy

- Her memory text is sent only to the AI route and the Supabase route. It never goes to logs, analytics, error reporting or test fixtures.
- No analytics or third-party trackers.
- Real photos of Sage never leave the author's machine or go into the repo. Only AI character sheets are used as generation references.
