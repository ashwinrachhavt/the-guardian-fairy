# Sage — Third-Person Realism: Visual and Gameplay Direction
**Decision:** November 15, 2026  
**Priority:** This document supersedes conflicting scope statements in PRODUCT_SPEC.md, TECH_SPEC.md and CLAUDE_EXECUTION_PLAYBOOK.md.
**Reference:** Author explicitly wants a GTA-like third-person experience, a realistic adult character and believable fantasy environments, not a toy-like scene.
**External demo:** https://www.shanebrumback.com/articles/emberwood-multiplayer-3d-demo.html
**Additional video:** https://www.youtube.com/watch?v=uR87AI8EdDI (video contents not independently verified; do not claim to have studied its frames)
**Launch:** November 24, 2026

## North star

**Sage can walk through her fantasy world as a person, not as a floating camera.**

This is a **single-player, authored, third-person exploration adventure**. A character moves through a believable forest, the camera follows at an over-the-shoulder/behind-character distance, and the player discovers story beats through proximity-based interactions. The story remains written by the author. A single excellent walkable environment is preferable to multiple toy-quality zones.

## Revised birthday vertical slice

1. Start on a polished title/invitation screen with authored story context.
2. Load a walkable, realistic forest trail/clearing.
3. Control a visible **adult female character placeholder** in third-person with WASD/arrows + mouse look on desktop; touch joystick/look gestures on mobile.
4. Blend idle/walk/run animation without sliding feet excessively. The character should face movement direction, avoid obstacles and remain grounded.
5. Use a spring/smoothed follow camera with orbit control, reasonable pitch/distance limits, and camera collision/occlusion avoidance.
6. Approach an inspectable object. Proximity and a clear prompt allow an intentional interaction (E or tap). Gameplay pauses/locks movement while text is read.
7. Make one author-approved story decision that changes a visible environment feature and persists on reload.
8. Reach a legible scene conclusion and a replayable personal dedication.

**One forest zone, one player avatar, 2–3 quality interactions, one consequence** are birthday requirements. A full bookstore environment, multi-zone open world, combat, NPC AI, vehicles, multiplayer, and cinematic cutscene system are not.

Unapproved lore/dialogue remains placeholders. The long-form story may change independently of the game.

## Visual bar: "grounded cinematic fantasy," not AAA promise

Reference mood: realistic fantasy woodland, mature adult proportions, non-cartoon surfaces, natural foliage, mossy stones, rooted terrain, atmospheric depth and restrained magical touches. Avoid default primitives, bright toy colors, neon overbloom, plastic-looking materials, repetitive low-poly foliage and randomly placed assets.

Visual quality depends on:
- **Art-directed layout:** foreground / midground / background, path landmarks, readable focal points.
- **Coherent real-world scale:** trees, stones and character proportions believable.
- **Materials:** physically based albedo/normal/roughness, textured ground, no default flat shaders for hero assets.
- **Lighting:** consistent HDRI/sky environment, key light and shadows, fog and color grading; subtle rather than excessive bloom.
- **Animation:** a plausible adult character, good idle/walk/run clips and smooth transitions.
- **Performance:** selective geometry detail, compressed GLBs/textures, occlusion/fog, instancing/LODs where proven useful, restrained real-time shadows.

Use a **visual acceptance screenshot** after the first asset integration: full-screen third-person view with character, ground, foliage, depth and lighting. The author should reject the scene if it looks like a procedural classroom demo. No amount of polishing UI makes unrealistic assets become realistic.

### Quality/performance expectations
- **Desktop:** primary high-fidelity target; strive for a convincing 3D screenshot while moving smoothly.
- **Mobile:** functional player with reduced asset/effect fidelity; aim for 30 FPS on the actual target phone. If not feasible, provide an illustrated story fallback, not an unplayable browser scene.
- **Browser:** photoreal *mood* is achievable; do not promise Unreal Engine 5 Lumen/Nanite quality or a GTA-sized open world.
- Target 10–15 minutes of meaningful play, not several square kilometers.

## Revised interaction/navigation decisions

### Movement
- Third-person controllable character is now P0.
- Use the physics/collision/controller facilities already maintained by the R3F ecosystem rather than custom ad-hoc position updates unless an evaluated library proves unsuitable.
- Candidate: **Rapier** via @react-three/rapier and the MIT-licensed pmndrs/ecctrl controller. Validate exact peer compatibility and real demo behavior before adopting it. Do not blindly copy unfamiliar controller code.
- Character input and physics state are distinct from story state.
- The player's transform is ephemeral runtime state; only checkpoint/scene and story decisions need persisted state initially.

### Camera
- Orbit/follow behind character with smooth tracking, camera-obstacle prevention and stable framing; author-specified cinematic framing can be used during story reveals.
- No fixed guided-click camera as the primary navigation mode.
- No player movement during modal dialogue.

### Interaction
- Trigger radius/line-of-sight or screen-space prompts for nearby objects; keyboard E and touch action button.
- Narratively meaningful hotspots are explicit entities anchored to scene geometry, not magic parsed from arbitrary GLB mesh labels.
- Player action → typed intent → pure narrative transition → effects → visual/audio change.

