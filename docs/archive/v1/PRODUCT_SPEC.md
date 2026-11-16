# SAGE — THE GUARDIAN FAIRY
## Product Requirements & Experience Specification
**Version:** 1.1 (third-person experience revision; not story canon)
**Important:** `docs/THIRD_PERSON_DIRECTION.md` overrides earlier point-and-click/guided-camera assumptions; Sage is a third-person walkable adventure. `docs/VISUAL_ART_DIRECTION.md` defines the required in-engine visual approval, and `docs/THIRD_PERSON_IMPLEMENTATION.md` defines movement/physics acceptance.  
**Date:** November 15, 2026  
**Release:** November 24, 2026  
**Owner:** Author and creator  
**Status:** Approved project direction; narrative details remain author-controlled

> **We are not building software that generates stories. We are building software that makes a story inhabitable.**

---

## 1. The promise

Sage is an original fantasy story written by its creator. The birthday gift is a physical manuscript and an interactive world made from the same imagination. A reader can encounter places that once existed only on the page. She can inspect objects, discover fragments of history, make a choice, and witness the world acknowledge what she did.

The ambition is not to create the largest world. It is to make a small world feel alive, authored, and worth returning to.

The book must stand alone as literature. The game must stand alone as an experience. Together they should create more meaning than either could on its own.

### Why this matters
The recipient shares the name Sage with the protagonist, but the protagonist is a fictional person with her own motives, fears, and arc. We must never flatten her into a generic avatar for the recipient. A personal dedication can bridge the two, but the character deserves artistic integrity.

This project also serves as a hands-on research project in realtime graphics, narrative systems and asset pipelines. That purpose is subordinate to the emotional quality of the gift.

## 2. Audiences and jobs to be done

**Primary — Sage, the recipient/player.**  
When I receive a story created for me, I want to enter its world, feel wonder, discover its secrets at my own pace, and have something beautiful I can revisit.

**Secondary — the author/creator.**  
When my story changes, I want the interactive companion to evolve without rewriting the engine. I want to retain control of canon and spend my energy writing rather than debugging.

**Tertiary — the engineer/learner.**  
When I build a world, I want to understand scene graphs, assets, rendering, game-state transitions, performance and tradeoffs—not simply delegate opaque implementation to Claude Code.

**Not a release audience:** general creators, Indian film studios, multiplayer communities, users generating arbitrary new worlds. Their needs must not dictate this release.

## 3. What the gift contains

1. **The manuscript:** An original short story written and revised by the author, targeting 10–20 designed pages (approximately 4,000–5,000 words as a working estimate; final pagination depends on layout). A complete emotional arc and a deliberate ending matter more than a particular word count.
2. **The playable companion:** A 10–15 minute web experience, accessible by URL or QR card, with a realistic, third-person **walkable** 3D forest, a visible controllable adult female character, a light narrative prologue, discoveries, meaningful player choice, a visible consequence, and a conclusion.
3. **The dedication:** A separate personal message in the physical book and in the digital experience, deliberately outside the fictional canon.
4. **The keepsake:** Exportable/printable story, preserved source and game assets, and an experience designed for revisiting rather than expiring with API credits.

## 4. Core experience

### Narrative framing
The precise plot is not yet finalized. Story decisions are recorded in story/CANON.md only when approved by the author. The game is a **companion or playable doorway**, not a mandate to adapt all 10–20 pages literally.

**Spoiler policy:** Default to a spoiler-light playable prologue that can be experienced before or after reading the book. Later revelations are included only after explicit author approval. Never inadvertently reveal the grandmother's fate, the antagonist or the story's ending through asset names, visible UI, or preview thumbnails.

### Experience journey

| Moment | What the player experiences | Intended feeling | Release method |
| --- | --- | --- | --- |
| Invitation | Title, brief invitation and clear Start action | Curiosity | Illustrated lightweight UI |
| Ordinary world | A bookstore and an object that should not behave as it does | Intimacy and unease | 2D / 2.5D, not full scene simulation |
| Crossing | An authored camera and sound transition into the forest | Wonder | Controlled sequence |
| Forest | A small explorable clearing with legible points of interest | Agency, mystery | Real-time 3D |
| Discovery | Inspect an object, uncover a clue, update a journal | Recognition | Narrative interaction |
| Decision | Make a choice; the forest visibly responds | Responsibility | Deterministic story state |
| Resolution | A contained emotional payoff and a door to the next adventure | Completion and longing | Ending scene |
| Dedication | An authored note from the creator | Love | Readable, skippable and replayable |
| Return | Continue, revisit, or restart | Ownership | Local save and chapter entry |

