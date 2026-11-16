# SAGE — THE GUARDIAN FAIRY
## Product Requirements & Experience Specification — The Hollowing
**Version:** 1.2 **DRAFT / PROPOSAL** (2026-11-16)
**Release target:** November 24, 2026
**Relationship to existing documents:** A narrative/interaction-focused proposed revision to `docs/PRODUCT_SPEC.md` v1.1. This document does **not** supersede approved canon, `story/CANON.md`, nor technical-art contracts. Keep it draft until the author reconciles the noted story contradictions.
**Owner:** Story author. Claude Code implements approved release content only.
**Existing work:** `docs/TECH_SPEC.md`, `docs/THIRD_PERSON_DIRECTION.md`, `docs/VISUAL_ART_DIRECTION.md`, `docs/THIRD_PERSON_IMPLEMENTATION.md`, `docs/CLAUDE_TECH_ART_SPIKE.md`, and GitHub issue #1.

> We are not building an AI story generator or a miniature open-world RPG. We are building an original short story and one believable, walkable fantasy experience where the player helps a living forest remember.

## 1. Product promise and thesis
The written story is a complete, intimate fantasy about Sage, a young woman in modern North Carolina who follows her vanished grandmother's trail into a sentient forest afflicted by **The Hollowing**. An element of **The Broken Covenant** explains the cost of guardian magic. The player's game experience makes the story's central idea physically felt: **an offered memory changes a dying world**. The forest initially appears wondrous; the player discovers this was a protective illusion concealing a wounded world.

**Desired feelings in order:** familiarity and grief → curiosity → wonder → mistrust → responsibility → cathartic hope.
**Theme:** The true power of a fairy is courage in answering the call. Remembrance is an act of care and sharing, not possession.
**Anti-promise:** No AAA/GTA photorealism, giant map, live generative AI, full book adaptation, cinematic pre-render mistaken for gameplay, or free-form AI worldbuilding engine.

## 2. Audience and deliverables
1. **Recipient/player:** a gifted book and a playable, meaningful, beautiful third-person browser experience that can be revisited.
2. **Author:** retains full control of manuscript, dialogue, final revelations and personal dedication; can rewrite beats without changing physics/controller code.
3. **Engineer/learner:** learns realtime graphics, 3D asset production, authored interactions, visual state transitions and simple deterministic narrative state.

**Deliverable A, book:** a complete 10–20 designed-page short story (rough working target 4,000–5,000 words; pagination and pacing matter more than count) including resolution of grandmother and antagonist.
**Deliverable B, game:** a polished 10–15 minute browser companion: invitation → brief illustrated prologue → third-person walkable forest → three discoverable sites → one fully interactive memory-offering ritual → visible environmental restoration → an emotionally coherent short ending → private dedication.
**Deliverable C:** downloadable/printable keepsake manuscript, QR/link, backup.
**Distribution:** static web deployment; no account, database, runtime LLM or paid inference.

## 3. Author-supplied plot foundations vs open questions
### Author's latest desired direction (Nov 16)
- Sage works in a bookstore, loves her vanished grandmother's books, encounters a cryptic note, and follows its clues to a guardian forest.
- The forest is losing its memory: rivers, trees, animals and even seed/rain lose their patterns.
- Illusory beauty conceals its present damaged state.
- The grandmother came to contain the forgetting and became part of the forest's memory/spiritual fabric.
- Sage is tested for integrity. Memory can restore the river and other creatures.
- A mysterious antagonist eventually manifests as Bigfoot, himself damaged by human commodification; Sage's aim is reconciliation as well as restoration.
- An ancient guardian bargain threatens Sage's own memory; a third path could break it.
- Final image: the grandmother's spirit blessing Sage, with the forest understood as a shared ecology of spirits and lives.

