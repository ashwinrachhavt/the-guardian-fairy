# SAGE — THE GUARDIAN FAIRY
## Technical Design & Engineering Specification
**Version:** 1.1 — third-person scope revision
**Precedence:** `docs/THIRD_PERSON_DIRECTION.md`, `docs/VISUAL_ART_DIRECTION.md`, and `docs/THIRD_PERSON_IMPLEMENTATION.md` override former guided-camera, no-avatar and no-physics statements. `docs/CLAUDE_TECH_ART_SPIKE.md` is the canonical first execution and review contract.  
**Date:** November 15, 2026  
**Target release:** November 24, 2026  
**Audience:** Author, engineer, Claude Code  
**Companion:** docs/PRODUCT_SPEC.md

> **The architecture should allow the story to change without making the code complicated.** Build the smallest system that can honor an authored decision, change a visible 3D world, and remember what happened.

---

## 1. Decision record: what we're building

A static, browser-delivered interactive narrative, authored offline and played without server-side AI inference. A responsive React interface presents a 2D/2.5D prologue and a **third-person walkable** Three.js forest with a visible animated player avatar, follow camera and collision world. A deterministic story engine records discoveries and choices. Rendered scenes react to those decisions. The final gift includes a separate printed manuscript produced by the author.

This is a **single application**, not a microservice architecture.

### Chosen baseline
- **Application:** Vite + React 19 + TypeScript (strict).
- **3D:** Three.js, React Three Fiber v9, Drei; Rapier physics/collision and an evaluated third-person controller (e.g., ecctrl) when compatible. Pin compatible release versions at initialization; avoid R3F v10 alpha for this release.
- **Logic:** Pure TypeScript reducer/transition function and explicit event/effect definitions.
- **Content:** Authored TypeScript data modules with stable IDs and types. No CMS and no embedded JavaScript snippets in story data.
- **3D assets:** GLB/glTF 2.0, plus procedural geometry as a reliable fallback. Blender for authoring; optional Intangible or other provider output is imported only after format and rights validation.
- **Storage:** localStorage with versioned JSON, graceful fallback if disabled/unavailable; an exportable save can follow if time permits.
- **Tests:** Vitest for pure logic; a minimal browser smoke test (Playwright if installation and CI permit).
- **Delivery:** Vercel static build; no server needed to play.

### Explicitly rejected for the birthday
- Next.js unless the repo already depends on it (it currently does not).
- Pydantic AI/FastMCP service or an agent backend just to serve static authored content.
- Runtime DeepSeek/GLM calls and generation-on-demand.
- Database, user accounts, multiplayer, WebSockets, real-time collaboration, state sync, generic ECS, full ragdoll/vehicle physics, combat, navmesh AI pathfinding, shader framework, or custom 3D editor. Basic walking-avatar rig/animation and collision physics are required.
- A multi-package monorepo created in anticipation of future customers.

**Reason:** Each adds an operational boundary without improving the first player's experience.

## 2. System boundaries

~~~mermaid
flowchart TD
    M["Author's manuscript and approved canon"] --> C["Release content files"]
    C --> V["Build-time validation"]
    V --> R["Story state machine"]
    I["Player input: inspect / choose"] --> R
    R --> S["Versioned save adapter"]
    R --> U["Readable narrative UI"]
    R --> D["Scene cue adapter"]
    D --> T["React Three Fiber forest"]
    A["Licensed / generated / procedural assets"] --> P["Asset validation and optimization"]
    P --> T
    U --> X["Vercel static build"]
    T --> X
~~~

The diagram represents logical responsibilities, not networked services. The story engine **does not import React or Three.js**. The renderer **does not decide what a story event means**. The save adapter **does not implement narrative rules**.

### Dependency direction
- domain/story: no UI or rendering dependencies.
- content/release: typed data consumed by domain + UI; never imports runtime rendering.
- game/scene: renders current state and emits typed interaction intents.
- ui: displays dialogue, journal, settings, ending; emits typed intents.
- infra/persistence: serializes and restores validated state.
- App composition: wires these modules together, owns one current story state.

One source of truth for world progression; no duplicated boolean state scattered across components.

## 3. Project layout (initial, not a monorepo)