**Target session:** 10–15 minutes. The player should never be required to solve an obscure puzzle, download an app or create an account.

### A good first interactive moment
The player examines a mysterious object associated with Sage's grandmother; a choice changes the forest's light, opens a path or alters a later line of dialogue. This is a **gameplay prototype**, not a final plot fact. The author decides the actual object, wording, consequences and emotional purpose.

### Interaction loop
**Notice → Approach → Inspect → Interpret → Choose → Witness consequence → Remember.**

Every interactive object should justify its presence by revealing character, enriching atmosphere, showing a rule of the world, or producing a meaningful consequence. "Click things to make them glow" is not enough.

## 5. Design language

### Visual principles
**Intimate before epic.** A warm bookstore, an immense forest that nevertheless feels close enough to touch, the sense that small objects carry old stories.  
**Wonder with unease.** The forest is beautiful but not a theme park; it has intentions and secrets.  
**Readable composition.** Fewer carefully lit focal points are preferable to dense asset clutter.  
**Change communicates meaning.** Light, wind, sound, movement and spatial framing react to narrative events.  
**Avoid premature character animation.** Use guided perspective and camera movement for the first release. A rigged walking avatar with believable idle/walk/run animation and movement controls is now a birthday-release requirement.

Working motifs (not established lore): marginal notes, paper fibers, luminous motes, bark, roots, soft gold against deep blue/green, patterns that evoke remembrance. These are art-direction proposals, not canon.

### Interface principles
The interface should resemble a beautiful book brought to life—not a game dashboard. Large legible typography, restrained controls, meaningful animations, no constant floating HUD. Use a contextual **Inspect** cue, a minimal journal, a clear menu and a visible way to pause or return. Mobile is first-class.

The camera smoothly follows an avatar in third person with orbit control. Players walk/run through the scene and inspect nearby points of interest via E or tap. We do not build a huge open-world map, combat or physics puzzles for the birthday.

### Sound
Sound is optional and **off until user interaction**. Ambient layers can increase presence, but the game must remain fully understandable without audio. Provide mute and reduced-motion controls. All music must be original or correctly licensed.

## 6. Narrative system and author agency

The game should support future complexity through **stable story identifiers and explicit narrative conditions**, not through a giant branching dialogue tree built for imaginary chapters.

The author can define:
- **Chapter:** a release unit with its own opening, change and ending.
- **Scene:** a narratively meaningful sequence occurring at a location.
- **Location:** a persistent place, perhaps visited across scenes.
- **Beat:** a player-visible piece of narrative action or information.
- **Choice:** a small set of authored responses with specified consequences.
- **State:** what the player knows, has discovered or changed.
- **Callback:** a later line or visual event that acknowledges an earlier choice.
- **Subplot:** an author-maintained thread with goals, turns and payoff; it does not require a distinct engine.

Not every story scene is a game scene. Some should remain prose. A scene becomes interactive only if interaction improves the emotion or helps the player understand Sage.

### Scene selection rubric
Score prospective interactive scenes on:
1. Emotional necessity — is this a turning point for Sage?
2. Interactivity — would a player decision or discovery enhance it?
3. Visual specificity — can the place communicate something unique?
4. Spoiler safety — can this be revealed at the intended point?
5. Feasibility — can we produce it well with available time and assets?

Choose the first scene with high emotional and interaction value, not merely the most spectacular environment.

### Canon governance
- **Approved canon:** story/CANON.md; only author-approved facts.
- **Drafts:** private unfinished prose.
- **Experiments:** alternate twists, provisional characters and simulations.
- **Published game content:** approved, spoiler-reviewed material associated with content-version identifiers.
- **Dedication:** personal writing, separate from the story universe.

Claude may ask questions, critique, test scenarios and implement approved game mechanics. It may not write final manuscript prose or convert speculative lore into a fact.

## 7. Birthday scope and non-goals

### P0 — Must ship
- Coherent, authored 10–20-page book or an explicitly chosen shorter complete edition.
- A responsive game with an invitation screen, short prologue, 3D forest, at least three inspectable points, one meaningful choice and visible consequence, a clear ending, and the dedication.
- Understandable touch interaction, visual loading/error/fallback states, basic progression save, replay/restart.
- No live paid AI call required to play.
- Tested on a real mobile device and a desktop browser.
- The source remains private and backed up.

