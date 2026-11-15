# Instructions for Claude Code — Sage: The Guardian Fairy

## North star
Build a reliable, beautiful, personal interactive fantasy experience, while preserving the author's time for writing a 10–20-page story. Do not treat this project as a SaaS platform or general-purpose game engine.

## Required context
Read `docs/PRODUCT_SPEC.md`, `docs/TECH_SPEC.md`, `docs/CLAUDE_EXECUTION_PLAYBOOK.md`, `docs/PROJECT_BRIEF.md`, `docs/PRODUCTION_PLAN.md`, `story/CANON.md`, and `story/WRITING_WORKBOOK.md` before major implementation decisions. The product and technical specs define release scope; the execution playbook defines review gates. The manuscript and approved canon are owned by the author; all plot, character and lore details outside `story/CANON.md` are provisional.

## Non-negotiable story boundaries
- Never invent canon and write it into production content without explicit author approval.
- Never ghostwrite or overwrite the author's final manuscript.
- Use placeholders for undecided story elements, not confident hallucinations.
- The game is a companion to the manuscript. Do not force narrative decisions to fit a renderer.
- Track story changes and affected scenes; keep content and rendering independent.

## Implementation defaults
- Start with Vite + React + TypeScript + Three.js / React Three Fiber + Drei, **only if the repo remains unscaffolded**. Inspect first.
- Use a small typed narrative state machine or reducer; do not add a workflow framework unless clearly required.
- Store scenes, events, dialogue and choices in separately validated data modules.
- Procedural placeholders come first; free/owned GLB assets can replace them.
- One polished interactive forest and a light prologue are better than three unfinished large worlds.
- Mobile-friendly controls, reduced-motion preference, explicit loading/error states, accessibility, and deterministic replay.
- Store versioned local saves and handle incompatible save data gracefully.
- Keep secrets out of the client, Git history, logs and sample data.
- No LLM inference, API keys or external generative service required for the published player's core flow.

## Engineering principles
Prefer simple modules, named domain concepts, small cohesive components, typed contracts, meaningful automated tests, clean asset boundaries, minimal dependencies and readable error handling. Avoid speculative generic layers, duplicated state, giant components, invisible side effects and parallel scene-state truths. Refactor only when real repetition emerges.

## Asset discipline
Record source URL, creator, usage terms and any required attribution for external content. Verify commercial/redistribution rights before later reuse. Keep original source assets separate from optimized runtime versions. Do not assume Intangible images or splats are game-ready GLBs.

## Work order
1. Confirm current repo contents and user-approved scene behavior.
2. Produce a tiny vertical slice: camera, inspectable object, dialogue choice, environmental response, persistent event.
3. Verify in browser and test on a mobile viewport.
4. Integrate art assets behind replaceable interfaces.
5. Only then add additional scenes or visual polish.

## Required checks
Run available typecheck, lint and test commands before claiming completion. For new gameplay, test entry conditions, dialogue branch consequences, save/load and bad asset handling. Document remaining failures.

## Product discipline
Birthday release is November 24, 2026. The author prioritizes writing. Make autonomous coding decisions within this scope, but escalate choices that would silently change story canon, consume paid credits, or materially broaden work.
