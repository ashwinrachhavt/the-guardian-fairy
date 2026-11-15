# SAGE — THE GUARDIAN FAIRY
## Visual Benchmark & Asset Acquisition Specification
**Decision:** November 15, 2026  
**Status:** Art target locked; actual in-game quality not yet validated  
**Authority:** This file is the visual acceptance contract for the birthday's third-person 3D forest.  
**Companions:** docs/THIRD_PERSON_DIRECTION.md, docs/THIRD_PERSON_IMPLEMENTATION.md, story/CANON.md

> **A believable place before an enormous place.**
>
> This is a browser-based third-person fantasy adventure, not a procedural geometry demo, an image-to-video reel, a low-poly diorama, or a promise of Unreal Engine 5 photorealism.

## 1. Creative target

**Grounded cinematic fantasy.** A mature adult woman explores an ancient, atmospheric forest. The world seems real before its magic is revealed. Grounded materials and human proportions make supernatural events more affecting.

**Non-canon art brief, pending author approval:** overgrown pathway; tree trunks of varied age; mossy boulders; leaf litter and damp soil; fallen branches, ferns and low undergrowth; tall canopy with layered shadow; gentle mist and dust motes; one purposeful mystery landmark. The specifics of magic, note, grandmother and plot are **not determined** by this benchmark.

### External visual references
- Woodland composition and grounded surfaces: https://80.lv/articles/the-witcher-3-inspired-environment-made-in-unreal-engine-5 — aspirational UE5 image; **not** a browser fidelity guarantee.
- Mature third-person forest atmosphere: https://www.tomsguide.com/gaming/clair-obscure-expedition-33-isnt-quite-the-turn-based-rpg-i-expected-but-i-cant-put-it-down
- Readable path/destination: https://www.analogstickgaming.com/game-reviews/2025/8/21/echoes-of-the-end
- Earlier exploration benchmark: https://www.shanebrumback.com/articles/emberwood-multiplayer-3d-demo.html

Create a local moodboard of 4–8 **reference images only**; do not ship copyrighted reference screenshots as game assets. Note lighting, camera height, foliage silhouette, ground roughness and distance layering separately. The creator approves one benchmark frame.

## 2. Screenshot contract (exact test conditions)

### Desktop composition — approval shot A
- Browser viewport: **1920 × 1080**, 16:9.
- Camera: **behind and slightly above** the avatar, approximate camera height 1.8–2.6 m above terrain; follow distance 3.0–4.5 m; vertical FOV about 50–65 degrees. These are **tuning starting points**, not hardcoded rules.
- Avatar: adult female humanoid about 1.6–1.8 m tall; occupy ~20–35% of image height; clearly grounded, fully clothed in a coherent non-costume outfit that can be approved later.
- Scene: visible 2–3 m-wide trail with a small curve, recognizable forest layers (ground foreground, midground foliage/trees, distant haze), one visual destination. Rough initial walkable footprint 50 × 70 m; fake extra depth with vegetation and fog rather than adding playable geography.
- Lighting: one coherent direction and time of day; soft directional sun/moon, plausible ambient environment, readable silhouette; no blown-out bloom or pitch-black crushed shadows.
- Material treatment: PBR ground, bark, rock and foliage; correct normal map orientation and consistent texel density. No obviously repeated texture pattern dominating the frame.
- Magic: initially one restrained accent color only if canon permits, not indiscriminate glowing plants.

### Desktop motion — approval clip B
Record **20–30 seconds**: idle → walk → run → stop → turn 180° → walk into a collider → approach a narrative hotspot → invoke interaction. No foot sliding, snapped camera, terrain penetration, permanent camera clipping or avatar reversal.

### Mobile — approval shot/clip C
- Viewport: **390 × 844** portrait plus actual recipient-class phone testing; enable touch joystick/action with visible controls.
- Keep character and destination legible without UI covering the focal point.
- Disable expensive effects if necessary: smaller textures/foliage density, lower DPR, simpler shadows.
- The story remains accessible via illustrated fallback if WebGL/asset loading fails.

## 3. Visual scorecard (100-point rubric)