### P1 — Add only after P0 is stable
- Multiple cinematic camera positions.
- Optional ambient audio and a journal of discoveries.
- Second meaningful choice with a callback.
- One bespoke asset or scene exported through Intangible.
- Save export/import if it fits schedule; otherwise document local-save limitations.

### P2 — After the birthday
- Additional playable chapters, a chapter select screen, richer relationship state.
- Player avatar, complex navigation, NPC AI, animated cinematics.
- Synchronization across devices, an author-facing editor, multi-world creation.
- Any commercial creator tooling.

### Non-goals
No general-purpose game engine, 3D authoring SaaS, chat-with-NPC LLM runtime, live generation during play, multiplayer, inventory economy, combat, open-world traversal, account system, database, or model-provider billing.

## 8. Success and quality gates

### Emotional acceptance
The recipient can tell what is happening, why her actions matter, and when the experience has reached its intended ending. The 3D presentation adds emotional meaning to the story rather than distracting from it.

### Usability acceptance
- Start playing without an account or technical instructions.
- All essential actions work with mouse, keyboard alternative where applicable, and touch.
- Every puzzle/choice has a non-blocking path to progress and a clear response.
- The final dedication remains available without replaying the entire adventure.
- Failure to render 3D exposes a legible illustrated/story fallback.

### Reliability acceptance
- No blank screen on unsupported WebGL.
- A failed or slow model asset does not make the story inaccessible.
- State survives a reload in the same browser; restarting is deliberate.
- Links work on the intended phone; HTTPS and production build verified.
- No API secrets or private manuscript drafts leak unintentionally into published assets.

### Performance targets (design goals; measure on device)
- Aim for responsive 30 FPS on a typical recent phone during interactive scenes, and 60 FPS where practical on desktop.
- Aim for a first meaningful screen within approximately 3 seconds on ordinary broadband; progressive load for the 3D scene.
- Start with a compressed scene asset budget of about 10–15 MB, to be revised after actual mobile tests.
- Optimize actual bottlenecks rather than implementing an elaborate performance framework up front. Prioritize desktop visual fidelity and reduce effects/assets on mobile.

### Security and privacy
A private GitHub repository does **not** make a deployed Vercel URL private. The birthday game should include only the material the recipient is meant to see. An unlisted URL is convenience, not access control. Do not expose personal contact details, secrets, unpublished prose, or private photos without explicit consent.

## 9. Priorities and production timeline

**Sunday November 15 — Plan.** Story character psychology, central mystery, provisional arc, chosen interactive moment, art direction, release contract and technical risk spike. Do not build a broad platform.

**November 16–17 — Prove the interaction.** App scaffold, placeholder forest, an inspectable object, a choice, a scene reaction and saved state.

**November 18–20 — Write and realize the narrative.** The author produces prose; the game integrates approved text, the prologue and final narrative events. Verify the Intangible export pipeline early or commit to procedural/Blender/free-asset fallback.

**November 21–22 — Polish and test.** Structural manuscript revision, atmosphere, lighting, device testing, accessibility, errors and performance.

**November 23 — Freeze and package.** Print/export the manuscript, prepare dedication and QR artifact, production smoke test, backup release.

**November 24 — Give the gift.** No essential feature should require a same-day code change.

**Cut order if schedule slips:** extra scenes → character model → cinematic effects → optional audio → journal polish. Never cut the core story ending, basic usability, or the physical gift to preserve speculative engine work.

## 10. Longer-term thesis — intentionally unproven

The second story is the real test of reusability. If a different narrative can reuse the scene contracts, interactions, state engine and asset pipeline without substantial rewrites, we have learned something about story-driven world creation.

Do not productize after one example. Avoid introducing employer-overlapping commercial features without separately reviewing intellectual-property and outside-work obligations.

## 11. Unresolved author decisions

Before replacing placeholder content, the author should decide:
1. The protagonist's voice and viewpoint.
2. The emotional promise and working ending.
3. Which secrets the player may learn before reading the manuscript.
4. What first object or event constitutes the playable mystery.
5. What one consequential choice the player makes.
6. Whether game events are canonical to the written story, a prologue, or a parallel adaptation.

These are **story decisions, not engineering blockers**. Until decided, Claude Code should implement placeholders with unmistakable labels.

---

### Product test

> If the 3D vanished tomorrow, would the story still be worth giving?  
> If the story vanished tomorrow, would the 3D still have a reason to exist?  
> The first answer must be yes. The second should be no.
