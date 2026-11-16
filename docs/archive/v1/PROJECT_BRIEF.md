# Sage — The Guardian Fairy: Project Brief
**Planning baseline:** November 15, 2026  
**Birthday delivery:** November 24, 2026  
**Status:** Planning; story and game content are not yet fixed.

## Purpose
Create a personal fantasy gift composed of (1) an original short story **written by the author** (approximately 10–20 designed pages; working target 4,000–5,000 words), (2) a playable interactive 3D companion to the story, and (3) a physical dedication / presentation. Maintain the private repository as an independent learning project in narrative systems, Three.js, 3D asset pipelines, and production-grade coding discipline.

## Priority
The manuscript has creative priority over game scope and visual effects. The engine must adapt to the author's evolving story; it must not dictate the plot.

## Creative ownership
- The author writes all final prose and approves every story fact, scene, plot point, name and dialogue.
- AI may critique, interview, outline alternatives, analyze contradictions and produce *explicitly marked* exploratory simulations.
- Never promote proposals to canon without explicit author approval.
- Never replace the author's draft with model-written prose.
- The book and game share a canon record, but the game may be a companion prologue rather than a complete adaptation.

## Scope of birthday experience
A short, reliable web adventure that evokes the story's world and allows observation, discovery, interaction and one or two meaningful consequences. Start with **one polished, interactive 3D forest location** and use low-cost 2D/2.5D scenes for framing where appropriate. Do not lock plot or puzzle details until author-approved story material exists.

## Product outcomes
1. **Story:** complete, revised, typeset, printable and backed up.
2. **Game:** shareable Vercel URL, mobile-friendly playable opening, graceful WebGL fallback, repeatable progression, resilient asset loading.
3. **Gift:** physical or printable letter, manuscript booklet, QR-card / invitation.

## Technical principles
- Standalone private repo; keep content separate from rendering and story state.
- Prefer TypeScript, React, Vite, Three.js / React Three Fiber, Drei, glTF/GLB.
- The player must not require paid AI inference or provider credentials.
- Prefer licensed free assets, procedural geometry, Blender, and carefully budgeted Intangible credits.
- Never commit model/API keys. Record asset provenance and license.
- Keep scene data versioned so future revisions do not silently corrupt player saves.
- Delay multi-agent backend, auth, multiplayer, databases, full world editor, and marketplace.

## Long-term learning hypothesis, not MVP scope
After shipping a first authored game, evaluate whether the reusable story graph, scene specification, asset pipeline and visual event system can support a **second independently written adventure** without a rewrite. Only then consider a wider creator tool.

## Guardrails
No private employer implementation materials, internal code or tools should be used. Check employer agreements and outside-work restrictions before expanding toward an overlapping commercial studio.