| Criterion | Weight | Pass interpretation |
| --- | ---: | --- |
| Ground and PBR surfaces | 20 | Natural trail/soil/leaf litter; proper scale, varied roughness, recognizable detail |
| Lighting and atmosphere | 20 | Coherent light, cast shadows, depth, readable exposure |
| Character quality and movement | 20 | Human proportions and plausible materials, smooth idle/walk/run, no severe sliding |
| Foliage and scene composition | 15 | Layered believable vegetation, organic placement, navigable framing |
| Camera/framing | 15 | Smooth follow/orbit, recognizable focus, no obvious clipping |
| Performance/reliability | 10 | Meets target-device performance, load and fallbacks |

**Art approval:** aim >=80/100, no major category below half its available points, and no critical controller, collision or load issue. This is an internal review rubric, not an objective art-quality measurement. The author has veto authority even above 80. An attractive illustration or offline render does **not** qualify as an in-engine approval screenshot.

### Quality anti-patterns — reject
- Primitive trees (cylinders + green spheres) remaining in the **final** environment.
- Uniformly spaced identical props or obvious tiling.
- Neon overbloom obscuring bark, surfaces or silhouette.
- A stylized mascot-character inside a realistic environment.
- Dense assets with no readable path or focal object.
- Camera hovering with no character, or a character gliding without locomotion animation.
- Movie-quality concept image substituted for actual browser gameplay proof.

## 4. Art budget: do not promise AAA assets at zero cost

Treat the scene as a staged technical-art shot. Sources must be legally usable, performant and visually compatible; quantity matters less than cohesion.

### Working asset bill of materials (BOM)

| Component | Initial acquisition goal | Preferred source and format | Importance |
| --- | --- | --- | --- |
| Player model | 1 mature, rigged, clothed adult female; coherent PBR materials | MakeHuman/MPFB → Blender → GLB; or reviewed Mixamo model | Critical |
| Locomotion | Matching idle/walk/run clips, same rig/retargeted | Mixamo FBX → Blender retarget + GLB export | Critical |
| Forest ground | 1 dirt/leaf-litter material set with roughness + normal | Poly Haven PBR textures | Critical |
| Tree silhouettes | 2–4 distinct trunks / trees | CC0 authored models or Blender assembly; optimized GLB | Critical |
| Hero tree/landmark | 1 unique recognisable form | Hand-built/edited Blender or compatible game-ready asset | High |
| Rocks + boulders | 3–5 variants, reused with changes to scale/rotation | Poly Haven models, CC0 | High |
| Ferns/shrubs/grass | ~3–6 variants, heavily instanced | Approved foliage assets; ensure compatible alpha textures | High |
| Fallen branches/logs | 1–2 distinct hero shapes | Poly Haven CC0 or Blender | Medium |
| Sky/environment | 1 HDRI and coherent key light | Poly Haven HDRI; runtime-converted for web | High |
| Story object | 1 object with unique identity + interaction anchor | Original Blender mesh or properly licensed GLB | High |
| Audio | Optional brief ambient loop and interaction cue | Self-made or specifically licensed sounds | Optional |

No requirement to obtain exact counts if a coherent visual result can be achieved with less. Use placeholders for mechanics before sourcing art; do not allow placeholders to become the final art bar.

### Approved-first source candidates
1. **Poly Haven** (CC0) — HDRIs, PBR textures, rocks, environmental props. https://polyhaven.com/license . Example leaf-litter ground: https://polyhaven.com/a/leaves_forest_ground . Assets often ship at very high source resolution: resize and optimize for web.
2. **MakeHuman / MPFB** — realistic humanoid base and clothing options with CC0 **core** assets. https://www.makehumancommunity.org/about/license.html . Check any third-party community clothing/hair license separately. Use Blender to customize age-appropriate appearance and wardrobe; do not claim a stock MakeHuman model is final quality.
3. **Adobe Mixamo** — free with Adobe ID, royalty-free character/animations for games according to official FAQ: https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html . Test actual rig retargeting, clip quality and permission to ship in a game; do not distribute a raw animation asset library as a product.
4. **Blender** — original cleanup, scene assembly, decimation, rigging and GLB output. https://www.blender.org/
5. **Optional Intangible** — conceptual scene layout and selected exports **only after** account export entitlements, per-job credit price, terms and game runtime suitability are verified. A Gaussian splat or generated cinematic output is not a collision-ready, character-navigable GLB environment.