### Canon conflicts requiring author decisions BEFORE manuscript continuity lock
- Sage is **27** in latest introduction, **22** in Chapter 1, and **23** in old `story/CANON.md`. Adopt **27 provisionally**, await explicit reconciliation.
- It is grandmother's birthday **and** disappearance anniversary in Chapter 1: intentional coincidence or mistaken date? Proposed: an annual private birthday remembrance of the disappearance; confirm.
- Is grandmother dead, transformed, trapped, or only a memory? The latest outline says merged into forest; the suggested fire injury is not yet a fact.
- The story uses “guardian fairy” and once “guardian angel”; standardize terminology as **guardian fairy**, unless both intentionally exist.
- Forest location: propose an **invented hidden forest rooted in the North Carolina Blue Ridge/Appalachians**, not a literal Amazon expedition, to keep travel plausible and local ecology coherent. Name not approved.
- Bigfoot's origin, agency, crimes, motive, and redemption **are open**. Avoid an unsubtle capitalism caricature or redemption without accountability.

### Recommended 1-page world rules to approve
1. The forest remembers **relations** between living things, not merely static facts.
2. The Hollowing destroys context, causing natural patterns to fail; beautiful illusions are a final self-protective reflex, not evidence of health.
3. A sincere memory can restore a local relation only when deliberately offered and connected to the living place.
4. Guardians traditionally **surrender** a personal memory; receiving forest power has a meaningful and nontrivial cost.
5. The protagonist's eventual third path might replace single-person sacrifice with **shared remembrance** across forest inhabitants and spirits; this must cost effort, risk and vulnerability, or it becomes an effortless loophole.
6. The grandmother's fate, Bigfoot's role in the rupture, and the reason the forest calls Sage **now** must follow a causally connected sequence.
All six are **proposals**, not locked canon.

