# Work Packets: Nov 17 → Nov 22

Each packet fits one Claude Code 5-hour window and ends **deployable**, with a preview URL and an updated `HANDOFF.md`. Two windows a day. Packets are ordered by risk: the hardest unknowns come first. Follow `../CODING_GUIDELINES.md §1` for the session protocol.

The **author's track** runs in parallel and appears at the end of this file.

---

### P01: Scaffold and engine core (Nov 17 AM)
- Next.js app, pinned versions, scripts (`dev`, `build`, `check`, `test`, `shots`, `perf`), `.env.example`, `.nvmrc`, Vercel preview working.
- `engine/core` ported from Island (MIT):
  - `WebGPURenderer` with WebGL 2 fallback
  - loop and input
  - tier detection
  - loader screen
  - postfx (tonemap, grade)
- Test terrain with heightfield colliders. A Rocketbox female placeholder with idle/walk/run (Quaternius UAL) and the third-person camera from DESIGN_SYSTEM §5.
- Debug API and URL params (`?spot`, `?tod`, `?tier`, `?webgl`).
- **Exit:** walk around a test field at 60 fps (high) on the Mac and on WebGL 2; `pnpm shots` produces images; preview URL live.

### P02: Sage (Nov 17 PM)
- Pick the Rocketbox body closest to the sheets. Repaint the three everyday outfits.
- Procedural round wire glasses.
- Hair: try the Rocketbox hair, then a curly hair-card mesh.
- Animation set from DESIGN_SYSTEM §6: idle variants, start/stop, turn, kneel, sit, write, hold lantern.
- Footsteps synced to the animation.
- Side-by-side shots against `references/character/`.
- **Exit:** the author sees a 20 s clip and says "that's her from behind". If not, list the fixes and decide whether to spend Meshy credits (escalate).
- **Done 2026-11-17:** see HANDOFF for the clip path and what is left (fairy outfit, approval).

### P03: The valley, layout and look (Nov 18 AM)
- Layout script:
  - creek spline
  - four sites + trails + side spots
  - steep valley edges
  - heightfield generation
  - splat-blended Poly Haven ground
- Trees per species (procedural or EZ-Tree) with LODs and impostors. Rhododendron thickets, ferns, moss, logs, boulders. Grass and leaf litter in instanced chunks (port from Michi-Neko). Wind.
- Sky, sun, fog and the time-of-day driver with all six presets.
- **Exit:**
  - The critic pass on `trailhead`, `river-bend` and `glass-grove` at morning finds no "first-minute" gap.
  - Perf budgets met on high and low.

### P04: Water, Hollowing and audio (Nov 18 PM)
- Creek flowmap material with a `flow` uniform (still → running, no-reflection-of-Sage in the still state). The waterfall.
- The Hollowing material system: global `hollow` and per-site `healed` uniforms. Desaturation, the glass tree material, papery blooms.
- Audio engine:
  - buses
  - ambience zones per state
  - positional creek and waterfall
  - footsteps by surface
  - the lowpass "hollow" filter
- **Shot player (SHOT_BIBLE):** a typed `CinematicShot` record (anchors, lens, actor, outfit, animation, light, forest state, handoff), a player that runs it live or at a fixed timestep for capture, and `pnpm capture-shot <id>`. Built on the existing camera `pose` mode, time-of-day presets and outfit swap, not as a second engine.
- **Proof R3:** the trailhead arrival rendered in-engine, ending exactly on the follow camera with control handed over.
- **Exit:** the `?debug` slider sweeps Illusion → Hollow → Restored at River Bend and it looks and sounds right in shots and a recorded clip; R3 passes the six-point shot review.

### P05: Story core, Journal, AI, Chapter 1 (Nov 19 AM)
- `game/story` reducer, events and checkpoints, plus unit tests. The Director with the `EngineApi`.
- Journal UI per DESIGN_SYSTEM §8.
- `/api/forest`, using Hive DeepSeek with fallbacks and the post-filter, plus tests.
- `/api/memory` and the Supabase table, plus tests.
- **Chapter 1 end to end:**
  1. Illusion.
  2. Break.
  3. Journal.
  4. Words-to-light.
  5. The river heals.
  6. The bloom burst.
  7. The transformation into the fairy outfit (placeholder fairy model allowed).
  8. The chickadee arrives.
- **Exit:** a full Chapter 1 playthrough works with AI on and with `?ai=off`; the memory row appears in Supabase.