~~~text
the-guardian-fairy/
  CLAUDE.md
  docs/
    PRODUCT_SPEC.md
    TECH_SPEC.md
    CLAUDE_EXECUTION_PLAYBOOK.md
    PROJECT_BRIEF.md
    PRODUCTION_PLAN.md
  story/
    CANON.md
    WRITING_WORKBOOK.md
    drafts/                  # Unpublished manuscript only; not imported by app
  src/
    app/
      App.tsx
      Experience.tsx
    content/
      release-v1/
        chapter.ts
        dialogue.ts
        hotspots.ts
    domain/
      story/
        types.ts
        transition.ts
        selectors.ts
        validate.ts
    game/
      ForestScene.tsx
      CameraDirector.tsx
      Hotspot.tsx
      SceneCues.tsx
      AssetBoundary.tsx
    ui/
      TitleScreen.tsx
      StoryPanel.tsx
      ChoicePanel.tsx
      EndingScreen.tsx
      AccessibilityControls.tsx
      IllustratedFallback.tsx
    infra/
      saveStore.ts
    styles/
  public/
    assets/
      forest/
    fallback/
  asset-sources/             # Only license-safe materials; not served publicly
  asset-manifest.json
  tests/
    story-transition.test.ts
    save-store.test.ts
    content-integrity.test.ts
  package.json
~~~

Start with fewer files where appropriate. Split a module when a real concern emerges. Keeping the novel in story/ does **not** imply it becomes part of the shipped bundle: only explicitly imported release content is published.

## 4. Content and narrative domain

### Design principle
Authoring data describes **what can happen**; the state machine decides **whether and how it happens**; the scene renderer describes **how the result appears**.

### Stable identifiers
Never identify a story event by array position or visible text. Use stable semantic IDs:
- chapter.calling
- scene.forest-clearing
- hotspot.ancient-book
- event.book-inspected
- choice.answer-call
- flag.forest-awake
- journal.fragment-01

IDs are internal contracts, not canon. Visible names and prose can change.

### Example types (illustrative; implementation may simplify)
~~~typescript
type StoryFlag =
  | "inspectedBook"
  | "forestAwake"
  | "answeredCall";

type Condition =
  | { kind: "flag"; flag: StoryFlag; equals: boolean }
  | { kind: "discovery"; id: string };

type StoryEffect =
  | { kind: "setFlag"; flag: StoryFlag; value: boolean }
  | { kind: "addDiscovery"; id: string }
  | { kind: "unlockScene"; sceneId: string }
  | { kind: "playCue"; cueId: string };

type StoryEvent =
  | { type: "inspect"; hotspotId: string }
  | { type: "choose"; choiceId: string }
  | { type: "enterScene"; sceneId: string }
  | { type: "restart" };

type StoryState = {
  schemaVersion: 1;
  contentVersion: "birthday-2026-v1";
  currentSceneId: string;
  flags: Record<StoryFlag, boolean>;
  discoveries: string[];
  unlockedScenes: string[];
  completedEventIds: string[];
};

type TransitionResult = {
  state: StoryState;
  cues: string[]; // transient visual/audio directions, not plot logic
};
~~~

**Important:** This is a minimal authored game, not a generic scripting language. No dynamic evaluation of user-authored code, no string expressions executed as JavaScript, no arbitrary conditions as prompt text.

### Transition API
~~~typescript
function transition(
  state: StoryState,
  event: StoryEvent,
  content: StoryContent
): TransitionResult
~~~

Rules:
- Invalid or blocked events return the unchanged state plus no cues (or a typed reason if useful to the UI).
- Replaying an idempotent discovery does not grant duplicate rewards.
- All state changes happen in one transition.
- Cue IDs are dispatched by the composition layer to the camera/particle/audio adapter; they do not secretly update story flags.
- UI panels derive available choices from state selectors, not duplicated component-level truth.

**Example, not approved story:** inspecting a book sets inspectedBook, adds a journal discovery and activates cue.bark-glow. A later choice may make forestAwake true and reveal an additional dialogue line.

### Supporting complex arcs later
Subplots and relationship histories belong first in the author's notes. When needed in the game, represent them as stable flags and conditions attached to scenes. Avoid building a general-purpose quest graph database before there is a second playable chapter. Favor branch-and-rejoin with callbacks over unrestricted combinatorial branching.

## 5. Rendering and interaction

### Scene model
The birthday release contains one spatially complete **walkable** 3D forest environment. The bookstore and threshold can be illustrated UI sequences. Rendering uses a **visible third-person avatar and locomotion controller**, with cinematic camera framing only for scripted reveals.

