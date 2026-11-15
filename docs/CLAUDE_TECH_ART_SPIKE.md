# Sage — First Technical-Art Spike: Claude Code Execution Contract
**Date:** November 15, 2026  
**Deadline for initial proof:** as early as practical, before investing in full manuscript-to-game integration  
**Status:** Specification only. No application implementation has yet been performed.

## Goal

Prove in a browser that **one realistic adult avatar can move through one coherent forest with natural third-person controls, collision, a following camera, and a story interaction**. Then prove the first *art* improvement with one properly sourced realistic asset, texture set and lighting composition. Keep the author free to write.

The spike is **not** a request to generate the finished game or script the story.

## Two separate gates (don't conflate)

**Gate A — Mechanical proof (graybox allowed):** character spawn; WASD movement; run; orbit camera; ground/tree collision; idle/walk/run transitions; E/tap interaction; pure story event; visible consequence; state survives reload.

**Gate B — Visual proof (graybox NOT allowed):** one actual 1920×1080 in-engine forest screenshot + 20–30s motion clip, against docs/VISUAL_ART_DIRECTION.md. At least one real terrain PBR material, several organic forest assets/instances, coherent light/fog, an appropriate adult character, one readable focal landmark. The author approves/rejects the visual quality separately.

These gates protect against a common failure: a technically functioning but toy-like project.