### Animation
- Use one rigged, legitimately licensed adult human asset and reusable idle/walk/run animations.
- Candidate: Adobe Mixamo character and animation library (free with Adobe ID, royalty-free for game use per Adobe FAQ), after checking asset suitability. Avoid implying this guarantees a photoreal human.
- Prefer graceful animation fallback (idle / no transition) over game-breaking asset dependency.

## Visual asset strategy

**Do not ask Claude Code to procedurally generate the final beautiful world from raw primitives.** Code can arrange, light and interact with assets, but visual realism requires a deliberate asset pipeline.

**Stage A — Reference frame:** agree on a screenshot/moodboard: realistic forest, lighting hour, palette, path, character silhouette and visual density.
**Stage B — Graybox:** collision-valid walkable area, controller, basic scenery; this can be ugly but must play correctly.
**Stage C — Art pass:** replace graybox with coherent game-ready forest GLBs, CC0 ground/rock/bark/foliage textures, lighting, and character model.
**Stage D — Optimization:** texture sizes, geometry, instancing, lighting/shadows; compare desktop/mobile actual builds.
**Stage E — Story integration:** only approved dialogue and events; no visual asset dictates canon.

Primary free, reusable asset source: Poly Haven's CC0 textures, HDRIs and 3D models (https://polyhaven.com/license). Blender is free for scene assembly and optimization. Adobe Mixamo (https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html) is free with an Adobe ID and its characters/animations can be used in games; verify the chosen character and terms.

Intangible's 400 credits are best used on art-direction experiments or a specific export whose cost, permission and game-engine compatibility are confirmed; a beautiful generated video or Gaussian splat is not automatically a walkable game with collision and animation.

## Engine/platform fork: make this explicit

**Default recommendation:** Vite + React 19 + R3F 9 + Drei + Rapier + evaluated controller + Vercel static delivery, targeting desktop quality first with mobile adaptation. Strong match for TypeScript learning and shareable URL.

**Alternative if maximum graphical realism outranks shareability:** A native Unreal Engine 5 desktop game can use more sophisticated out-of-box lighting and photoreal environment workflows. This would abandon the immediate simple Vercel browser distribution, significantly enlarge the learning surface, and threaten the deadline. Do not silently switch engines.

**Alternative if a general-purpose game editor outranks TypeScript:** Godot 4, but its web exporter uses WebGL 2/Compatibility mode and has mobile limitations, so it is not an automatic route to superior browser realism.

## Architecture impact
- Retain separate deterministic narrative engine and author-controlled canon.
- Add a **player movement/input controller**, **character asset/animation component**, **physics collision world**, **camera follow controller**, and **proximity interaction adapter**.
- Rendering effects remain derived from story state.
- Asset manifest and mobile fallback remain required.
- Don't add backend AI, multiplayer, user accounts, world streaming, complex quests or generator SaaS.

### Example feature folders (only create as real code exists)
~~~text
src/game/
  World.tsx
  Character.tsx
  CharacterController.tsx
  FollowCamera.tsx
  CollisionWorld.tsx
  Interactables.tsx
  SceneCues.tsx
~~~

Controller/physics owns movement. Story engine owns narrative facts and consequences. UI owns readable dialogue. 3D scene owns presentation. Avoid coupling player position with every narrative change.

## Definition of done: first engineering milestone

**Player can move an adult humanoid (placeholder allowed for the mechanical proof), orbit the camera, collide with ground and a tree, approach a book, press E/tap, make a choice, watch a visible scene response and reload with the narrative consequence preserved.**

The next milestone, separately approved, swaps placeholder assets for realistic character/environment and demonstrates a screenshot meeting the agreed visual reference. Do not claim the result meets the realistic art bar until the author has inspected it in-browser.

## Claude Code first prompt (replaces previous Prompt 1)

> Read CLAUDE.md, docs/PRODUCT_SPEC.md, docs/TECH_SPEC.md and this Third-Person Realism document, in that order of baseline then override. Do not write code yet. Inspect the repository, propose a minimal R3F v9 + Rapier + third-person controller implementation, identify exact compatible package versions and a licensing-safe adult humanoid rig/idle-walk-run clips. Specify desktop keyboard/mouse plus touch controls, follow-camera collision, world collisions, proximity interactions and story-state ownership. Recommend 1–2 concrete approaches for creating a *convincing*, non-toy-like forest with owned/CC0 assets and lighting. Return the smallest testable implementation plan, sample demo links and the first screenshot-based acceptance gate. Do not add multiplayer, backend AI or a general editor. Stop for the author's review.

## Research references
- Emberwood: https://www.shanebrumback.com/articles/emberwood-multiplayer-3d-demo.html
- R3F third-person reference: https://github.com/grep-many/perspecta
- pmndrs controller: https://github.com/pmndrs/ecctrl
- Poly Haven CC0: https://polyhaven.com/license
- Adobe Mixamo FAQ: https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html

## Stop conditions
- A graybox demo is mistaken for visual completion.
- Controller requires rewriting core story engine.
- Asset provenance unclear or use rights unsupported.
- "Beautiful" is asserted without a real screenshot and owner sign-off.
- Phone can't load and there is no working fallback.
- The author is losing manuscript-writing time to uncontrolled feature requests.

**Principle:** Make a little piece of a believable world, and let her actually walk inside it.
