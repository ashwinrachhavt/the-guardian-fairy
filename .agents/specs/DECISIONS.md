# Decisions Log — v2 (planning grill, 2026-11-16)

**Status:** Approved by the author in the planning session of 2026-11-16. This file supersedes every conflicting statement in `docs/archive/v1/` (including the Hollowing draft). Where an older doc disagrees, this file wins. When a decision changes, edit its row, set the status, and add a line to the change log at the bottom. Do not delete history.

Legend: **A** = approved by the author · **C** = Claude's call (author delegated code, architecture and asset selection) · **P** = provisional, author may still change.

---

## 1. The gift

| # | Decision | Status |
|---|---|---|
| G1 | The gift is for the author's girlfriend, Sage, on her 27th birthday. She grew up in Bryson City, NC, near Deep Creek, and studied higher education, social justice and communications. | A |
| G2 | Two deliverables: (1) a deployed browser game on Vercel; (2) a ~5,000-word short story written entirely by the author. | A |
| G3 | **Hard deadline Nov 24, 2026. Game freeze target: Nov 22.** The story is outside the build and the author finishes it by Nov 24. The game does not contain the story text. | A |
| G4 | Primary device: her Mac laptop. Secondary: her older Windows laptop (must be playable, can look lower-tier). Phones are out of scope. | A |
| G5 | Quality bar: "feels like a real PlayStation game", achieved through camera, light, sound and pacing in a small space, not map size. Nothing may feel broken or amateur. | A |
| G6 | Visual references the author chose: **Michi-Neko** (https://c1t1zen1.github.io/Michi-Neko-The-Cat-Philosophers-Path/, MIT) for warmth, density and the explorable valley; **Island** (https://starknightt.github.io/island/, MIT) for realistic third-person rendering, day cycle and sound. | A |

## 2. Story canon (supersedes `story/CANON.md` where they differ)

| # | Decision | Status |
|---|---|---|
| S1 | Fictional Sage is **27** (supersedes 23 / 22). She works in a bookstore. She resembles the real Sage. | A |
| S2 | Granny is based on Sage's real, late grandmother. Her illness is **not named**. The story only hints at her forgetting and at her vanishing suddenly in old age. | A |
| S3 | People lost to the forest become part of its consciousness. Granny gave herself to the forest to hold its remaining memories together. The forest is the one place she was understood whole. | A |
| S4 | **The Hollowing**: the forest is forgetting itself. Water forgets how to flow, trees turn to glass, animals forget their own voices (they are swapped). Its fragmented state mirrors Granny's fragmented memory, so Sage's healing is also tenderness toward her grandmother's mind. | A |
| S5 | **Bigfoot** was once the keeper of the forest's memories. In the logging era (c. 1900–1930s, when Deep Creek and the Smokies were clear-cut) he trusted the timber men and showed them the old paths; they used those paths to cut the forest down. Hurt, he began **hoarding** memories to protect them. The hoarding caused the Hollowing. | A |
| S6 | Granny's sacrifice woke the forest for a brief moment, but it was not enough and it lost its sentience again. **That brief awakening is what reached Sage** (the dream). This answers "why now" and "why Sage". | A |
| S7 | Granny's birthday is also the anniversary of her disappearance. The night sequence happens on that day. | A |
| S8 | The cryptic note arrives inside **Granny's old book, found in the bookstore's donation box** at closing time. This is the "bookstore incident". The "bookstore shadow" idea is cut. | A |
| S9 | The forest tests Sage with **three trials** before it names her the one: Listening (she mends the river's verse, then gives it a memory), Knowing (each glass tree asks a riddle before it gives up its page), Naming (she gives the animals back their voices). When the third is passed the forest speaks, and **we watch her transform** into its guardian, before the night with the keeper (author, 2026-11-17, replacing the transformation at the river). She wears the guardian's layered clothes from then on. **No wings.** | A |
| S10 | The climax has **no fight**. Sage tracks Bigfoot to his den, full of stolen memories glowing in glass. She offers him a memory, shows him memories live by being shared, he releases them, color floods back, and Granny appears and blesses her. | A |
| S11 | Covenant: Sage keeps her memory but shares it; the forest now holds it too and she becomes its guardian. She is not erased, but she is bound. | A |
| S12 | Granny's signature details: flower = **Catawba rhododendron** (blooms at every healing); phrase = **"Listen with your whole heart."**; bird = **Carolina chickadee** (Granny's messenger, the player's guide). | A |
| S13 | Granny's folk tale about the keeper who trusted the timber men is told through the **note pages** found in Chapter 2. | A |
| S14 | Granny appears at dawn as **a vast forest spirit of light**: many times Sage's height, made of drifting lights in rhododendron pink and ember gold, standing over the water with Sage small before her (author, 2026-11-17, replacing the human-height petal figure). As a spirit she has no features. **Her face is seen only in a photograph**: the framed portrait in the kitchen film (author, 2026-11-17, keeping shot B04); it never moves. Her words are text only, written by the author. | A |
| S15 | No Cherokee names, symbols or legends. The forest is unnamed ("the old forest"). The mythology stays our own. | A |

## 3. Experience structure

| # | Decision | Status |
|---|---|---|
| E1 | Sequence: Title → **Bookstore (playable, ~2 min)** → **Night video (1–2 min)** → **Dream video (~1 min)** → **Drive video (~30 s)** → **Forest (playable, 20–30 min, one continuous world)** → Dawn ending + dedication. | A |
| E2 | Bookstore: small, beautiful 3D shop. Sage shelves three returned books, then finds Granny's book in the donation box. Shelves hold Jane Austen's six novels; *The Wildwood Whispers* (Willa Reece) sits face-out on a "Staff Pick: Sage" display. The chickadee appears at the window. | A |
| E3 | Night video: closing up, the commute home, alone at her kitchen table with one candle on a small cake for Granny's birthday, opening the book, the note, falling asleep. | A |
| E4 | The forest is an **open creek valley** (Michi-Neko style), not a corridor. The four chapter sites are spread around it and unlock in story order. Between beats the player can wander, sit, skip stones, write in the journal, and follow the chickadee. | A |
| E5 | Time of day carries progress: misty morning (illusion) → grey overcast (Hollowing revealed) → golden afternoon (trees and animals healed) → dusk into night (Bigfoot hunt, lantern and fireflies) → dawn (ending). | A |
| E6 | One mechanic per chapter: (1) **River**: write a memory in the journal, the words fall into the water. (2) **Glass grove**: find Granny's scattered note pages; each thaws a tree and tells part of the folk tale. (3) **Animals**: listening puzzle, give each animal its own voice back. (4) **Bigfoot**: tracking at dusk (footprints, broken branches, sounds) to the den, then the final memory, **written by the player** from a prompt. | A |
| E7 | Voice-swap animals: **frog, deer, ruby-throated hummingbird, raven.** The chickadee is the guide, outside the puzzle. A rabbit is added only if 3D credits remain. | A |
| E8 | Final journal prompt (draft): *"He has forgotten that he was ever loved. Tell him about someone who loved you, even when they forgot."* | P |
| E9 | The title menu offers: Continue/New, Settings, **Your memories** (what she wrote, read back), Dedication, Credits. | A |
| E11 | **World-first virtual production.** The game world is the source of truth for every film. Shots are classified Level 1–4 in `SHOT_BIBLE.md`; anything the player also sees is rendered in-engine; AI video enhances, never redesigns. | A |
| E10 | A hidden memory written by the author surfaces from the river at the end and leads into the dedication. | A |
| E12 | **The bookstore is a closing ritual (~3 min):** a visible returns cart; Sage carries each book to its gap, which glows when she is near, and thinks one line; then she turns the door sign to Closed and switches off the lamps, which dims the room toward blue hour (the night film's light); the donation box is lit last. A single objective line at the top keeps her oriented. | A |
| E15 | **Sage can jump** (Space), and walks and runs faster (2.4 and 5.8 m/s). The jump is a hop: horizontal collision always applies, so no soft gate can be skipped and nothing can softlock. Supersedes "no jump" in PRODUCT_SPEC §5.1 and §7. | A |
| E13 | **Three innovations, no more, before the freeze:** (1) her written words lift off the journal page as glowing letters and sink into the river; (2) the forest remembers her: the den reply echoes an image from her river memory (AI, with fallback); (3) a keepsake page at the end, her memories and the forest's replies on parchment, saveable as a PDF. | A |
| E14 | **Films:** every AI clip starts from a frame captured from the game (same Sage, set and light); Canva (Education plan) and free Veo add motion only. **Intangible (550 credits)** takes the Dream and the kitchen birthday scenes; Dream plates are rendered from our own valley first. **Bigfoot appears only in-engine** (den, reveal, reconciliation, release). Canva for complementary clips, Google Flow for retries and precise first/last frames (R1 done in Flow). No video credits before the author approves the still. Every cinematic has an approved reference and a reproducible camera (SHOT_BIBLE v2). **The Dream stays a film, not playable.** World Labs Marble is not used (export needs a paid plan). | A |
| E16 | **Forest play comes first** (author, 2026-11-18 reconciliation). The bookstore, the night film and the Drive stay as they are until the forest is fun. The Dream film was dropped that morning and **restored the same evening**: the author makes it with ChatGPT on Higgsfield (shots D00 to D08), so it costs no build time. Skip-stones and whistle are dropped; Bigfoot stays a portrait card unless time is left. The Nov 22 freeze holds. | A |
| E17 | **Missions happen in the world, modelled on the bookstore:** one objective line that names what is left, and real objects she picks up, carries and sets in a glowing place. The two screen-card trials go. River (*Listening*): five glowing word-stones along the bank, carried to a line of stepping stones at the bend and set in order, then she kneels and writes. Grove (*Knowing*): each glass tree still asks its riddle, and she answers by bringing the right thing from the forest floor (feather, acorn, fern frond, river stone, bloom); a wrong object is gently refused. Meadow and tracking stay as they are. Replaces the cards in S9's mechanics and E6 (1) and (2); the three trials themselves stand. | A |
| E18 | **The valley opens in levels.** The arrival is about two minutes of the beautiful forest in a gated first area, with two or three small things to do, before the Hollowing is revealed as an authored camera moment. The mist wall stays the gate; each opening is a moment (the camera lifts, the mist parts, the chickadee flies through). No new gate types. Refines E4. | A |
| E19 | **A fourth film, "the forest comes to her":** about 20 s in the meadow after the third trial, the forest gathering around her, then the in-engine transformation as before. She never changes clothes in the film. The author generates it on Higgsfield from `prompts/forest-comes-to-her.md`; shots F1 to F4. | A |
| E20 | **Sage earns a power at each trial** and needs it in the next chapter (author, 2026-11-19): Listen (hold Q, memory traces glow) after the river, ember orbs (click, a ball of ember light that thaws, lights, carries wisps and breaks jars) after the grove, levitation (hold Space in the air, rise to about 4 m and glide, no wings) at the transformation. Plan: `specs/SCOPE_PLAN.md`. | A |
| E21 | **Missions start when she walks up to them, and the world reacts to her powers everywhere**, in story order. Difficulty is in the thinking: no timers, no failure, hints that escalate after about 60 and 120 s. River word-stones are set in verse order. | A |
| E22 | **Levitation, not flight:** a ceiling of about 4 m (about 8 m after dawn), never above the canopy; the mist wall still blocks. A movement-state model in `Player` keeps the existing colliders. | A |
| E23 | **Free roam after the credits ("Keep wandering"):** the healed valley, all powers, 20 hidden mushrooms (a fairy ring blooms when all are found) and 20 hidden stones (a cairn lights up). Rewards are light and sound only; any words are the author's. | A |
| E24 | **No retention mechanics in the gift.** The gifting-service idea is parked until after Nov 24 (`docs/ideas/gift-studio-brief.md`). | A |
| E25 | **The grove is a hunt** (author, 2026-11-20: the five things lay together, "there really isn't a notion of treasure hunt"). Each riddle names its answer and, to one who thinks, where it would be: the river stone at the creek's still pool, the acorn by a stump, the feather by a great stone, the frond beside the trail she came by, the bloom at the laurel on the slope. They lie 20 to 37 m from the grove's middle in five directions, each beside a real prop on every tier (`GROVE_HIDES`, `hidingSpot`). Asking a tree a second time, or waiting 50 s, gives a line saying where to look; at 120 s the answer glows and guidance points to it. The where-lines are drafts. | A |
| E26 | **The picture is drawn to a budget, not to the screen** (author, 2026-11-20: the GPU and fans ran too hard). Frames are held to 60 a second; the drawing buffer is capped per tier (high 2.8 MP, medium 2.4, low 2.1) and sharpened after it is stretched; a governor shrinks it further when frames run late; nothing is drawn behind a film and a paused world is drawn ten times a second. | A |
| E27 | **Three keepsakes from the author's story** (author, 2026-11-20: "Yes, all three"), all optional: a bark boat with a yellow flower set on the running creek at the bend; the night trail begins with the lantern unlit until she strikes Granny's lighter (it lights by itself after 25 m walked or 90 s); four memory lights by the keeper's trail, each showing a moment of Granny. Granny's lines are the author's own sentences from the story, copied and never reworded (`content/keepsakes.ts`); the three prompts are drafts. None is story state. | A |
| E28 | **The den is a cave behind the waterfall** (author, 2026-11-20, from the story's chapter five). The terrain is unchanged: a roof of rock is built out from the cliff over the keeper's shelf, the creek runs over it and falls from its lip as a curtain across the mouth, and walls, jambs and stepped shoulders tie it into the hillside (`DEN_CAVE`, `denCave.ts`). The den, the shelf and the plunge pool sit on the creek's line. She still rises to the shelf (E22), through the water or beside it. This closes the open canon check on the ledge. | A |
| E29 | **The keeper is a solid figure, not a card** (author, 2026-11-20: "make bigfoot 3D"). He is raised from his three painted portraits: the cut-out gives the outline, the distance inside it the thickness, with a front and a back that meet at the rim and blend between poses as morph targets (`keeperRelief.ts`). His front is the painting; his sides and back are fur from its blurred colours. It is a relief, not a sculpted model: an image-to-3D model from the reference sheet would need credits and the author's yes. | A |

## 4. Look and sound

| # | Decision | Status |
|---|---|---|
| V1 | **Painterly realism**: Michi-Neko's warmth and richness, Smokies flora and light, Island's rendering craft. This replaces the v1 "grounded cinematic realism" rule. No low-poly, no cartoon, no neon bloom. | A |
| V1a | **Storybook-ideal Smokies** (author, 2026-11-18), replacing "believable first, magical second" and the 2026-11-17 realism pass: the real plants and shapes of the cove, heightened into an ideal, luminous version (fuller blooms, richer colour, glowing water, more drifting light). Still painterly, never cartoon and never neon; magic colours stay rhododendron pink and ember gold. | A |
| V2 | Flora: cove hardwoods (tulip poplar, yellow birch), eastern hemlock, dense rhododendron thickets, ferns, moss, wet grey boulders, leaf litter, a rocky creek with small cascades and a waterfall. | A |
| V3 | Sage outfits: **bookstore and night** = pink-and-cream knit cardigan, pale pink top, blue straight jeans, cream sneakers (from her real photo). **Dream** = grey tee and blue plaid pajama pants, barefoot. **Drive and forest before transformation** = sage-green cardigan, white tee, dark jeans, brown boots. **Fairy** = long moss-green layered skirt, deep-umber wrap or short cloak embroidered with rhododendron and fern, leather satchel holding the journal, boots, hair half-up with small leaves woven in. Curly brown hair with caramel highlights, falling to the middle of her back (author, 2026-11-17), and thin dark round glasses throughout. No tattoo. | A |
| V4 | Music: Appalachian and intimate (mountain dulcimer, fiddle, soft piano, low strings). One recurring "Granny" motif that opens with the chickadee's two-note *fee-bee*: broken in the Hollowing, warmer with each healing, whole at dawn. **Free-to-use sources only.** No AI-generated music. | A |
| V3b | **Locked 2026-11-17.** Sage's look is refined on the Rocketbox base (longer, fuller hair; dark thin glasses; lighter cardigan). Tripo's free plan cannot export, and the author judged its results not good enough. | A |
| V3a | Bookstore and night outfit keeps the base model's brown slouchy boots instead of cream sneakers (geometry, not texture). | C |
| V5 | Ambient sound from Freesound (CC0 filter) and the Sonniss GDC bundle. | C |

## 5. Runtime AI and data

| # | Decision | Status |
|---|---|---|
| D1 | Runtime AI is used for: the forest's spoken reply to the two written memories (river, den), ambient forest "whispers", and varied hint lines. **Not** for Granny's note, story beats, Granny's dawn words, the dedication or the hidden memory; the author writes those. | A |
| D2 | Guardrails: in-character system prompt, 1–3 sentences, ~3 s timeout, an author-approved fallback line for every call site. The game never blocks on AI. | A |
| D3 | Provider: **Hive (OpenAI-compatible API) with `deepseek-ai/deepseek-v4.1-flash-1017` for development**, behind a one-setting provider switch. Never call api.deepseek.com directly. The production model is chosen on **Nov 21** after a retention check. | A |
| D4a | The forest voice persona and fallback lines in `AI_FOREST_VOICE.md` are approved. | A |
| D4 | The forest speaks as "we": slow and fragmentary while broken, more fluent with each healing, with Granny's turns of phrase surfacing. It never claims to be Granny. | A |
| D5 | Data: **one Supabase table** keeps her written memories and the forest's replies as a keepsake. No accounts. Game progress stays in localStorage. The journal tells her: *"Your memories will be kept."* | A |

## 6. Technology (author delegated architecture to Claude; supersedes `docs/TECH_SPEC.md` stack)

| # | Decision | Status |
|---|---|---|
| T1 | **Next.js (latest stable, App Router, Turbopack)** on Vercel. The game mounts as a client-only component; AI and Supabase calls go through Next.js route handlers so keys never reach the browser. (Author's choice, overrides v1 "no Next.js".) | A |
| T2 | **Vanilla three.js (r186+) with `WebGPURenderer` and TSL, which falls back to WebGL 2 automatically.** No React Three Fiber, no ecctrl. Reason: both reference games are vanilla three.js under MIT, and porting their proven systems (terrain, grass, foliage, sky, water, character, audio, quality tiers, test harness) is far faster than rebuilding them in R3F. Island runs this exact setup with a WebGL 2 fallback. React renders only the UI layer (menus, journal, HUD) over the canvas. | C |
| T3 | Quality tiers auto-picked per GPU (low / medium / high), as in Island. High targets the Mac; low/medium must hold ~30+ fps on the Windows laptop. | C |
| T4 | Physics: a heightfield plus simple primitive colliders (Island / Michi-Neko collider-grid approach). Add Rapier only if that proves insufficient. | C |
| T5b | **Superseded look:** the author rejected the Rocketbox-based Sage. Sage is now generated from her character sheet with image-to-3D (Tripo multiview first, Meshy as the second attempt), auto-rigged by the generator, and imported through `tools/char/import-generated.mts`. The Rocketbox build stays only as a stand-in until the generated model lands. | A |
| T5a | Base avatar is Rocketbox **Female_Adult_14** (wrap cardigan, jeans, slouchy boots). Converted without Blender (three's FBXLoader → GLTFExporter in headless Chrome); clips copied by bone name from Island's retargeted set with a pelvis rest-frame fix; outfits repainted from the albedo; glasses and curly hair are procedural, parented to the head bone. | C |
| T5 | Sage's base body: a **Microsoft Rocketbox female adult avatar (MIT)**, converted to GLB, outfits repainted per scene, procedural glasses mesh, hair evaluated against the reference. Animations: **Quaternius Universal Animation Library (CC0)** retargeted, plus Mixamo if needed. Meshy/Tripo free credits are reserved for the **fairy outfit**, Bigfoot and extras (see `CREDIT_SPEND_SHEET.md`). | C |
| T6 | Trees: EZ-Tree (MIT) and/or Island-style procedural trees tuned to Smokies species. Ground and rocks: Poly Haven CC0, compressed to 1K–2K KTX2. Total download budget ~40 MB for the forest. | C |
| T7 | Water: flowmap creek shader with a `flow` uniform (0 = still and glassy, 1 = running) so the river can heal on screen. | C |
| T8 | Work method: Island's **builder / critic loop**. After each packet a separate critic agent screenshots fixed camera spots and lists concrete gaps against references; the builder fixes the biggest gaps first. | C |
| T10 | A small data-driven shot player inside the engine (no second framework) drives every Level 1 shot and can capture at a fixed timestep. | C |
| T9 | Attribution: every third-party asset goes into `CREDITS.md` and the in-game credits screen. Code adapted from Michi-Neko and Island keeps their MIT notices. | C |

## 7. Budget and process

| # | Decision | Status |
|---|---|---|
| B1 | **Zero cash spend. Free credits only.** Meshy (100/mo, Meshy 6 Lite downloads only), Tripo (~200), World Labs Marble (free plan cannot export, so preview-only), Intangible (400), Google Flow (50/day). Prompts are written and approved before any credit is spent. | A |
| B2 | Claude Code runs in 5-hour usage windows. The build is split into packets of one window each, ~2 per day, Nov 17–22. | A |
| B3 | Claude decides code, architecture, asset selection and minor/mid creative details. The author decides anything major that is not already decided here. | A |
| B4 | Author text deadlines: book list (done), Granny's note and the folk-tale pages by Nov 19; Granny's dawn words, the dedication and the hidden memory by Nov 20. Until then the build uses placeholders marked `DRAFT`. | A |

## Superseded v1 statements (for the record)

- Age 23 / 22 → 27 (S1).
- "Game does not show the Bigfoot confrontation" → it is the climax (S10, E6).
- Linear trail / guided camera → open creek valley, third person (E4).
- Vite + R3F + ecctrl → Next.js + vanilla three.js WebGPU/WebGL 2 (T1, T2).
- "No LLM inference or API keys in the player's core flow" → AI is used with fallbacks; the flow never depends on it (D1, D2).
- "No backend or database" → Next.js route handlers + one Supabase table (D5).
- "Grounded cinematic realism" → painterly realism (V1).
- Phone support → out of scope (G4).

## Change log

- 2026-11-18 (evening): the Dream film is back (E16); D00, falling asleep, is in the game as the last shot of the night film.
- 2026-11-20 (night): E28 the cave behind the waterfall, E29 the keeper as a solid figure.
- 2026-11-20 (evening): E27 the three keepsakes.
- 2026-11-20 (after the author played the build): E25 the grove as a hunt, E26 the picture drawn to a budget. The author approved the stones game and the pages. The author's full story (five chapters) was pasted in chat; where it differs from the game is listed in HANDOFF for the author to settle.
- 2026-11-19 (scope grill): E20 powers per trial, E21 missions she starts and harder thinking, E22 levitation not flight, E23 free roam with 20 mushrooms and 20 stones, E24 no retention mechanics; scope in `specs/SCOPE_PLAN.md`.
- 2026-11-18 (reconciliation grill): E16 forest play first and what is dropped, E17 world missions, E18 the valley opens in levels, E19 the fourth film, V1a storybook-ideal look (author, "yes to all").
- 2026-11-16: v2 created from the planning grill. v1 docs archived to `docs/archive/v1/`.
- 2026-11-17: D4a forest voice approved; Sage's Rocketbox look **rejected** by the author ("does not look like her at all"); T5b below.
- 2026-11-17: V3 hair to mid-back, V3b look refined on the Rocketbox base (author).
- 2026-11-17: E15 jump and faster movement (author).
- 2026-11-17 (round-2 grill): E14 refined (Intangible = Dream + kitchen; Bigfoot in-engine only; Flow back for retries; stills approved before video); Sage's four bookstore lines approved.
- 2026-11-17 (round-1 grill): E12 bookstore ritual, E13 three innovations, E14 film tools (Intangible for Dream and den; Dream is a film); V3b locked; Marble dropped.
- 2026-11-17: E11 world-first production (author); T5a base avatar and pipeline, T10 shot player, V3a bookstore boots (Claude).