Avoid buying random low-provenance model packs or assuming anything labeled "free download" is redistribution-safe. Keep creator/source/license evidence for each chosen asset.

## 5. Reproducible asset acquisition workflow

**A. Select:** compare 2–3 candidates using the SAME camera and light. Judge silhouette, source provenance, texture consistency, triangle/texture cost and rig compatibility. Do not combine unrelated styles simply because each model is individually attractive.

**B. Acquire:** put pristine originals in an asset-sources location/backed-up storage, not public/; save original license URL and original archive. Commit source assets only when their size and licensing permit; use Git LFS or a durable private asset backup for large originals. Preserve source integrity.

**C. Normalize in Blender:**
- World uses **meters**, Y up in Three.js, Blender exports glTF with expected conversion. Verify unit scale, origin, forward/up and floor contact with a 1 m reference cube.
- Fix transforms, duplicate geometry, broken textures, normals, gamma/color space and material maps.
- Avatar bone naming, skeleton, mesh orientation and Mixamo retargeting must survive GLB export and reload.
- Build simplified *separate* collision geometry. Render meshes and colliders should not be synonymous.

**D. Export:** glTF 2.0 / GLB, self-contained runtime textures where suitable. Keep descriptive filenames and content IDs. Never tie interaction identity to arbitrary exported mesh names.

**E. Inspect and optimize:** use glTF Transform CLI for before/after stats. Standard commands (run in local environment with project-pinned CLI if present):
~~~bash
npx @gltf-transform/cli inspect asset-original.glb
npx @gltf-transform/cli validate asset-original.glb
npx @gltf-transform/cli optimize asset-original.glb asset-web.glb --texture-compress webp
npx @gltf-transform/cli inspect asset-web.glb
npx @gltf-transform/cli validate asset-web.glb
~~~
Optimization can degrade appearance, merge necessary animation/scene nodes or require additional decoder support; inspect the resulting GLB in the target browser before accepting. Add meshopt/Draco or KTX2 only if the runtime decoders and results are verified.

**F. Integrate:** copy approved game-ready files under public/assets/ with deterministic paths; register source/license/version in asset manifest; keep colliders/interaction anchors authored separately. Cache or package assets so an expiring provider URL never breaks the birthday.

**G. Review:** record screenshot, actual downloaded bytes, texture memory estimate, draw calls/triangles, FPS, loading and fallback behavior. Record what changed and why.

## 6. Performance guardrails (targets, not observed results)

**Desktop target:** credible 1920×1080 frame and smooth third-person movement, preferably 60 fps on a capable laptop; determine actual performance on creator's Mac, not from a screenshot.

**Phone target:** stable ~30 fps on the recipient's phone or similarly capable device, with clean reduced-quality mode if needed. A supported fallback is preferable to an overheated device and a broken game.

**Initial content goals:** first useful UI ≤3 s on ordinary broadband; lazy-load 3D; aim for ~10–20 MB compressed initial 3D download **as an exploratory budget**, not a universal hard cap. Test what the actual hardware tolerates. Keep hero textures limited and resize away 8K source files for runtime.

Frame-time budgets: 60 fps ≈ 16.7 ms/frame; 30 fps ≈ 33.3 ms/frame. Instrument scene draw calls, memory, worst camera locations, heavy alpha foliage and animation. A scene can be CPU-, GPU- or upload-bound; do not "optimize" blindly.

### Release acceptance
- Reference screenshot A is approved in-engine, not from an asset website or generated image.
- Motion clip B demonstrates believable movement and camera.
- Mobile test C demonstrates basic exploration and UI.
- Asset manifest records usable licensing/provenance.
- No runtime calls to paid AI models.
- World and story remain playable if the highest-fidelity asset fails.

## 7. Future-facing research question

For later chapters: can another authored scene use the same imported asset contracts, interaction anchors, locomotion and narrative transitions without substantial refactoring? Do not build a generic scene-generation platform to find out; test with a second scene later.

## 8. Public documentation consulted
- Poly Haven CC0: https://polyhaven.com/license
- MakeHuman asset license: https://www.makehumancommunity.org/about/license.html
- Mixamo FAQ: https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html
- glTF Transform CLI: https://gltf-transform.dev/cli
- React Three Fiber: https://r3f.docs.pmnd.rs/