3D scene composition:
- Player avatar with idle/walk/run animations, movement inputs, static collision world and an orbit/follow camera.
- Environment mesh or procedural geometry.
- 3–5 clearly identifiable inspectable hotspots.
- Subtle ambient movement (particles, foliage, lighting).
- One state-driven environmental change with reliable animation.
- Optional GLB decorative assets. Semantic hotspot objects remain authored in code/data, not inferred from arbitrary mesh names.

### Hit testing
Use proximity/forward-facing interaction triggers for a character standing near an authored hotspot; the user presses E or taps the action button. Optional R3F pointer picking may supplement these controls. Objects should expose focusable accessible equivalents in a separate HTML interaction list; keyboard and screen-reader users should not require picking in 3D space.

An action input sends a typed **inspect** event; the narrative engine returns effects; the renderer animates cues. A renderer must never modify flags directly.

### Camera
The camera follows the avatar with smoothed orbit and sensible distance/pitch limits, and avoids geometry occlusion. Transition briefly to authored cinematic poses for story moments; honor reduced-motion settings.

### Fallbacks
- Detect WebGL capability or catch canvas initialization/render failures.
- Show an illustrated scene with the **same decisions and narrative content**.
- A GLB load failure falls back to procedural geometry rather than blocking progression.
- UI and story state exist outside Canvas; errors in Canvas do not erase progress.
- Do not require WebGPU-only support.

## 6. Assets and generation workflow

### Recommended pipeline
**Author brief → visual reference → create/find 3D assets → license check → GLB export → validate → optimize → inspect in browser → deploy.**

- Prefer procedural primitives and licensed CC0 models for the first playable build.
- Use Intangible for world design and selected exports if account permissions allow. The 400 available credits are a spending ceiling, **not a guarantee of any specific number of worlds**. Never consume credits without seeing the actual price and obtaining author approval.
- Use Blender for geometry cleanup, scale, naming and material inspection.
- Use glTF 2.0 / GLB as the standard delivery format. A generated Gaussian splat may be excellent as a backdrop but not automatically offer suitable collision, semantic interaction anchors, or optimized game meshes.
- No provider URLs should be relied upon at runtime if they can expire. Store approved assets as durable files.
- Normalize scale to meters and consistent scene orientation; document transforms.
- Compress meshes/textures only when compatible with the selected runtime decoder and tested on the target phone.
- Asset-manifest entries include path, creator/source, date, license, required attribution, optimization notes, and consent for any personal images.
- Separate creator-side model API keys from player-side build; never embed model tokens in browser bundles.

### Asset budget
Initial target of roughly 10–15 MB compressed for the interactive environment, not a hard cap or a claim of measured performance. Prefer loading the opening screen immediately and lazy-loading the 3D scene. Measure on the intended phone and revise.

### Research experiments (outside production path)
1. Test one Intangible export: hierarchy, materials, dimensions, cameras, rights, load time, triangle count, texture sizes.
2. Test the same scene with a procedural/Blender free alternative.
3. Compare visual fidelity, mobile performance, authoring time, marginal cost and portability.
4. Record findings in docs/experiments/, without importing private employer implementation materials.

## 7. Persistence and versioning

### Birthday release
Use one versioned local save record. Write after meaningful state transitions, not every animation frame.

On load:
1. Read storage safely (catch blocked/invalid storage).
2. Validate schema and permitted IDs/flags.
3. Restore only if compatible with the published content version.
4. If incompatible, offer a polite fresh start; never crash or silently invent a migration.
5. Maintain in-memory play even if storage is unavailable.

Use a single storage key with a stable prefix. Avoid storing personal data or model prompts. An optional JSON export/import feature provides portability; do not claim browser localStorage alone will last forever or sync devices.

### Future revisions
Stable scene/event IDs and explicit content-version values protect old saves. Add a migration only when a real published update would otherwise break an existing player save; do not build generic migrations beforehand.

## 8. Accessibility, privacy and delivery

- Mobile-first tap targets and readable text; keyboard-accessible alternatives to all essential 3D hotspots.
- Reduced-motion mode prevents disorienting camera moves.
- No audio autoplay; mute control and optional captions for spoken content.
- Explicit pause/continue/restart, no infinite animation traps.
- No analytics on personal story content by default.
- Publish only spoiler-reviewed prose and images. Private GitHub is not equivalent to a privately accessible website.
- Vercel Hobby supports personal noncommercial static deployments; verify the plan's terms before reusing it for any commercial product.
- Vite emits dist as its static build output; use production build and preview locally, then deploy dist through Vercel.
- Keep drafts and asset originals outside public/ and avoid importing them into client code.