### P06: Chapter 2, the Glass Grove, and the chickadee (Nov 19 PM)
- The chickadee guide: flight, perching near the next target, compass marker, whistle verb.
- Five note pages, each with a pickup, the page UI in Granny's hand, and a thaw ring. Grove restoration and the overcast → golden transition.
- Hint escalation (AI hint with a fallback).
- **Exit:** a playthrough from Chapter 1 through Chapter 2 with no softlock; critic pass on the grove.

### P07: Chapter 3, Meadow Hollow (Nov 20 AM)
- Four animals with idle loops, placed and animated. Voice wisps you can carry. Match logic (unit-tested), wrong-voice comic reactions, a hint after two misses, visual voice icons for accessibility. Meadow restoration.
- Free verbs: sit, skip stones (if time).
- **Exit:** the puzzle is solvable without hints and with hints; it reads as funny in a recorded clip.

### P08: Chapter 4 and Dawn (Nov 20 PM)
- Dusk → night transition, the lantern, fireflies. 6–8 tracking clues along a route, with the lantern brightening as Sage gets closer.
- The den behind the falls: memory jars, Bigfoot (free model or Meshy), the reveal camera shot. The den journal with the required prompt, and the AI reply on Bigfoot's behalf. Memory release (light rivers), valley color flood.
- Dawn:
  1. The walk to the creek.
  2. Granny's petal figure and her text.
  3. The chickadee lands on Sage's hand.
  4. The hidden memory writes itself onto the journal page.
  5. The dedication.
  6. The credits.
- `pnpm playthrough` scripted run.
- **Exit:** the whole forest plays start to finish with no softlock; playthrough green.

### P09: The bookstore, films, and the shell (Nov 21 AM)
- Bookstore interior per DESIGN_SYSTEM §7: Austen spines, *The Wildwood Whispers* staff pick, three shelving interactions, the chickadee at the window, the donation box, Granny's book.
- The film player (letterbox, skip after first view, subtitles), the note-text overlay on N6/N8, and the forest preloading during the films. In-engine shots (N1, D2, D3) play through the shot player.
- Title over a live forest shot. Menu: Continue/New, Settings, Your memories, Dedication, Credits. Save/continue at checkpoints.
- **Exit:** a cold load → title → bookstore → films → forest works on a fresh browser profile.

### P10: Integration and content lock (Nov 21 PM)
- Swap in all author text. The build fails if any `draft` text is reachable.
- Choose the production AI model (retention check) [D3] and set the Vercel production env vars.
- Polish pass from the critic's top 10 gaps across all spots. Music director cues for every beat.
- **Exit:** a full playthrough from title to credits; no drafts; perf budgets met.

### P11: QA (Nov 22 AM)
- Matrix:
  - Mac Chrome high
  - Mac Safari
  - WebGL 2 forced
  - low tier
  - the Windows laptop (the author runs it, guided by a checklist)
- Fix blockers only.
- Failure drills:
  - AI off
  - Supabase down
  - reload at every checkpoint
  - slow 3G load
- **Exit:** PRODUCT_SPEC §8 acceptance criteria 1–9 pass.

### P12: Freeze and ship (Nov 22 PM)
- The author plays it start to finish and signs off.
- Production deploy (on the author's yes). Tag `lkg-20261122`.
- Write `RELEASE.md`: the URL, how to reset progress, and a fallback (local build zip).
- Nov 23–24 are buffer days only: no new features.

---

## Author's track (in parallel)

| When | Task | Time |
|---|---|---|
| Nov 16 night | Read the credit sheet; start Flow clips if you like (N4 test, R1) | 20 min |
| Nov 17 | Create a Supabase project (free) and send the URL and service key to Vercel env vars. Check the Hive key has a credit balance. Make keyframe stills K-N3, K-R1, K-R3, K-D2 and run today's Flow clips | 60 min |
| Nov 17 PM | Review Sage's clip (P02 exit) | 10 min |
| Nov 18 | Flow clips; Intangible kitchen scene; character sheets CS-FAIRY, CS-BIGFOOT; Meshy/Tripo fairy if P02 says so | 60–90 min |
| Nov 19 | Write **Granny's note** (≤150 words) and the **five folk-tale pages** (~80–120 words each). Flow clips. Approve `AI_FOREST_VOICE.md` | 90 min |
| Nov 20 | Write **Granny's dawn words**, the **dedication** and **the hidden memory**. Flow retries | 60 min |
| Nov 21 | Lock the films. Review the preview end to end | 60 min |
| Nov 22 | Windows laptop test; final sign-off | 60 min |
| By Nov 24 | Finish the story | — |
