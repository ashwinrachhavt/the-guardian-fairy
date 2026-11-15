# Sage — Claude Code Execution Playbook
**Purpose:** Get a beautiful, reliable result with a small number of deliberate requests while keeping the author informed and learning.
**Use after:** docs/THIRD_PERSON_DIRECTION.md, docs/VISUAL_ART_DIRECTION.md, docs/THIRD_PERSON_IMPLEMENTATION.md, docs/CLAUDE_TECH_ART_SPIKE.md, docs/PRODUCT_SPEC.md, docs/TECH_SPEC.md, story/CANON.md. The newer third-person art/implementation specifications supersede the earlier guided-camera plan. **Use the plan-only Prompt A and gated Prompt B/C from CLAUDE_TECH_ART_SPIKE.md for the first engineering implementation**, then return to the broader release prompts in this playbook.
**Birthday:** November 24, 2026.

> Claude is the implementation partner, not the product manager and not the author of Sage's story. Every prompt should produce a demonstrable result and evidence that the owner can inspect.

## Working agreement

1. Work on a feature branch; keep main releasable.
2. Read the canonical specs before touching code. Summarize conflicts; do not assume all previous proposals are binding.
3. **Plan → inspect → implement → test → explain → ask for review**. Do not make unreviewed architecture decisions that expand the feature set.
4. Keep patches small and cohesive. An attractive screenshot is not proof that game logic works.
5. Do not generate final character dialogue, manuscript passages or new lore. Use obvious provisional text in the playable prototype.
6. No paid model/provider calls, asset purchases, subscriptions or Intangible credits without explicit permission.
7. At each checkpoint provide: files changed, behavioral demo, testing evidence, tradeoffs, one thing the author should learn and the next smallest action.
8. Don't claim a manual test ran without actually running it; distinguish instructions to the author from observed evidence.

---

## November 15: decisions to settle before coding

### Literary decisions (owner)
- What does Sage believe about the grandmother's absence?
- What is Sage's current personal desire and fear?
- What concrete event starts the story?
- What is the short-story's central tension and provisional ending?
- Which portions can appear in the playable experience without spoiling the manuscript?
- What object, choice and consequence can carry the first game interaction?

If undecided, use placeholders; continue building the **mechanic**, not the unfinished fiction.

### Creative-technical decisions (owner)
- Camera: free third-person follow/orbit while exploring, authored cinematic angles for reveals.
- First playable 3D space: one realistic walkable forest trail/clearing, 3D character and collisions.
- Presentation: elegant literary HTML overlay plus scene.
- Primary device: phone, then desktop.
- Sound: opt-in, optional.
- Initial assets: procedural geometry; replace later.
- Export test: Intangible only after confirming account permissions/cost.

### Architectural decisions (already made)
Static Vite React TS / R3F 9 app; Rapier physics and compatible third-person character controller; one story reducer; release-only content; local saves; Vercel static delivery. No AI server, no monorepo, no generic editor.

---

## Prompt 0 — Design review (planning only; no source changes)

**Superseded for the initial third-person technical-art spike by `docs/CLAUDE_TECH_ART_SPIKE.md` Prompt A. Use the newer detailed prompt instead.**

Copy into Claude Code:

> Read README.md, CLAUDE.md, story/CANON.md, docs/PROJECT_BRIEF.md, docs/PRODUCTION_PLAN.md, docs/PRODUCT_SPEC.md and docs/TECH_SPEC.md. Inspect the repository state. Do **not** write code yet. Return a concise implementation plan with: (1) proposed smallest file structure, (2) story-domain types and transition API, (3) first *third-person* vertical-slice user journey with walking/running, orbit camera, collisions and unmistakable placeholder dialogue, (4) risk/unknowns, (5) exact dependencies and compatible versions you plan to install, (6) test strategy, (7) no more than three truly blocking questions, and (8) the minimal first commit and exact acceptance demo. Explain why each dependency is needed and what you deliberately won't build. The author is writing an unfinished story; do not decide canon. Stop for approval.

**Owner review gate:** Can I explain the entire app in five minutes? Is every dependency justified? Did Claude accidentally invent story facts? Did it introduce a backend, generic framework or editor? Reject and simplify if so.

**Learning check:** Explain what React Three Fiber does that raw Three.js does not, and why the story engine should not import either.

---

## Prompt 1 — The smallest complete 3D interaction

After approving prompt 0:

> Implement only the approved vertical slice on a feature branch. Scaffold Vite/React/TypeScript with compatible React Three Fiber 9, Drei, Rapier and a tested third-person character controller. Begin with a procedural graybox environment, a controllable humanoid, keyboard/mouse and mobile movement, idle/walk/run animations, a smoothed follow/orbit camera, static collisions and one nearby inspectable object (E/tap). On inspect, show a clearly labeled placeholder dialogue panel with a choice; selecting it causes a visibly different forest state and records progress in versioned local storage. Keep all narrative transitions in a pure domain function, keep renderer and UI consumers separate, provide a useful WebGL failure fallback, and ensure touch and keyboard-accessible interaction. Add unit tests for story transitions and safe save loading, plus build/typecheck/lint commands. Do not add another area, model API, backend, editor, fully rigged avatar or unapproved lore. Run checks; show files changed, commands/results and the exact manual playtest steps. Stop after this slice.

**Acceptance:** Walk/run → orbit camera → collide with obstacles → approach → inspect → choose → see forest respond → reload → see consequence retained → restart → fresh experience. Failure loading the 3D canvas must not hide the narrative. Works with touch controls.