## 9. Performance and failure budgets

Targets must be verified in browsers, not asserted from source code:
- Aim for ~30 FPS in the main interactive scene on a reasonably modern phone (60 FPS desktop if affordable).
- Aim for meaningful first screen within ~3 seconds on normal broadband.
- Prefer compressed GLBs, limited transparent particles, sensible shadow use, small texture atlases and fewer draw calls; profile before optimizing.
- Dispose three.js geometry/material resources appropriately when scenes are unmounted.
- A slow or broken GLB cannot cause a blank game. Use authored realistic assets for the final art pass; a graybox is not visually acceptable as final.
- The story remains navigable offline from generation services; a full offline downloadable build is a later deliverable.

## 10. Test architecture and release gates

### Pure domain tests (required)
- Inspect event grants expected discovery once.
- Unmet condition blocks a choice.
- Choice sets correct flag and journal entry.
- Repeated event is idempotent.
- Invalid ID does not corrupt state.
- Restart returns fresh state.
- Future/invalid save schema loads safely.
- Scene access follows unlock conditions.
- Content references only defined scene/hotspot/cue IDs.

### Browser validation (required manually; automated smoke if feasible)
- Start → inspect → choose → environmental reaction → end.
- Reload halfway through and resume.
- Restart and replay.
- Test tap targeting, overflow and legibility on target phone.
- Disable WebGL / simulate failed asset and verify fallback story flow.
- Check reduced motion and mute behavior.
- Verify production URL on mobile data or normal Wi-Fi.
- Check for missing assets, broken paths and console errors.

### Continuous integration
A single simple check is enough: install, typecheck, lint, unit tests, production build. A lightweight Playwright smoke test can follow. Avoid elaborate pipelines before test coverage exists.

### Exit criteria for first vertical slice
A player can move a visible humanoid in third person, orbit the camera, collide with ground/obstacles, approach and inspect a magical object, choose an authored dialogue option, see the forest change and reload without losing the outcome. The scene works in a desktop browser, has a touch-accessible path and requires no model API key.

### Final birthday release gate
All P0 items in docs/PRODUCT_SPEC.md and docs/PRODUCTION_PLAN.md must pass. No new feature work after the November 23 freeze unless fixing a release blocker.

## 11. First engineering decisions to document (short ADRs, only when needed)

- **ADR-001:** Static client app instead of agent backend (less cost, more reliability).
- **ADR-002:** Pure story engine separate from Three.js (allows story revision and fallback).
- **ADR-003:** Third-person controllable character and follow/orbit camera in a small authored forest (exploration feel without full open world).
- **ADR-004:** Imported GLB/procedural fallback rather than relying on live provider worlds (portability and predictable execution).
- **ADR-005:** Versioned local save without accounts (privacy, time-to-ship; explicit portability limitation).

## 12. Risks and what we will not conceal

| Risk | Signal | Response |
| --- | --- | --- |
| Manuscript remains in flux | Scene prose changes every day | Only integrate approved scenes; preserve placeholders |
| 3D export incompatible/unavailable | Can't load or license asset | Procedural/Blender scene; Intangible as reference |
| Mobile GPU struggles | Low FPS, heat, slow loading | Reduce geometry/effects, simplify camera, illustrated fallback |
| Claude overbuilds abstractions | Large diff with little playable progress | Stop, reject speculative changes, return to one vertical slice |
| Branches become untestable | Choices diverge without authored consequences | Branch-and-rejoin; explicit state assertions |
| Save breaks after updates | Content/version mismatch | Stable IDs, validation and deliberate restart path |
| Gift privacy compromised | Public route exposes unapproved material | Bundle audit, published-content review, remove secrets |
| Time runs short | Core loop still incomplete by Nov 21 | Cut polish and extra scenes; keep book and complete short playable ending |

---

## 13. Compatibility and public documentation

- React Three Fiber: https://r3f.docs.pmnd.rs/ — React 19 pairs with R3F 9; v10 is alpha at the time of planning.
- Vite static deploy: https://vite.dev/guide/static-deploy
- Khronos glTF 2.0 registry: https://registry.khronos.org/glTF/
- Vercel Hobby: https://vercel.com/docs/plans/hobby

Read specific official docs while implementing. Do not cargo-cult older examples or install prerelease versions simply because a tutorial does.

## 14. Definition of engineering success

> The best technical result is not an impressive framework. It is a comprehensible, tested little program that faithfully expresses a meaningful scene—and can be changed tomorrow without fear.