## Pre-spike research checks (NO implementation yet)
- Inspect repo, read the current specs and precedence.
- Verify React 19 / R3F 9 / Rapier 2 / current ecctrl peer versions and input/animation API.
- Open ecctrl live demo (https://ecctrl.app/) and document which controller features are verified.
- Check an adult character source (MakeHuman/MPFB and Mixamo recommended) and asset licensing.
- Check Poly Haven materials and 3D options; choose cohesive assets, not a mixed style pack.
- Confirm no code in repo, no previously agreed scene content violated.
- Decide exact initial camera target and player capsule based on chosen character, not arbitrary assumptions.

## Claude Code prompt A — plan-only review

~~~text
You are the senior engineer and technical artist for a personal interactive fantasy gift.
Read CLAUDE.md, story/CANON.md, docs/PRODUCT_SPEC.md, docs/TECH_SPEC.md, docs/THIRD_PERSON_DIRECTION.md, docs/VISUAL_ART_DIRECTION.md, docs/THIRD_PERSON_IMPLEMENTATION.md, and docs/CLAUDE_TECH_ART_SPIKE.md.

Do NOT modify code or install dependencies yet. Inspect the repository.

Produce:
1. A concise architecture of the smallest real third-person experience: Vite/React 19/R3F 9/Rapier 2/current ecctrl, rendered adult GLB and idle/walk/run clips, static scene collision, camera, E/tap hotspot, pure story transition, local save.
2. Exact dependency candidates and verified peer compatibility; a link to the current documentation used.
3. A small task/file breakdown for a feature branch, no speculative monorepo or agents.
4. A visual benchmark frame and an asset shortlist with SOURCE URL, LICENSE, license caveats, original format, approximate download size if known, quality and budget concerns.
5. Risks: Mixamo retargeting, collider mismatch, camera collisions, alpha foliage costs, WebGL/mobile, source/asset rights.
6. A 10-step demo and unit/browser test plan. Include a screenshot checklist.
7. What you'll teach me in a code walkthrough after implementation.
8. A recommendation for the first asset experiment and why it is the fastest visual-risk test.

Stop for approval. Never write Sage's manuscript or promote plot hypotheses to canon. Never spend Intangible credits or other paid provider credits without explicit approval. If you cannot verify a claim, mark it unverified.
~~~

**Owner approval gate:** Reject any plan with runtime LLM services, unapproved lore, a generic 3D editor, multi-world generation, large speculative dependency graph or no convincing asset path.

## Claude Code prompt B — mechanical vertical slice

~~~text
Implement only Gate A from docs/CLAUDE_TECH_ART_SPIKE.md on a feature branch.
Scaffold the minimal Vite + React + TypeScript project; pin verified compatible R3F 9, Rapier 2, Drei and ecctrl. Follow official/current API documentation, not old snippets.

Build one walkable terrain, one visible humanoid placeholder with idle/walk/run (use actual licensed animation clips where feasible), WASD/Shift and touch movement, smooth third-person follow/orbit camera, and static tree/ground collision. Add one obvious nearby hotspot with E/tap interaction, clearly labeled placeholder dialogue, one choice that causes a visible forest state change and a versioned local save. No invented canon. Make scene loading/error fallback and reduced motion usable.

Use a simple story transition function independent of Three.js and physics. Add pure unit tests for interactions and save validation. Provide typecheck/lint/build scripts, execute them, and present exact pass/fail evidence. Do not build the bookstore, deep quest framework, dynamic NPCs, combat, server-side agents, authentication or in-browser scene editor.

Deliver the PR diff summary, dependencies and why, one example end-to-end data flow, and manual test steps. Stop at Gate A; do not claim visual completion.
~~~

**Owner test:** Physically play the slice and verify the camera, locomotion, collision, dialogue and reload in a browser. Inspect one file each: PlayerController, Character animation, InteractionSystem and story transition. Decide if behavior is understandable before more code is written.

## Claude Code prompt C — first technical-art shot

~~~text
Implement only Gate B after Gate A approval.

Use docs/VISUAL_ART_DIRECTION.md as the art contract. Source a coherent, realistic 3D forest shot using CC0/owned assets only unless I explicitly approve another license. Assemble a 50x70m-ish authored forest path with layered tree silhouettes, a recognizable trail, 2–3 organic rock/branch shapes, ground PBR maps, ferns/undergrowth, environmental lighting and a subtle atmospheric depth cue. Keep the same player controls/story APIs. Use a real, properly licensed adult clothed character model and retargeted idle/walk/run animation where possible.

Create an asset manifest with source, license, author, original/optimized bytes, texture dimensions, GLB inspection results. Use Blender/glTF Transform to optimize. Run a screenshot from the ACTUAL browser game at 1920x1080 and capture a 20–30s motion demonstration. Provide a portrait mobile screenshot and performance results measured on devices available to you. If you cannot capture or measure something, explain exactly which evidence is missing; do not fabricate.

Compare the screenshot against the six-category 100-point rubric. Report visual shortcomings explicitly, show a BEFORE/AFTER of asset size/performance and request author approval. Stop after one coherent screenshot-quality area, not a whole forest world. Never use copyrighted game screenshots as shipped assets. Never spend paid credits without my explicit consent.
~~~

**Owner visual gate:** screenshot visually convincing, character not toy-like, collision and controls remain good, no random game-asset style mismatch, evidence of actual performance. Reject and retune the art direction if not.

## Definition of a successful spike

**Required:**
- A small buildable private repo and an auditable feature branch/PR.
- Verified exact package versions/lockfile.
- Full third-person movement and camera demonstration.
- One story interaction with visible persistent outcome.
- In-engine forest screenshot showing at least one real asset and coherent lighting.
- Manifest including asset licenses.
- Browser proof and test commands, with honest "not measured" labels where applicable.
- Explanation of systems in terms the author can learn.

**Not required at this stage:** final movie-quality environment, custom fairy powers, finished character likeness, complete storyline, cinematic voiceover, full 10–15 minute game, third-party AI connection, complete mobile optimization.

## Timeboxed decision rule

Treat this as a **two-pass experiment** rather than an open-ended build. Finish Gate A, review. Produce a single art frame for Gate B, review. If the free-assets + browser path does not achieve acceptable visual quality, do **not** automatically add complex shaders or buy generation credits; first identify which part is failing (character rig, ground, vegetation, lighting, camera, runtime performance) and replace exactly that input.

## Learning log template

After each milestone, record:
- One system I can explain without looking at generated code.
- One confusing abstraction or hidden dependency.
- One profiler/debugger observation.
- One tested alternative and its tradeoff.
- One reason this design supports future chapters without becoming a creator SaaS.

## Feature branch and review checklist
- Branch name: feat/third-person-spike
- No unrelated architectural rewrites.
- New third-party assets listed in manifest, never source-uncertain.
- No unpublished prose in public build.
- No external model API keys in runtime/client.
- All changes explained in a short PR.
- Do not merge until owner has played the demo and reviewed gate evidence.