**Learning check:** Trace one input through input handler → transition → state → scene effect. Explain where game truth lives.

---

## Prompt 2 — Narrative presentation and content boundary

Only after prompt 1 is accepted:

> Expand the vertical slice into a coherent shell, not a broad game. Add title/invitation screen, story-text panel, a light illustrated prologue, clear continue/restart controls and an ending/dedication slot. Move all approved player-facing content into release-v1 content modules with stable IDs. **Do not pull unfinished prose from story/drafts or invent a plot.** Use placeholder copy until the author supplies exact scenes. Add content-reference validation, spoiler-review checklist, and integration tests for the start-to-ending path. Preserve the same state engine and accessible fallback. Report changes and tests; stop for owner review.

**Acceptance:** The journey has a visible beginning and ending; no page requires unapproved manuscript material. An HTML-only illustrated path is still playable.

**Learning check:** Describe how content IDs, render components and game-state flags support future subplots without building a quest-management system now.

---

## Prompt 3 — Make one world beautiful

Only after baseline is stable and the author approves art direction:

> Replace procedural graybox surfaces and objects with a coherent **realistic**, licensed or owned 3D forest environment, PBR textures and an appropriately realistic adult character. Use a screenshot-based visual approval gate before calling it complete. Preserve interaction IDs and story logic unchanged. Add a small asset manifest with provenance and licensing, authored camera positions, restrained atmospheric lighting, progressive loading and a graceful fallback for a missing GLB. Optimize for the target phone; report initial vs optimized load size, FPS measurements where you can actually measure them, and any changes in draw calls or texture sizes. Do not invent new locations, puzzles, voiceover or lore. Stop after the one-world polish pass.

**Acceptance:** The game still works when the fancy visuals are unavailable. The desktop reference screenshot is convincing, grounded and not toy-like; visual quality is approved by the author. License provenance is clear.

**Learning check:** Explain the difference between a 3D mesh, glTF/GLB, a Gaussian splat, a texture, a material, a camera and a semantic hotspot.

---

## Prompt 4 — Release hardening and deployment

Only after manuscript/game integration:

> Prepare the birthday release. Audit the build for secret leakage and unpublished drafts; verify published text is author-approved. Run typecheck, lint, unit tests, build and a start-to-finish smoke test. Test reduced motion, keyboard alternatives, mobile viewport and the WebGL fallback. Fix blockers only. Document remaining risks, one-command local build, Vercel setup, required project settings, deploy verification and how to roll back. Do not add features. Present a release checklist with pass/fail/untested statuses. Stop before final deployment if user action is necessary.

**Acceptance:** The recipient can open the production URL, finish the narrative, read the dedication and revisit it. Author has backup copies of story and assets.

**Learning check:** Identify the three most likely runtime failure modes and demonstrate how the current design degrades gracefully.

---

## Optional side experiment — Intangible export study (timeboxed)

This experiment is not part of the game's critical path.

> Without modifying game behavior, document a reproducible comparison between (A) a procedural forest, (B) a CC0/Blender-sourced GLB forest and (C) one exported Intangible scene, if the account actually allows export. For each, record rights, cost/credits, output type, scene hierarchy, material fidelity, file size, load behavior and mobile performance. Do not spend credits or import employer-private materials without permission. Recommend which path to use for Chapter One.

If the Intangible export is expensive, inaccessible or unsuitable, end the experiment and keep the procedural/Blender fallback.

---

## Branch/review discipline

- Prefer one branch per cohesive milestone: feat/vertical-slice, feat/story-shell, feat/forest-art, fix/release-hardening.
- Request an overview of the diff before merging.
- No unrelated refactoring in feature patches.
- No dependency installation without a stated reason.
- No source changes to story/CANON.md or manuscript files without the author's consent.
- Keep a simple decision log when a tradeoff matters; avoid formal ceremony for trivial choices.

### Report format for each Claude Code handoff
1. **User-visible behavior:** What can I now do?
2. **Code change:** What changed and why?
3. **Data path:** What happens to state after a user interaction?
4. **Verification:** Exact commands run and their results.
5. **Known limitations:** What is incomplete and why?
6. **Learning note:** One relevant concept and one file to inspect.
7. **Owner decision:** The next smallest decision requiring approval.

## Recommended daily workflow

### Before coding (15 minutes)
- Read your current manuscript paragraph or scene note.
- Decide what the game should communicate emotionally today.
- Select exactly one engineering task and the proof of completion.

### Claude session
- Send one prompt from the playbook, not a giant request to "build the whole game."
- Review the plan if the model proposes architecture changes.
- Stop at the acceptance demo. Avoid scope creep.

### After implementation (20 minutes)
- Play the feature yourself without looking at code.
- Inspect the story transition and one relevant renderer file.
- Answer the learning check without assistance.
- Log one observed bug or uncertainty before the next request.

### Return to writing
- Do not let engineering consume the daily manuscript block.
- The manuscript sets the direction of the game, never the reverse.

## Red flags requiring a stop

- Claude adds a database, API server, agent framework or full editor without a real need.
- A proposal has become "canon" in code without your approval.
- Asset generation is costing credits without quality validation.
- A scene works only on desktop or only when WebGL is available.
- Progress is impossible to recover after reload.
- An attractive PR includes no tests or clear behavior change.
- The author is spending more time reviewing generated framework code than writing the story.

## Success

A small private codebase you understand, a delightful adventure she can actually play, and a complete book written in your own voice. Future creator tooling is an option earned by evidence from a second experience, not a requirement imposed on the first.
