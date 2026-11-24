# Handoff

**Last updated:** 2026-11-23 evening (the gift is Nov 24).
**State:** branch `feat/p11-load-and-hunt`, pushed. `pnpm check` passes (282 tests, 1 skipped). Pull request 10 (this branch as of Nov 20) is already merged into `main`; today's work is not on `main` and no pull request is open for it. Merging it is a production deploy and needs the author's yes. The harness ran against `next start -p 3131` with `BASE_URL`.

## 2026-11-23: the author's last play, and what changed (read this first)

The author played the build and asked for: the name "Sage - The Guardian Fairy"; a real treasure hunt (things far apart); different, more fun grove and meadow missions; fast staff magic once she is the fairy; a live Bigfoot in place of the "ridiculous" one; the forest greeting Sage; voiceovers; better text at the river and on the notes (both the words and the look). They gave a yes to spend Higgsfield credits on Bigfoot and the voices (about 67 of 3,000 spent) and chose the preset voice "Opal". Nothing here has a DECISIONS entry yet: add E30 onward from this section.

- **Title.** `app/layout.tsx`, and "The Guardian Fairy" under "Sage" on the loading screen and the credits.
- **The forest's voice.** `content/voice.ts` (`VOICE_LINES`, `voiceFor`, `FOREST_GREETING`), `content/voice.manifest.ts` (written by `tools/voice/sync.mts` from `assets-src/voice/<id>.mp3`), `Ambience.speak` (the world drops about 6 dB under a line), `EngineApi.speak`. `ui/GameCanvas.tsx` speaks any line passed to `say` or shown as a journal prompt when a recording of those exact words exists; a reworded line falls silent, it never speaks old words. 22 lines are recorded. The greeting is said after shot R3 on a fresh arrival only (`Director`). The forest's live AI replies stay text. Granny has no voice.
- **The keeper.** `engine/actors/keeperFigure.ts` and `Den.setFigure`: a rigged GLB (`public/assets/character/keeper/keeper.glb`, 2.6 MB, about 30k triangles, Meshy 7 image-to-3D from a GPT Image A-pose made from the author's portrait; sources in `assets-src/character/keeper3d/`). One seated clip at 0.55 speed; the three poses are bone turns in `POSES` laid over it; `window.__sage.keeperTune({Bone:[x,y,z]})` and `scripts/keeper-look.ts` are for finding angles. He sits on a procedural stone (`seatStone`). The relief (`keeperRelief.ts`), the stand-in and the three portrait textures are deleted. DECISIONS E29 is superseded.
- **The hunts** (helper branch merged): grove hides at the trailhead stump, the first pool, the sitting rock, a fallen tree on the west bank, and the laurel by the grove; the frog, raven and hummingbird wander to the grove pool, the river bend rock and the ford during the meadow chapter and come home when every voice is its own. `content/meadow.ts`, `tests/game/hunt.test.ts`, `scripts/meadow-hunt.ts`. Animals and grove objects are culled by their own distance.
- **The staff** (helper branch merged): `PROJECTILES` in `engine/powers/rules.ts` (ember before the transformation, bolt after: 70 m/s, straight, 45 m, 0.25 s), `Projectiles.ts`, `StaffBolts.ts`, `engine/player/staff.ts`, `staffPose.ts`, `armHold.ts`. Left hand holds the staff; the right still carries.
- **Text look.** Larger forest line, verse slip, note page and objective pill (`ui/*.module.css`).
- **Sent to the author:** an email with ten reference images and a five-shot prompt for an end-credits film they will make in Intangible. If MP4s come back they go behind the credits (not built).

**Weak or not verified.**
- No audio has been heard by an agent: every browser run is muted. Voice level over the creek is for the author's ears. Line durations: several recordings (about 11.6 s) run longer than their on-screen seconds.
- The keeper: only one hand comes forward in `open`; low tier and the view through the falls by day not checked; no shadow or rim tuning for night.
- Hunts: no decoys; the stone and feather hide 26 m apart; the frog is hard to see; low and medium tiers not run in a browser; `scripts/first-time.ts`, `missions-d.ts`, `polish-stills.ts`, `camera-review.ts`, `characters-shots.ts`, `powers-shots.ts` still aim at the animals' home spots.
- Staff: no still of it arriving in the transformation; a thicket close on her left catches a bolt; straight bolts stop on trunks at range; the foot floats about 8 cm.
- No critic pass, `pnpm perf`, Safari, or low-tier run on any of today's work.

**Later the same evening.**
- The author said "yes draft em": Claude drafted the five folk-tale pages (`content/note.ts`), Granny's dawn words, the hidden memory and the dedication (`content/ending.ts`), and the author approved all of them as written, then approved every other draft line in `content/`. `RELEASE=1 pnpm check` passes (283 tests). The river verse was rewritten first ("Listen with your whole heart, as water does…").
- The author's five Intangible clips play silently, in order and looping, behind the credits: `E01` to `E05` in `assets-src/films/` (540p, about 27 MB), film id `morning`, slot `credits` in `content/films.ts`, `CreditsFilm` in `ui/Ending.tsx`. This takes `public/assets` past the 60 MB budget; the clips load only at the credits.
- `pnpm playthrough` passes (59 checks) on the tip. It failed once at the den because the script placed her while a walk was still running; the script now waits for the walk to end.
- Not seen on screen by an agent: a note page (the playthrough's still misses it) and the dedication.

**Exact next step:** the author plays the preview with sound on and says go; then merge to `main` (a production deploy) and tag `lkg-20261124`.

## 2026-11-20: the load on the GPU, and the grove as a hunt (read this first)

The author played the build and said: the graphics are good; the GPU and the fans run too hard; the stones game and the pages are approved; the grove's things lie together, so there is no hunt. They pasted their full story (five chapters, ending at the mouth of the cave) and asked for the game to match it as far as possible, with missions that are fun, hard to think through and personal.

**The load (DECISIONS E26).** Measured with `scripts/load.ts` on a production build, headless Chromium on this Mac's GPU (M5 Pro, 24 GB), at the author's screen size (1512 x 982 points at 2x), high tier, story mode:
- Before: 5.94 megapixels a frame, 24 to 36 frames a second with the GPU flat out. Throughput stayed near 160 megapixels a second at 1.5, 3.3 and 5.9 megapixels, so the limit is pixels shaded, not triangles or the CPU. Memory is small: about 130 MB of JavaScript heap and under 350 MB in the GPU process. 24 GB is not the limit.
- One at a time at 5.94 MP (one run each, another project's tests were loading the machine): no multisampling saved about 12 ms a frame, no occlusion about 17 ms, no bloom about 12 ms; with all three off a frame still took 17 ms.
- After: 2.80 megapixels, 60 frames a second, p95 16.8 ms at the grove and the meadow. The river bend dipped once to 2.17 megapixels (the governor reacting to load-time stalls); it grows back after about 12 s of steady frames.
- What changed: `engine/core/pacing.ts` (frame pacer at 60, resolution governor, pixel budget), `Engine.ts` (occlusion 8 rays, bloom chain at a quarter size, a sharpening pass after the grade, `covered` and `still`), `quality.ts` (new knobs; `?knobs=name:value,...` replaces any of them for measuring).
- The look: stills of the same frozen frame are in `artifacts/perf/` (old, new, new with sharpening). The new picture is a little softer in a full-size crop; sharpening brings most of it back.
- **Not measured:** the author's own Chrome on the 120 Hz panel (headless Chromium ticks at 60), Safari, and the Windows laptop. Uncapped cost at the new settings is about 13 ms a frame at the meadow, so at 60 a second the GPU still works about four fifths of the time in this harness. If the fans still run, the next lever is the scene's own shading (17 ms at 5.94 MP with every pass off): foliage overdraw and the ground and leaf shaders. `?knobs=pixelBudget:2.2` is a quick test of a smaller picture.

**The grove hunt (DECISIONS E25).** `GROVE_HIDES` in `layout.ts`, `engine/world/valley/hides.ts` (`hidingSpot`, pure, tested on all three densities), `game/groveObjects.ts`. A stump, a boulder and a log are stood at their hiding places after the scatter, using no random numbers, so nothing else in the valley moved. Stills: `artifacts/missions/hunt/` (`scripts/grove-hunt.ts`).
- Weak: the stump is a low dark stump, not a cut one with rings. The bloom and the feather lie near the mist at the grove's south end. The bloom is not yet the one pink thing in the grey laurel. The chickadee does not help with the hunt (PRODUCT_SPEC §5.5 says it hints).
- Draft lines for the author: the five `where` lines in `content/trials.ts`.

**The keepsakes (DECISIONS E27), built the same evening on the author's yes.** `content/keepsakes.ts`, `game/keepsakes.ts` (`Keepsakes`, `withSharedZones`), `engine/fx/Keepsakes.ts`, four new `EngineApi` calls. Their zones are added after each mission's own, so a mission's prompt wins where they overlap. `scripts/keepsakes.ts` plays all three and writes stills to `artifacts/missions/keepsakes/`.
- The bark boat: at the river bend from the grove chapter on, also in free roam. The four lines are said the first time in a session only.
- The lighter: the prompt follows her from nightfall. On a save resumed part way up the trail the lantern is already lit.
- The memory lights: four, beside the trail between his signs. The moments come in the story's order whichever light she reaches first. Taking them is not saved: a reload sets them out again.
- Not checked: the natural walk from the meadow's transformation into the night (the check used a saved night); the low tier; whether a memory light can fall in a thicket on some tier (the zone is 2.6 m wide, so it stays reachable). No sound was made for these: the lighter uses the shop's switch click, the light the "found" cue, the boat the "water" cue.
- For the author: the three prompts are drafts; Granny's lines are yours, copied from chapters one, four and five. PRODUCT_SPEC G3 says the game does not contain the story: these eleven short lines are the exception you asked for.

**The cave and the keeper (DECISIONS E28, E29), built the same night on the author's word.**
- The cave: `DEN_CAVE` and the moved `DEN`, `DEN_LEDGE` and `PLUNGE_POOL` in `layout.ts`; `engine/world/valley/denCave.ts` (rock blocks worn round, bedded and warped; colliders; `underCaveRoof`); `creek.ts` carries the water over the roof and drops it from the lip. The shelf is 2.5 m above the den's ground: about 1.5 m above the banks and 3.6 m above the pool's bed, so it cannot be hopped and can be risen to anywhere across the mouth. Under the roof her levitation stops 2 m below the rock. Stills: `scripts/cave-shots.ts` → `artifacts/cave/`.
- The keeper: `engine/actors/keeperRelief.ts` (pure, tested) and `Den.setPortraits`. Stills from four sides: `scripts/keeper-shot.ts` → `artifacts/keeper/`.
- Low tier: the rock is cut at 1 m and the keeper on a 64-cell grid, neither casting shadows. `pnpm perf --spots=falls,den`: high 211 draws, 1.29 to 1.37 M triangles; low 140 draws, about 420k.
- Moved with the pool: the dawn spirit (`DAWN_SPIRIT`, over the pool's east edge), the cairn, the skipping pool, the last stretch of the keeper's trail, two free-roam finds (now inside the cave), the release camera (`RELEASE_VIEW`, looking in past the edge of the falling water).
- Weak: from behind the keeper is a rounded furry mass with no shoulders or head shape. Seen from outside by day he shows through the water. The cave's inside faces are one-sided, so a camera pushed into a wall sees out. The back of the cave is plain. The released lights can clip the roof's lip on their way out. The ledge's own dressing (ferns, boulders) was not re-laid for the cave. Not checked: the map's drawing of the den, Safari, the release and dawn on the low tier.
- Draft lines changed: `toTheKeeper` and `ledgeHint` in `content/objectives.ts`.

**The author's story against the game, still open** (for the author to settle; none of it is built):
1. Healing costs Sage a memory for a moment (the name of the town). Nothing in the game shows a cost.
2. The fawn calls and the doe does not answer, until the creek runs. The meadow's deer could carry this.
3. A rabbit-man guides her in the story; the game's guide is the chickadee (S12). The story has a library; the game has the bookstore (frozen, E16). Granny has a face and speaks at the creek in chapter five; the game keeps her faceless until dawn (S14).
4. The story heals the creek with the brass key; the game uses the word-stones and her written memory (approved).

**Exact next step:** the author plays the preview in their own Chrome and says whether the fans are quiet; then a true sculpted keeper if they want one (image-to-3D from the reference sheet: credits, so their yes); then the Nov 21 polish list and a critic pass (none has run on today's changes).

## 2026-11-19 night: third wave merged (read this first)

Branch `feat/p10-valley-map` at 0e1d287, **pushed**; it is pull request 8 into `main`. Merging that pull request is a production deploy, so it needs the author's yes. `pnpm check` passes (216 tests).

Merged since the pause:
- **K, characters and controls:** orb reticle with aim assist (`pickAimTarget`, 15°/22 m), a stronger Listen dim, the ledge guidance, the deer at real scale with a coat, the keeper card graded and shown only in his chapter and at dawn, the dress readable at night with a lantern fill (`sageFill`).
- **I, camera:** foliage fades near the lens (`viewClearance.ts`), free roam starts on the bank below the falls (`WANDER_ENTRY`), the transformation is lit and circled, the release has its own camera, and the camera glances at the animal on a wrong voice.
- **H, perf:** objects past a distance are hidden (`reach.ts`), the hair bloom and chickadee meshes are merged, small parts cast no shadows. The low tier is inside budget except free roam at the meadow (500k triangles after J, limit 500k).
- **L, Granny:** she now reads as a woman of light (outline-weighted lights, raised hand, bloom at her chest), at `DAWN_SPIRIT` beside the plunge pool, with `SHOT_CLEAR` fading foliage during the shot.
- **J, ground:** the creek's width varies, with wet banks, cobbles, boulders and white water; a plunge pool; irregular stepping stones; leaf cover, ferns and rhododendron in the grove; night ground no longer reads as snow.

**Not verified on the combined tip:** no full `pnpm playthrough` has run on 0e1d287. Each helper's ran on its own base (the last was on c32c297 plus J's first fix). Run one before anything else.

**Open, ranked:**
1. A playthrough on 0e1d287.
2. Low-tier free roam at the meadow: 500k triangles, at the limit. Cheapest cuts: the word-stones' 10 shadow draws and the guardian pieces casting shadows.
3. Possibly slower high tier, uncapped: 12–15 ms against 6–10 ms earlier. Suspect `sageFill` evaluated at zero intensity. Needs an A/B in the same browser.
4. The plunge pool reads as a dark slab: rocks at its rim.
5. Granny's bowed head reads as a crown.
6. The keeper is still a flat card.
7. A thicket behind Sage can still pull the camera into her hair.
8. The keeper chapter's opening frames on a trunk.

Not tested: Safari (the author chose to skip the WebKit install; play the preview in Safari once by hand). The harness never uses the author's Chrome.

Still the author's: Granny's dawn words and the hidden memory (placeholders on screen); wording to teach Q and click (a reticle now shows); names for the orb and levitation; the two weak riddles; the draft lines; whether "Songwater Creek" and "Laurel Cove" are canon; the den on a ledge, not a cave.

## 2026-11-19 late: paused at the usage limit (resume here)

Merged on `feat/p10-valley-map` (27175fd, NOT pushed past a789652): G's polish (ledge as layered mossy rock, jars heaped, continuous Listen thread, papery Hollow petals, leaf shapes, the raven's reaction, a still chickadee while guiding) and 17fcd46 (the harness launches Playwright's cached headless Chromium on the real GPU, WebGL2 path; **never the author's Chrome**, which they forbade). `pnpm check` passes (196 tests).

The critic's ranked report of 25 gaps was returned in chat. Its evidence is in `artifacts/critic/2026-11-21/` (gitignored; the folder name is the critic's label, it ran on Nov 19).

**Paused helpers.** Their work sits on local branches in `.claude/worktrees/agent-*`. Each needs a rebase onto 27175fd, then one verification run, a review of its stills, and a merge:
- **H, performance** (`worktree-agent-a061ba5c16ab2ea1a`, 7 commits, clean): perf broken down by pass, the den, animals, grove objects and falls mist drawn only within reach, the chickadee as one mesh, hair blooms merged. Story mode is inside budget on both tiers by its last word; free-roam perf and WebKit are not measured yet.
- **I, camera and framing** (`feat/p10-camera-framing`, last commit "WIP paused…", unverified): foliage near the lens, the Keep wandering spawn, the Granny dawn camera (the ledge stands between the camera and GRANNY_SPOT: fix it with the camera, not the rock), the transformation, the meadow opening, the release, and a camera glance at wrong-voice reactions (it was mid-way through this).
- **J, creek and ground** (`worktree-agent-a83090ce5e43ab09f`, a large "WIP paused…" commit, unverified): the creek's width, banks and boulders, the plunge pool, stepping stones, the grove floor, night ground. It was waiting for the lock.
- **K, characters and controls** (`worktree-agent-af7d4702c49462c47`, 22 commits, clean, final stills/playthrough not run): orb reticle and aim assist, a stronger Listen dim, the ledge guidance, the deer at real scale, the keeper graded and kept to his chapter, the dress at night with a fill light, raven stump bark.

**Rules for resuming:** one browser at a time through the lock `mkdir <scratchpad>/browser.lock`; only `launch()` from `scripts/lib/browser.ts`; stop dev servers when idle. Three Chromes at once overheated the Mac.

**Still the author's:** Granny's dawn words and the hidden memory (bracketed placeholders show on screen); wording to teach Q and click; names for the orb and levitation; the two weak riddles; the draft lines; whether "Songwater Creek" and "Laurel Cove" are canon; the den on a ledge versus a cave behind the falls.

## 2026-11-19: scope plan and the powers (read `specs/SCOPE_PLAN.md` first)

**Agreed with the author:** decisions E20 to E24. Sage earns a power at each trial and needs it in the next chapter; she starts missions herself; hard means thinking, never reflexes; levitation, not flight; free roam after the credits with 20 mushrooms and 20 stones; no retention mechanics in the gift. The gift studio idea is parked in `docs/ideas/gift-studio-brief.md`. Film guidance for ChatGPT (fewer, longer takes chained on shared frames) is in `prompts/chatgpt-film-context-v3.md`.

**Built and merged today:**
- **Movement and levitation** (`engine/player/movement.ts`, `floatPose.ts`, `CameraRig`): five explicit states; hold Space in the air to rise to the ceiling (4 m, 8 m after dawn), release to glide. She floats upright with her legs trailing, and the camera pulls back about 1 m. The mist wall, trunks and thickets still block her at any height.
- **Powers** (`engine/powers/*`, `game/story/powers.ts`, save v6): Listen (hold Q; ember traces within 6 m, or 18 m after the transformation), ember orb (click; `api.orbs.onHit`), levitation. Earned at the river, the grove and the transformation. Shaders compile behind the loading screen.
- **River:** word-stones go in verse order. The bank stones are laid 4 to 9 m from the bend (`WORD_STONE_*` in `layout.ts`). The on-foot bot takes 106 s including the arrival.
- **Grove:** no riddle cards remain. Each tree says its riddle in the world, and she carries the right object to it (`game/groveObjects.ts`). Listen traces sit under each object.
- **Meadow:** catch a voice with E and send it home on an orb; Listen shows marks toward each owner (`game/meadowVoices.ts`).
- **Keeper:** signs only count once seen under Listen; two dark stretches need an orb's light; the den sits on a ledge about 3.1 m up, reached only by levitating (`denLedge.ts`); six jars are broken by orb (`game/keeperTrail.ts`). Shared hint ladder in `game/hints.ts` (60 / 90 / 120 s).
- **Free roam** (`game/wander.ts`, `wanderFinds.ts`, `engine/fx/Finds.ts`, save v7): "Keep wandering" on the credits; 20 mushrooms (glow under Listen), 20 stones (7 on high rocks, reached by levitating); the fairy ring at the sitting rock (river bend clearing) and the cairn at the falls plunge pool; counts on the map.
- **Orb reactions everywhere:** thicket petals, leaves from healed trees, and the chickadee flits off.
- The held book is at real size (`HELD_SCALE` 0.72).

**Open for the author:**
- Wording to teach Q and click; on-screen names for the orb and levitation.
- The weak riddles: echo → feather, footsteps → frond.
- All new lines are draft: `content/objectives.ts`, `content/wander.ts`, `OBJECT_NAMES`.
- A line at the fairy ring or cairn, or none.
- **Canon check:** the den is now on an open ledge beside the falls, not a cave behind it.

**Known gaps (Nov 21 polish):**
- The den ledge reads as one big flat blue slab.
- The raven's wrong-voice reaction is too small to read.
- The wisp's glow tints her hair pink at the shoulder.
- The Listen thread is dotted, not continuous.
- The chickadee flits off during the meadow puzzle.
- Thickets throw pink petals in the Hollow.
- Leaves are ovals.
- The low tier was already slightly over budget at the ending (meadow 221 draws).
- B measured p95 at about 33 ms headless under shared GPU load: needs a headed run on the Mac and in Safari.
- No critic pass yet.
- The false trail (a Could) is not done.

**Exact next step:** push, deploy a preview, have the author play it. Then the Nov 21 day from SCOPE_PLAN §8: the polish list above, a headed fps check in Chrome and Safari plus the low tier, and a critic pass. **Run browser jobs one at a time:** three headless Chromes at once overheated the author's Mac.

## 2026-11-18: reconciliation with the author (what was wanted against what is built)

**The author's verdict:** the bookstore's missions are liked. The forest, as they played it (production, 36 commits behind this branch), was a grey open world with no prompts and nothing to do. Decisions, all "yes" from the author, are in DECISIONS E16 to E19 and V1a:
- Forest play first. Bookstore, night film and Drive frozen as they are. Skip-stones and whistle dropped. The Dream film was dropped, then restored the same evening: the author makes it with ChatGPT on Higgsfield (D00 to D08). Rules to hold it to are in chat and in SHOT_BIBLE §1 (Granny is petals and light, no lines for her, the game's own Hollow). D00 (falling asleep) is in as the last shot of the night film, trimmed 1.3 s because it sets the book down a second time. Night plates for the dream and meadow plates for F1 to F4: `scripts/film-plates.ts dream|naming` → `assets-src/films/stills/`. Bigfoot stays a card unless time is left. Freeze Nov 22 holds.
- Missions in the world, like the bookstore: word-stones carried to stepping stones at the river (replaces the verse card); objects brought to the glass trees (replaces the riddle cards).
- The arrival grows from about 30 s (56 m to the `river-approach` zone) to about two minutes with small things to do, and the Hollowing reveal gets an authored camera move. The mist wall stays; each opening becomes a moment.
- The look is a storybook-ideal Smokies (DESIGN_SYSTEM §1). There is no colour-grade stage yet: `engine/core/Engine.ts` has tone mapping, bloom 0.18 and a vignette only.
- PRODUCT_SPEC has a banner for these changes; its sections are not rewritten yet.

**Done today:**
- Films: the author's regenerated B05, B06 and B07 (keyframes K1, K2, K3) replace the old takes, which are kept in `assets-src/films/superseded/2026-11-17/`. They join untrimmed with soft cuts (`content/films.ts`). "Closing Time" played through all eleven shots in the browser with no errors, about 47 s. B07 ends blue and dim and B08 (older) opens with the lamp bright: a long dissolve covers it.
- A fourth film slot: `Film.at` is `'opening'` or `'naming'`; shots F1 to F4 play in the meadow after the third trial, before the forest's line and the transformation (`Director.healMeadow`), and only appear in the Films menu once seen. With no F files nothing changes. **Not verified in play:** no F clips exist yet. The film title "The Forest Comes to Her" is the author's phrase used as a placeholder.
- `prompts/forest-comes-to-her.md`: still and video prompts for F1 to F4. **Next for the film:** capture the four meadow plates in-engine (`F1-plate.png` to `F4-plate.png` in `assets-src/films/stills/`); the author makes the stills and clips.
- gstack upgraded to 1.101.0.0.
- Keep previews silent: the author hears browser playback on their AirPods.

**Done 2026-11-18 evening (three helpers in parallel, reviewed; check, playthrough 31/31 and the on-foot run pass on the combined work):**
- **River mission (E17):** the verse card is gone. Five word-stones on the bank, carried to stepping stones at the bend (`game/riverStones.ts`, `engine/fx/WordStones.ts`, events `WORD_STONE_LIFTED` / `WORD_STONE_PLACED`, save v4). Stills: `artifacts/river-stones/`. The helper's choices, not yet confirmed by the author: any order (E17 says in order); set from the bank, the stepping stones are not solid; an 18 s wait before the waypoint points at a stone (`STONE_HINT_SECONDS`). Weak: her arm is not posed to carry, the glowing place hides behind her, the stepping stones are plain discs that ignore the Hollow, the verse card straddles the letterbox, the labels are Georgia italic.
- **Storybook look (V1a):** a grade in the post chain (`engine/core/grade.ts`, off where hollow), retuned morning, golden, dawn and night, fuller rhododendron trusses, a grassy flowered meadow with no ground stripes, a creek that reads as water. Before/after: `artifacts/look/`. Weak: the trailhead floor is still orange litter; periwinkle stays pink in the Hollow; oversized periwinkle and daisy; saplings in a row; florets like paper pinwheels up close; dark flat night foreground. Triangles are over budget (high 2.1 to 2.7 M against 1.5 M), as before this pass plus about 5%; fps reads 60 (capped). Not checked: the bookstore after the grade change, light transitions, a half-spread healing.
- **Props:** nine Poly Haven models in `public/assets/veg/props/` (3.7 MB), placed by the look pass; the log, stump and boulders are standable. Poly Haven has no feather, acorn, bloom, river stone or mushroom: the grove's five objects must be built in code. `tools/fetch-polyhaven.mts` now merges alpha; the existing fern, sorrel and moss were not re-baked.
- **Dream:** D01 (she wakes on the moss by our river bend, pajamas) is the first shot of "The Forest Calls". The author's pull request 7 from ChatGPT was closed unmerged. Dream plates were recaptured with the new look; the first set is in `assets-src/films/stills/dream-v1-2026-11-18/`.

**Done 2026-11-18 night (second round of helpers; check and playthrough 39/39 pass on the combined work; the on-foot run passed on the arrival helper's final code):**
- **Arrival and openings (E18):** `game/arrival.ts`. The chickadee leads from the trailhead; two optional joys (pick a bloom, which goes in her hair; look up into the canopy); events `JOY_FOUND`, save v5. The reveal fires at the water's edge with a held camera look; each of the three levels opens with the camera lifting toward the parting mist (`Director.openWay`). Short of what the author approved: the arrival is 45 to 50 s, not two minutes (70 m of trail); colour closes inward on the bend and reads as a fade (an outward drain needs an inverse ring in `WorldState`); no sitting (no clip hook). Canon to confirm with the author: the chickadee is present from the trailhead and leaves at the reveal. Weak: the grove-to-meadow opening has boughs across the frame; the bird is too small to see in the openings.
- **Carry pose, wired:** `player.setCarrying`, `player.handAnchor`. The word-stone sits in her palm. The book is attached to her hand but still enlarged by `closingUp.ts`'s `HELD_SCALE`, so it reads as a large board.
- **Grove objects, NOT wired:** `engine/fx/GroveObjects.ts` (feather, acorn, frond, stone, bloom; the feather is the weakest). The grove still uses riddle cards. Wiring: `objects.carry(kind, player.handAnchor)` plus `player.setCarrying(true)`; add `objects.group` to the scene and call `objects.update(dt)`.
- **Look, second pass:** green trailhead floor, flowers papery white in the Hollow, mossy stepping stones that drain, the night patch fixed, smaller flowers, saplings broken up. Triangles and draw calls inside budget at five spots on both tiers (`pnpm perf` now measures meadow and falls and enforces budgets). To check on the author's Mac, headed: high tier read 52 to 58 fps at the grove and meadow under load, and the ground shader is heavier; view-wedge culling is new and pop-in while turning was only seen in stills. Low tier is sparser at the trailhead. Not re-shot: the glass grove.
- `scripts/river-stones.ts` and `scripts/river-words.ts` place her 12 m from the creek and wait for `hollowRevealed`, which now fires only at the water: move them to `WATERS_EDGE` from `game/arrival.ts`.

**Exact next step:** wire the grove objects in place of the riddle cards (E17), then the author's open choices (stone order, the chickadee from the trailhead, the book's held size), then a headed fps check. Earlier plan, done above: E18, the grove's objects, and the weak spots. Before that was done, the plan read: build E17 for the river (carry code is `takeBook` / `shelveBook` in `engine/game.ts`), then E18's arrival, then the grove objects, then the grade pass for V1a. Nothing from today is committed.

## Done 2026-11-17 evening (author request: a map, real physics on rocks, a more magical forest)
- **Valley map (M):** `ui/ValleyMap.tsx` draws the valley from `game/valleyMap.ts` (pure, tested), which reads the same layout the world is built from. Places are named as the story reaches them (`knownPlaces`), the rest is under mist; healed rings are in colour, the Hollow silver, glass trees pale. Scroll zooms, drag pans, choosing a reached place offers "Go there" (fade, `api.teleport`). `?map=all` reveals everything (for the author). A place name fades in on entering a site.
- **Names:** `content/places.ts`, all **draft** (Claude wrote them at the author's request; the release gate lists them): Laurel Cove, Songwater Creek, The Trailhead, The River Bend, The Glass Grove, The Ford, Meadow Hollow, The Falls, The Keeper's Den, and a line for each.
- **Solid rocks, logs and stumps:** `engine/world/Standables.ts` (pure, tested) cuts a top-surface height map from each mesh's triangles. `Player.update` now has real vertical state: walks up ledges ≤ 0.35 m, slides along taller ones, jumps onto them, falls off edges. Trunks and thickets are still walls at any height. `__sage.solidsNear(n)` and `__sage.trailObstacles()` (empty: nothing solid blocks the trail).
- **Atmosphere:** `engine/fx/Atmosphere.ts`, one instanced sprite wrapped around the camera; each mote reads the Hollowing where it is (ember pollen and petals where alive, pale ash where hollow, fireflies at night). `hollowed()` adds an ember seam at the edge of every healing ring.
- **Resume:** a save now resumes at its chapter's place (river bend, grove, meadow, falls), not at the trailhead. The author had continued a save in the Hollow and landed at a grey trailhead with no idea why.
- `game/healing.ts` holds the healing radii the Director and the map share.
- `prompts/films.md`: copy-paste generator prompts for the night film, the Dream and the Drive, from SHOT_BIBLE v2 (written by a helper agent; it lists 11 open questions for the author; its pajamas wording should be checked against the pajamas sheet).

- **Realism pass (author: "hyperrealistic as much as possible"):** screen-space ambient occlusion from the scene's own depth (`Knobs.ao`, medium and high tiers) and a soft vignette, in `Engine`. `pnpm perf`: 60 fps p95 16.7 ms at high and low on the author's Mac.
- **Bigfoot:** the author added a reference sheet (`references/character/ChatGPT Image Nov 17, 2026, 03_29_40 PM-1.png`: front, back and face). Three tries at a procedural fur coat on the primitive keeper all read as a haystack and were reverted. The way to that look is an image-to-3D model from the sheet (Tripo, the author's login), then posing it for hunched, turned and open hands. `__sage.keeperPose()` exists for inspecting him.
- **The guardian look:** the author sent two sheets in chat (not in `references/`): an older woman in a green embroidered cardigan with a book locket, and a forest guardian in layered moss, bark and cream gauze with rhododendron in her hair, no wings. `engine/player/guardian.ts` builds the second on Sage (strips of cloth parented to thighs, pelvis, chest, upper arms and head) and shows it with the `fairy` outfit, so it appears at the existing transformation after the river heals. Checked standing and running from the front, back and side. Not checked: jumping, kneeling shots, low tier. **Assumptions to confirm with the author:** "passes the forest's test" = the river healing (S9), (still to confirm). The author confirmed the first sheet is Granny; it is not used, since DECISIONS S14 and SHOT_BIBLE §1 allow no realistic Granny face in the game or the films.

- **Granny as a vast spirit (author, with a reference image in chat):** `engine/actors/GrannySpirit.ts`, 9,000 instanced lights shaped as a 13 m figure, gathered by `EngineApi.grannyAppear`, with a low held camera behind Sage. `scripts/granny-spirit.ts` captures it to `artifacts/granny-spirit/`. First version: reads as a figure of light over the falls, but pale against a bright sky and plain in the head; no features on the face (S14 updated, still no realistic face). Not run through the dawn beat in the playthrough yet after this change.
- **Higgsfield (checked 2026-11-17):** the MCP server is added to this project and signed in. Unlimited trial generations are refused from Claude Code ("available in: Claude chat, Claude Cowork, ChatGPT"). On credits, one 5 s Seedance 2.0 fast 720p clip quotes 12.5 credits and one Nano Banana 2 still 1.5; the account holds 10. Nothing was generated or spent. `prompts/higgsfield-brief.md` is a brief the author can paste into Claude chat with the connector, where unlimited works. The trial needs a card and renews to a paid plan after 3 days unless cancelled.

- **The author's ChatGPT session (pasted 2026-11-17):** R1 (the Smokies drive) is generated. ChatGPT gave Canva prompts for N2 (town at blue hour), N4-A (empty kitchen, proposed as `KITCHEN_MASTER.png`), N6-A, N7 (chickadee at the window), N8-A, D7 and D4. Differences from SHOT_BIBLE v2 for the author to settle: N2 and N7 are not in the bible; the bible builds the kitchen master in Intangible, not Canva; its D4 is a human-height petal figure, while S14 now makes Granny a vast spirit at dawn. Its progress report was from P04 and is out of date.
- Claude in Chrome: `list_connected_browsers` returned none on 2026-11-17, so the extension was not reachable from the session.

- **Higgsfield from Claude Code (author: "control higgsfield from here"):** the claude.ai connector is read-only (seven tools, no generation), so this is the only place that can generate, on credits. Quotes: GPT Image 2.6 medium 1k = 0.5 credits a still; Seedance 2.0 fast 480p 4 s = 4 credits; fast 720p 5 s = 12.5. Spent 1 credit on two kitchen master candidates, `assets-src/films/stills/KITCHEN_MASTER_a.png` and `_b.png` (job ids 90d54e73… and 5ba4b8e7…); 9 credits left. Waiting for the author to pick one before any video (SHOT_BIBLE gate 2).
- Re-ran `pnpm playthrough` after the Granny spirit and the dress: 27 checks pass. `OUTFIT=fairy pnpm tsx scripts/jump-frames.ts` shows the dress holding through a jump.

- **Films are wired in (author: play them automatically, and let her watch them again):** `content/films.ts` builds each film from its shots; `pnpm films:sync` (also run by `pnpm dev`) copies every `assets-src/films/<SHOT>.mp4` to `public/assets/films/` and writes `content/films.manifest.ts`. The story plays all films after Granny's book as before; `ui/FilmPlayer.tsx` shows each film's title and plays its shots back to back. Once seen (`sage.films.seen`), the title menu has "Films" and the pause screen has "Watch … again"; `?films=all` shows them without that. R1 (the author's finished drive) is in as the first shot. Other clips in `assets-src/films/` have descriptive names and are not used until renamed to a shot id.
- **Stills on Higgsfield (Kitchen B approved as master):** in `assets-src/films/stills/`: `KITCHEN_MASTER.png`, `D7-note.png`, `N6-hands.png`, `sage-pink-cardigan-sheet.png` (made from the sage-green AI sheet: pink cardigan, mid-back curls, round glasses), then N4, N5 and N8 start frames. 0.5 credits each.

- **N4 motion test (author's yes, 4 credits):** Seedance 2.0 fast, 480p, 4 s, from `N4-wide.png`, job `ca3051b4…`, saved as `assets-src/films/tests/N4-test-480p.mp4` (not named by shot id, so it is not in the game). `pnpm tsx scripts/film-frames.ts <file> [count]` pulls stills for review. Result: she strikes the match, lights the candle and lowers her hand; room and Sage hold. Against SHOT_BIBLE §4 it fails on camera (the push-in is far more than 0.5 m and crops the book), her mouth opens around 1.5 s, a matchbox appears, and the lamp stays the main light. A final take needs "camera locked" wording and 720p. 2 credits left.

- **Objectives in the valley:** the author stood at the trailhead on production (the old build, in the Hollow) with no idea what to do. `Director.showObjective()` now sets the top line for every forest beat from `content/objectives.ts` (drafts). The compass and place name moved below it. Checked on a `hollowRevealed` save: "Go down to the water's edge", and she resumes at the river bend. They are in the release gate.

- **Keepsake page (E13 item 3), built by a helper and reviewed:** `game/keepsake.ts` (pure, tested), `ui/Keepsake.tsx` (a parchment page of her memories and the forest's replies, "Save as PDF" through the print dialog, print rules that print only the page on A4). Opens from "Your memories" on the title and from "Keep your memories" on the credits. The dedication shows on it only once approved. Six new draft lines in `content/keepsake.ts`. `scripts/keepsake-shot.ts` writes `artifacts/keepsake/` (screen, print, PDF). Not checked: Safari and Windows printing, a memory long enough for a second page, the credits button on screen.

- **Author playtest on the preview (2026-11-17 evening):** at the river bend in the Hollow they did not find the kneel spot, walked the whole valley to Bigfoot, and nothing happened. Fixes: the kneel zone is now 9 m around the bend (the prompt shows as soon as a save resumes there), an ember beacon rises on the open bank (`EngineApi.setBeacon`), the objective reads "Kneel by the still water", and the keeper and his hoard are hidden until Chapter 4 (`EngineApi.showKeeper`). Still true: nothing physically stops her walking the whole valley out of order, and the still creek in the Hollow reads as a pale path, not water. The author's verdict: "a long way from finishing".

- **First-time playtest pass (author: "yes, playtest pass"):**
  - `pnpm tsx scripts/first-time.ts` plays the valley on foot with no teleports, following the waypoint and the prompts. It finishes all five chapters (river 52 s, grove 77 s, meadow 77 s, keeper 70 s, dawn 22 s at a bot's pace).
  - **Mist wall** (`EngineApi.setMistFront`, `mistFrontFor` in the Director): the chapters ahead are hidden and blocked by mist that parts over 9 s as each chapter opens. Walking into it says a draft line (`OBJECTIVES.mist`).
  - **Guidance setting** ("Show the way" on the pause screen, `Settings.guidance`, default on): the objective line, an ember waypoint arrow with metres on the compass, embers rising at the place, and a marker with a dotted line on the map. Off hides all four.
  - Reaching the den while still tracking counts the remaining signs as found.
  - Fixed: pink streaks at healing edges (half-open blooms were scaled toward the world origin), and occlusion grain on bright mist.
- **Bigfoot from the author's sheet:** three portraits of the same seated figure (hunched, turned, hands open) generated on Higgsfield from the sheet (1.5 credits), prepared by `tools/char/keeper-portraits.mts`, shown by `Den.setPortraits` as a 3.1 m card that turns to face the camera and cross-fades with his pose. `scripts/keeper-shot.ts` captures all three. He is a flat card: fine from the front at night, wrong from the side. A true 3D model quotes 20 credits on Higgsfield (0.5 left). The memory jars still read as white eggs.
- **The forest's three trials (author's direction and choices, 2026-11-17; S9 rewritten):**
  - River, *Listening*: `ui/Trial.tsx` `VersePuzzle`: the river's verse with five gaps and eight drifting words; wrong words are marked, and after two tries one is set right. Then the journal. `VERSE_MENDED`, `StoryState.verseMended`.
  - Grove, *Knowing*: `RiddleCard`: one riddle per page, four answers, a wrong one falls away. The page is only found once it is answered.
  - Meadow, *Naming*: the voice puzzle as before.
  - After the third: the forest's line, then `EngineApi.transform(11)`: orbiting camera, letterbox, petals and embers, clothes woven on piece by piece (`Player.revealGuardian`). `TRANSFORMED` is now only valid from the keeper chapter on. She stays in her own clothes until then.
  - Three buds on the HUD (`game/trials.ts` `trialsPassed`), and a banner as each trial starts and is passed.
  - All text is **draft** in `content/trials.ts` (verse, five riddles, trial names, the forest's line) and in the release gate. The author said (2026-11-17): keep them as placeholders for now; they will polish or rewrite them later. Leave them `draft` until then.
  - Both `pnpm playthrough` (29 checks) and `scripts/first-time.ts` (on foot) pass with the trials. Not checked: the verse and riddle screens on a small window, and the transformation from every camera angle (the stand-in deer is in frame in the meadow).

- **The author's night film is in (2026-11-17, "yes, bring them in"):** nine Seedance clips made by the author with ChatGPT (B01 to B09, `prompts/higgsfield-generations.md`) are downloaded to `assets-src/films/`, synced to `public/assets/films/` (14.9 MB) and play in order as "Closing Time" before the drive (R1). `content/films.ts` lists the B shots ahead of the bible's N shots; `tools/films/sync.mts` accepts B ids. The playthrough skips films. From two frames of each clip: Sage and the kitchen hold across all nine. Against SHOT_BIBLE §4: **B01 has a garbled readable shop sign, B02 shows a car maker's badge, B04 shows a framed photo of Granny with a clear face (S14 says never)**. The author kept B04 and changed the rule: Granny's face may be seen in a still photograph in the films, never on the spirit (S14, SHOT_BIBLE §1, PRODUCT_SPEC §3 and DESIGN_SYSTEM updated). B01 and B02 are still open. SHOT_BIBLE §5 still describes the old N list.
- **Helper pass, reviewed:** the memory jars are glass jars with a lit core (`Den.ts`), the still creek is dark glassy water with a pale edge (`creek.ts`, `scripts/creek-shot.ts`), and the den journal has "Help me begin" (`DEN_OPENER`, draft).
- **Perf not confirmed:** `pnpm perf` read exactly 30 fps at every spot and tier on 2026-11-17 night while the author's Mac was on battery in Low Power Mode (`pmset`: powermode 1, 17%). Earlier the same day it read 60. Rerun on mains power before trusting either number; the creek now reads scene depth, which is the one change that could cost frames.

- **The night film is edited in the game (author: "edit it properly", "some cuts are abrupt", "add some text"):** `content/films.ts` holds a cut list per shot (join `cut` / `soft` / `dissolve`, head and tail trims) and a draft line of Sage's thought per shot (`FILM_LINES`, in the release gate). `ui/FilmPlayer.tsx` plays it on two stacked video layers: title on black, fade up, gapless cuts, 0.45 s soft cuts between same-angle shots, 1.1 s dissolves where time passes, fade out. Bridge shots B03A and B04A are in (lettered ids sort after their number). Narration slot: audio named by shot in `assets-src/films/audio/` is synced and played with its shot (the author plans Deepgram voice). The film runs 45.6 s over eleven shots. `prompts/night-film-review.md` is the critique: the photo shelf vanishes from B05 on, the lamp pops between B06 and B07, B01's sign, B02's badge and right-hand drive, and the missing note and falling-asleep beats.

- **Granny's spirit, second pass (helper, reviewed from its captures):** about 14,000 soft glow sprites in one draw call (`engine/actors/GrannySpirit.ts`, shape in `grannyShape.ts`), gathering from the heart outward, with a dark warm veil behind her and petals rising at her feet. Dawn has its own gradient sky (`engine/sky/SunriseSky.ts`, backdrop `'sunrise'`) and a retuned `dawn` preset. Better than the first pass; still weak: below the shoulders she is a loose spray, the head and curls merge into one cloud, her robe is lost against the white of the falls, and the sky is a flat rose gradient with no sun or cloud. Not checked: WebGL fallback, low tier, frame time.
- K1 (the new kitchen keyframe the author made in ChatGPT, job `84e341a8…`) was compared with B04's start still and matches; K2, K3 and new B05 to B07 are still to come.

- **Bookstore polish (helper, reviewed from its tour captures `artifacts/bookstore/2026-11-18T07-27-58/`):** the shop camera eases toward what she is about to act on and stays out of her hair near walls (`CameraRig.focus`, `minArm`, `crowdLift`, `swingFromWalls`); the carried book is held at her side with its spine to the camera; five synthesized cues for book, sign and switches (`engine/audio/shopCues.ts`, nobody has listened to them); `shopDusk` is brighter (now reads as flat pale daylight more than evening). Not checked: real mouse play, Safari, low tier.
- Sage now wears the pink bookstore cardigan in the shop and the green one on the trail (`enterPlace`); she had been in the forest outfit indoors, which did not match the films.

- **Meadow animals rebuilt (helper, reviewed from `artifacts/animals-before-after.jpg`):** smooth procedural deer, frog on a stone, raven on a stump and hovering hummingbird (`engine/actors/*Rig.ts`, `animalGeometry.ts`), each with idle motion and happy, confused and call reactions. Clearly better than the capsules and each reads as its animal, but still toy-like, not realistic: the deer is boxy, the raven's wings are flat planks. Motion was only seen in stills. Playthrough passes with them (2026-11-18).

## Gaps from this window
- No critic pass and no `pnpm shots` before/after run for these visual changes; proof is browser screenshots only.
- Not measured with `pnpm perf`; the atmosphere adds one draw call (1,100 sprites at high tier).
- Daytime motes are subtle; night reads well. Log and stump tops were not looked at up close.
- The map does not show the chickadee's target or found clues.
- DESIGN_SYSTEM and PRODUCT_SPEC were updated for the jump rule and the map (the author asked for both in chat).

**Next (author-approved order, 2026-11-17):**
1. ~~Her words into the river~~ done: `engine/fx/Words.ts` (her text in Caveat as glowing sprites, set as a page above and ahead of her, peeling off word by word onto the creek and sinking), `EngineApi.wordsTo`, 8 s before the flow returns. `scripts/river-words.ts` captures it.
2. ~~The den echo~~ done: `game/echo.ts` picks an image from her river memory; the den's AI request carries the river memory, and the den fallback carries the echo (`DEN_ECHO_FALLBACK`, approved by the author). The playthrough asserts it.
3. The keepsake page (PDF).
4. A better in-engine Bigfoot.
5. Bookstore camera, carried-book visibility and sound.

Also needed for the films: a pajamas outfit for the in-engine dream plates (SHOT_BIBLE D1, D2, D4) and capture records for N1, D1–D4. Then P11 (QA on her Mac and the Windows laptop) and P12 (freeze).

**Films:** the author generates every film, transitions and filler themselves (Seedance likely), from SHOT_BIBLE v2. Agents only supply in-engine plates and reference stills when asked.

**Since the bookstore merge (on `main`, not yet pushed):** closing up works in any order with an objective that names what is left, the donation box is reachable from every side and revealed with a camera look (bug the author hit on production); Sage jumps (Space) and walks/runs faster (E15). `scripts/jump-frames.ts` captures a jump from the side.

**Preview (bookstore branch):** https://the-guardian-fairy-ild5j6cdy-ashwinrachhaunar-9455.vercel.app (Vercel login needed for previews).

## Done 2026-11-17 afternoon (branch `feat/p10-bookstore-ritual`, not merged or pushed)
- Round-1 grill with the author: DECISIONS E12 (bookstore closing ritual), E13 (three innovations: words-as-glyphs, the forest echoes her river memory at the den, a keepsake page/PDF), E14 (films start from game frames; Intangible 550 credits for the bigger staged scenes; the Dream stays a film; Marble dropped, export is paid). Sage's look is locked (V3b).
- The bookstore is playable: returns cart → carry → glowing gap → Sage's thought (author placeholders in `content/bookstore.ts`, release-gated) → door sign → reading lamp → ceiling lights (blend to `shopDusk`) → donation box. One objective line at the top. `game/bookstoreEvening.ts`, `game/story/bookstore.ts` (`nextClosingStep`), `engine/interiors/closingUp.ts`. Save v3 with v2 migration. `pnpm check`, `pnpm build` and `pnpm playthrough` (27 checks) green.
- Sage's four lines approved and in. `pnpm bookstore-tour` records the ritual (debug `walkTo`, no teleports) to `artifacts/bookstore/<stamp>/`. 60 fps p95 16.7 ms in a real tab. Compass hidden indoors. Granny's book has a cloth cover. SHOT_BIBLE v2 written (gates, continuity, Intangible budget, price checklist).
- Gaps: blue hour still reads dark; at the donation box the follow camera can face the door; the curls look like sticks in close-ups; no sounds for the sign, switch or book; the camera clips into Sage's hair near walls; the held book is hidden behind her from the follow camera; fps read 7–40 in the hidden preview pane, so measure on the Mac.

## Done in P10 so far
- Rhododendron blooms (`bloomPart` in ValleyScene): seven trusses per bush, open wherever the forest is alive and shut in the Hollow, so each healing ring leaves flowers behind it.
- Granny's motif (`Ambience.motif`): plucked notes opening with the chickadee's falling whole tone. `broken` when the illusion breaks, `partial` at each healing, `whole` at the release and at Granny's blessing.
- Pause (Esc) with settings: volume, look sensitivity, graphics tier (applies on reload), back to title. `game/settings.ts` (tested) persists them; a saved tier overrides auto-detection.
- Only the active place is drawn (the bookstore was costing about 50 draw calls from the forest).
- The six GitHub issues carry a current status comment each.
- Part 2: meadow and trail-edge grass (procedural tufts, instanced, swaying); trees beyond the play area (the rim above the falls); creek riffles with foam and a plunge pool under the falls; `EngineApi.regard()`, an authored camera look (letterboxed, lifts off Sage to frame a point, returns) used at the river healing, the grove healing and the release of the memories.
- `tools/gen/open-login.mts`: opens Chrome on a project-only profile (`.browser-profile/`, git-ignored) for signing in to generators. The author preferred to run the generators by hand instead; step-by-step instructions are being given in chat, Leonardo first (A-pose sheet → `references/character/gen-inputs/sage-forest-apose.png`), then Tripo.

## Still open for P10
- Author text in: note pages, Granny's blessing, hidden memory, dedication, and (optional) Sage's shelving thoughts and her prepared river memory.
- Real models: Sage, fairy outfit, Bigfoot, animals. Blocked on a browser where the author is signed in (the Claude in Chrome extension is not installed; the built-in browser is not signed in to Tripo or Leonardo).
- Production AI model and live keys (`.env.local` has empty `SUPABASE_SERVICE_ROLE_KEY` and `AI_API_KEY`; `db/memories.sql` not confirmed run).
- Films (`content/films.ts` empty).
- Critic gaps still open: cliff silhouette (straight wall), glass refraction, foam around individual rocks, camera look for the den reveal.
- World Labs "Atlas" (formerly Marble) now shows 10,000 Studio credits and a "Splat to mesh" tool for the author: check whether it exports before planning around it.

## Done in P09 (earlier)
- `engine/interiors/`: the bookstore as a second place in the same world (far outside the valley). `layout.ts` holds the floor plan, furniture rectangles, return spots and room collision (tested). `Bookstore.ts` builds it from primitives: about 1,500 instanced books, canvas-drawn Austen spines at eye level with a gap for each returned book, *The Wildwood Whispers* face-out with a "Staff pick: Sage" card, counter, donation box, reading nook, lamps, windows with low sun (`shop` light preset).
- Place switching: `EngineApi.enterPlace('bookstore' | 'forest')` swaps the ground rules, collision, camera distance and wall clamp.
- Story: chapter `bookstore` (new stories start here; `initialState('forest')` and `?start=forest` skip it), `BOOK_SHELVED`, `GRANNY_BOOK_FOUND`. Save version 2.
- Director: shelve three returned books ("Shelve Emma" and so on); the second brings the chickadee to the window; then "Look in the donation box"; Granny's book fades to black, plays the films (none yet), enters the forest and plays R3 into gameplay.
- `ui/Title.tsx`: title over a slow orbit of the trailhead; Continue, Begin / Begin again (with confirm), Your memories, Dedication (after the ending), Credits. Skipped under `?test=1`.
- `ui/FilmPlayer.tsx` + `content/films.ts`: plays approved films in order with Skip; the list is empty, so the story goes straight to R3.
- Screen fade for scene changes.

## Gaps
- No Settings panel yet (volume, sensitivity, quality tier, subtitles, reduced motion).
- No films: `content/films.ts` is empty; the author's Flow clips in `assets-src/films/` were not good enough to ship.
- Sage's one-line thoughts while shelving are not written (author text).
- The bookstore is built from primitives; no street outside the windows (bright glow only).
- Asset generation: the author is signed in to Tripo, Leonardo and Marble in **their own Chrome** (not the built-in browser) and agreed to Claude driving Chrome for it.

## Done in P08 (earlier)
- Story: `clues` (found in order), `keeperBeat` (tracking → atDen → offering → releasing), `blessed`, chapters `dawn` and `end`; events `CLUE_FOUND`, `DEN_JOURNAL_OPENED/CLOSED`, `DEN_MEMORY_OFFERED` (once), `MEMORIES_RELEASED`, `GRANNY_BLESSED`, `STORY_ENDED`. Saves resume at stable beats.
- Layout: `CLUES` (seven signs from the meadow to the den) and `DEN` (the foot of the cliff by the plunge pool).
- Engine: lantern (brightens toward the next sign), fireflies, footprint decals, `engine/actors/Den.ts` (a primitive Bigfoot with hunched, turned and open-hands poses, and 110 glowing memory jars), `Motes.release()` (memories streaming out over the valley), `Motes.drift()`, and Granny as a petal-and-light figure.
- Director, Chapter 4: after the meadow, dusk then night; each sign found moves the lantern's target on; the den zone offers "Sit with the keeper"; the den journal requires words (no "let Sage remember"); the forest speaks to him on her behalf; he opens his hands; memories release, the whole valley heals and dawn comes.
- Director, Dawn: at the creek Granny appears; `ui/Ending.tsx` shows her blessing over the live world, then the hidden memory writing itself on a page, the dedication and the credits.
- `content/ending.ts`: Granny's blessing, the hidden memory and the dedication are **author-owned placeholders**, covered by the release gate.

## Gaps
- Bigfoot and the jars are primitive stand-ins; there is no cave, the den is the open foot of the cliff.
- Sage can end up standing on a boulder near the den (no vertical collision).
- No authored camera moves for the den reveal or the release; the follow camera stays.
- The "knock" on finding a sign reuses the deer's bellow.
- Ending text is placeholder until the author writes it (due Nov 20).

## Done in P07 (earlier)
- `game/puzzle/voices.ts` (pure, tested): each animal holds another's voice; Sage takes one, carries it to its owner, and receives the wrong voice that animal held. A wrong offer keeps the voice and counts a miss; two misses give a hint. The chain solves from any starting animal.
- Story: `voices` state, `ANIMAL_MET`, `MEADOW_HEALED`, then chapter `keeper`.
- `engine/actors/Animals.ts`: deer, frog, raven and hummingbird built from primitives, each with an idle and `happy`, `confused` and `call` reactions. `MEADOW_ANIMALS` in the layout.
- `Ambience.voice()`: synthesized croak, caw, hum and bellow.
- Director, Chapter 3: zones worded by what E does ("Listen to the deer", "Offer the voice to the frog"); a wisp light at Sage's shoulder while carrying; the approved meadow hint and the chickadee flying to the right animal after two misses; a chorus, a heal ring and golden light when all four are restored; the guide then points to the falls.
- UI: "Carrying a croaking voice" label, named by sound and never by owner.
- **Colour pass (author request):** the Hollow is now a pale blue-silver that keeps 38% of the scene's own colour; overcast, morning and golden presets are brighter; leaves are lifted with a little glow-through; the forest floor is richer; ferns are smaller so they do not fill the camera.

## Gaps
- Animals are primitive stand-ins (toy-like, the deer most of all). Real CC-BY models need the author's Sketchfab login to download (list in `specs/CREDIT_SPEND_SHEET.md §8`).
- Animals and Sage are not drained by the Hollow (living things keep their colour; decide if that is the rule).
- Voices are synthesized; nobody has listened to them yet.
- No sit or skip-stones verbs.

## Done in P06 (earlier)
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
Vercel login as `ashwinrachha786`; Sage's look: refined on the Rocketbox base on Nov 17 (mid-back curls, dark glasses, lighter cardigan), waiting for the author's verdict; service keys above; text deadlines Nov 19–20; listening to the audio once.