## 4. Story outline and narrative gap closure
**Chapter 1 — Ordinary world.** Sage's working life, quiet competence, unresolved grief, self-protective habit of treating books as safe vessels rather than making attachments; grandmother's birthday/anniversary ritual. **Gap:** define her concrete daily want and a real bookstore incident (e.g., a familiar book silently loses words).
**Chapter 2 — Dream.** Not just a jump scare: reveal an emotionally personal impossible detail that only grandmother would know. Wake with a trace or contradictory clue. **Gap:** dream must affect investigation.
**Chapter 3 — Calling.** Note + marginalia + archive independently identify a believable route to a hidden Blue Ridge forest. Sage **chooses** to go despite a concrete cost. **Gap:** why note only makes sense now, why she cannot simply walk away.
**Chapter 4 — Trials.** A single ancient rule is tested in increasingly harder situations; a woodcutter/axe allegory may inspire, but avoid three unrelated moral quizzes. Trials must preview the actual final dilemma: taking, keeping or sharing. **Gap:** stakes and forest's agency.
**Chapter 5 — The Hollowing.** False beauty drains away; river stops, glass trees and silenced animals appear. Link cause to antagonist's attempt to own/control stories, broken covenant and grandmother's sacrifice. **Gap:** explain why a forest of accumulated spirits can still forget (their connections have been severed).
**Chapter 6 — Offering / Confrontation / Return** (recommended addition; don't force all this into Chapter 5). Sage restores local memories, encounters the antagonist's wound and responsibility, rejects the old zero-sum bargain through a consequential collective act. The grandmother's spirit is present but not simply restored to ordinary life. End on a specific changed belief and a new duty, not only spectacle.

**Story twist hypothesis, NOT canon:** Bigfoot was a keeper of firsthand stories who learned human extraction and hoarded memories as artifacts, severing their connection to nature. He believes preservation requires possession. Grandmother bound her own memories as a temporary bridge; now the bridge is failing. Sage demonstrates that stories remain alive only when given back to others. If this option is selected, the antagonist must actively release what he stole, not be instantly forgiven.

**Essential causal questions to answer before drafting:** Why now? Why Sage rather than any fairy? What exactly does Bigfoot want? Why is the illusion deceptive? What cost is paid by each offering? What new action lets Sage break the bargain? What survives of Grandma?

## 5. Game/player journey (P0)
| Beat / budget | What the player does | Real implementation |
|---|---|---|
| Invitation, ~1 min | Starts; encounters the note or book image | HTML + atmospheric illustration |
| Crossing, ~1 min | Watches short camera move into forest | Loading/fade to 3D |
| Exploration, ~3 min | Moves Sage with WASD/touch along authored path; finds three points | One bounded forest scene with real avatar, collision and follow camera |
| False beauty / reveal, ~2 min | Inspects clue; forest's surface illusion falters | Reuse same forest, swap visual/audio state; no second map |
| Memory offering, ~3–4 min | At failing river, chooses memory motif, may write personal words or select authored memory, confirms offering | Beautiful HTML journal overlay + deterministic scene events |
| Restoration, ~1–2 min | Sees/hears water return, foliage awaken; recognizes change | Authored realtime animation/audio/material changes |
| Ending/dedication, ~1 min | Receives a spoiler-safe message, private dedication, replay option | HTML overlay; save checkpoint |

**Three hotspots:** forgotten river (**one fully polished mechanic**); glass tree (**inspectable foreshadowing**, optional cheap response); silent wildlife clearing (**audio/clue**, optional cheap response). They are all inside **one** playable location. Bigfoot reveal, exact grandmother fate and final world-scale cure remain **in the full book** unless the author explicitly approves spoilers in the game.

### Why this scope
The manuscript should reveal and resolve the complete plot. The game should make one idea physically unforgettable. Three photoreal environments, fully animated rabbits, a custom Bigfoot boss, cinematic fire, NPC conversational AI and an open-world quest system are out of scope.

## 6. Core gameplay system: Memory Weaving
**Loop:** Notice forgetting → approach → inspect → remember → choose whether/how to give → witness the forest respond → record change.

### River ritual
1. Water is visible but still, or its channel is unnaturally vacant; ambient river audio fades.
2. Inspecting reveals an authored hint about how a river knows its path.
3. Journal opens with a prompt, e.g., “Recall a time water carried something important.”
4. Player chooses 1 of 3 **sensory anchors** (sound / movement / warmth) and either (a) writes 1–3 voluntary sentences of their own, or (b) selects an authored Sage memory. Never require personal disclosure.
5. Before confirming, present a meaningful, understandable choice: **keep the memory private / offer the memory**. No fake choice; private path can progress through a non-invasive alternative or later return.
6. The player chooses Offer, an explicit `RIVER_MEMORY_OFFERED` story event fires once.
7. The book's writing illuminates; sound returns before color; water begins flowing; grass/branches and particles respond; optional journal entry records the scene.
8. The event persists after reload; the written memory is stored locally only if player chooses to retain it; deletion/restart is clear.
9. The game does not classify arbitrary personal text with AI or generate realtime 3D objects. Visual change is **authored and keyed to the chosen sensory anchor / state**, not false semantic analysis of the text.

**Character/emotion design:** Give the journal an authored Sage-example memory for players unwilling to share personal memories. Use the player's private words as a dedication-like layer, not a payment for progression. No shame, grading, or psychological inference.

### State contracts (illustrative only)
`storyPhase: invitation|exploring|revealed|offering|restored|ending`
`forestState: illusion|hollow|recovering`
`discovered: string[]`
`riverMemoryOffered: boolean`
`selectedAnchor: sound|movement|warmth|null`
`saveVersion: number`
`personalMemoryText` optional, device-local, user-clearable; avoid logging and telemetry.

**Engineering boundary:** an authored event goes through a pure TypeScript reducer; visuals subscribe to state. No 3D mesh names controlling canon, no provider API, no extra persistence service.

## 7. Art direction and reference contract
**Visual phrase:** grounded cinematic Appalachian fantasy, not stylized low-poly, not cartoon neon, not flat procedural trees. Establish one hero 1920×1080 gameplay camera frame: fully clothed adult female, human-scale path, PBR earth and tree bark, grounded foliage, layered distance and coherent sky/fog. Once the Hollowing is revealed, preserve **art quality** while shifting materials, silhouettes, sounds, movement and particles into unsettling stillness.

**Three variations from same asset scene:** (A) inviting living forest illusion; (B) hollowed eerie reality with glass/silver trees, silence and shallow color; (C) river-restored patch with flowing sound/water and returning life. Art prompts are for **preproduction reference**, not automatic shipped gameplay.

**Asset work list:** licensed humanoid GLB and idle/walk/run rig; PBR dirt/leaves/bark/rocks and HDRI; 2–4 tree silhouettes; foliage variants; a hero river bed with flowing/restored treatment; one glass tree transformation; two authored props (book/note and memory stone/river marker); optional audio layers. Use `docs/VISUAL_ART_DIRECTION.md` for exact camera, scorecard, asset provenance, screenshots and performance gate.

**Free/provenance-first sources:** Poly Haven (CC0) for materials/HDRIs/models; Blender for GLB authoring; Adobe Mixamo for humanoid locomotion (official FAQ permits game use with Adobe ID); Sketchfab only after checking each model's individual licence and attribution. AI image outputs can be moodboards and 2D illustrations; AI 3D models must be assessed for usable GLB mesh, texture, topology, collision and rights before integration.

## 8. UX and accessibility
- Start instantly with an illustrated screen while 3D loads. Controls: desktop WASD/Shift + mouse/orbit + E; touch joystick/look + contextual action. Escape/pause, resume, restart and mute.
- Minimal HUD, high-quality typography, no gameplay blocks hidden exclusively in a visual effect; dialogue and memory journal as accessible HTML.
- Journal text input should work with keyboard/touch and be optional. Respect reduced motion; audio optional and activated by user gesture.
- Save authored story state locally with versioning; do not imply cross-device sync. If 3D is unavailable, provide an illustrated playable/readable fallback.
- Dedication separate from canonical plot. Do not expose unreleased manuscript in game bundles or deployment.

## 9. Architecture and quality gates
**Reuse existing:** Vite + React 19 + TypeScript, Three.js/R3F 9, Drei, Rapier 2 + validated third-person controller (ecctrl evaluated), simple state reducer, content modules, localStorage, static Vercel deployment. Exact dependency compatibility must be checked at install; consult `docs/THIRD_PERSON_IMPLEMENTATION.md`.

**Gate A (existing issue #1):** third-person movement, camera, collisions, idle/walk/run, E/tap, one authored event, persistence and fallback. Graybox accepted.
**Gate B (existing issue #1):** coherent realistic asset pass; actual 1920×1080 browser screenshot, movement clip, phone proof, license manifest, visual scorecard ≥80/100 and author approval. Graybox rejected.
**Gate C (new):** polished river memory ritual, authored feedback and local persistence; optional text path; correct story events and no data exfiltration.
**Gate D (new):** cohesive prologue/reveal/ending, narrative approval, no unintended ending spoilers.
**Gate E (new):** deploy, print, phone smoke test, QR, back up, freeze.

**Acceptance:** A player can control Sage, discover the Hollowing, choose to offer a memory or use an authored alternative, see the river audibly and visually recover, revisit the world after reloading, and reach a satisfying, spoiler-appropriate conclusion. Art quality is judged in the actual game, not an AI illustration. Mobile has a functioning fallback.

## 10. Priority, schedule, and cut line
**P0 by Nov 24:** finished book; one playable forest; good third-person movement; illusion→Hollowing→one restored river; memory journal; one real consequential choice; conclusion/dedication; static deployment; tests/provenance/fallback.
**P1 if P0 safe:** glass tree healing, animal sounds healing, authored second callback, spatial audio, journal polish, short ending cinematic.
**P2 after gift:** Bigfoot fully modeled NPC, branching full-book adaptation, multiple forest regions, generated personal memory scenes, larger living ecosystem, more fairy abilities.

**Nov 16:** decide plot rules, unblock story, research/select asset candidates, author one pivotal scene, issue planning. **Nov 17:** Gate A mechanics. **Nov 18–19:** Gate B visual shot and book draft. **Nov 20–21:** Gate C river ritual and edit manuscript. **Nov 22:** narrative polish, phone/fallback QA. **Nov 23:** freeze, print, publish and test. **Nov 24:** deliver; no planned critical changes.

**Cut order:** Bigfoot 3D → second restored environment → animated animals → elaborate cinematic → optional sound → extra journal polish. Do **not** cut book ending, reliable player controls, one genuine memorable memory-to-world effect, or ability to complete the experience.

## 11. Writing sprint: first 3–4 hours
| Time | Task | Exit artifact |
|---|---|---|
| 00:00–00:25 | Resolve Sage's age, birthday/vanishing date, POV, her belief/flaw/want | one-page character sheet |
| 00:25–01:05 | Decide Hollowing rules, broken covenant, true antagonist motive, why now | 6-rule world bible + causal chain |
| 01:05–01:45 | Fix grandmother's fate and note/bookstore/dream clue sequence | 10-line mystery timeline |
| 01:45–02:25 | Create 8–10 scene cards with want/obstacle/choice/reversal and place in book vs game | structural outline |
| 02:25–03:15 | Write river memory-offering scene in author's own prose; include sensory memory and emotional cost | ~500–900 rough words |
| 03:15–03:45 | Turn scene into interactive beats; define reveal and three scene visual states | one interaction storyboard |
| 03:45–04:00 | Freeze only proven decisions; park nonblocking ambiguities; assign art shortlist | updated author decisions + task order |

This is a **plot-unblocking sprint**, not a promise to finish the whole manuscript within four hours.

## 12. Parallel AI asset/inspiration work
**Perplexity research agent:** research 3–5 real game-play visual references (actual screenshots vs concept art labelled), CC0/compatible Appalachian-like forest asset candidates, independent licence links, example authored river/forest healing visual mechanisms, and one avatar/locomotion pipeline; return a comparison matrix, not a fabricated asset zip.
**Image generation:** generate 3 separate **reference boards**, all explicitly concept-only: living forest camera shot; damaged forest SAME camera; restored-river SAME camera. Then one 4-panel UX storyboard for journal and river reaction. Consistency of viewpoint and object placement matters more than image count.
**Blender / asset tools:** generate/export or source actual environment GLBs, inspect format and geometry, optimize, test in R3F. Do not mistake visual concepts, Gaussian splats or video clips for collision-ready assets.
**Claude Code:** execute issue #1 Gate A, receive author review, Gate B, then only the new memory/story-content issues. Each task must report tested behavior, licensed assets, screenshot and known gaps. No autonomous canon decisions or unapproved paid credits.

## 13. Open author decisions and gate to production content
1. Sage age: latest 27 vs chapter 22 vs old canon 23.
2. Whose birthday is it and why disappearance on that date?
3. Does Grandma die, become a spirit, or remain partly conscious? What can Sage lose by choosing her?
4. What exactly did Bigfoot do to cause the Hollowing; why does he stop; what accountability remains?
5. How is a gift of memory distinct from permanent erasure? What cost makes the third path earned?
6. Which 1–3 narrative facts may the game reveal without spoiling the manuscript?
7. What is the exact first playable memory scene and ending line? These require authored/approved prose.

**Go/no-go rule:** Claude may implement placeholder story events before those answers; do not publish speculative dialogue or unresolved canon in the birthday build.

## Research references
- `docs/VISUAL_ART_DIRECTION.md`, `docs/THIRD_PERSON_IMPLEMENTATION.md`, `docs/CLAUDE_TECH_ART_SPIKE.md`
- Poly Haven licence: https://polyhaven.com/license
- Mixamo FAQ: https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html
- Sketchfab model attribution guidance: https://sketchfab.com/developers/download-api/guidelines
- *Season: A letter to the future* (memory capture and journal as mechanic): https://www.play-season.com/media
- *Eastshade* (authored physical-world change through creative activity): https://eastshade.com/eastshade-game/
