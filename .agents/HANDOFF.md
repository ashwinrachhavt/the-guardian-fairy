# Handoff

**Last updated:** 2026-11-17 (P02 window).
**State:** P02 done pending the author's look approval. `main` builds and passes `pnpm check`. Preview deploy still blocked on Vercel linking.
**Next packet:** P03, the valley (`specs/WORK_PACKETS.md`). P04 now also carries the shot player and the R3 proof (`specs/SHOT_BIBLE.md`).

## Done in P02
- Sage's base: Rocketbox `Female_Adult_14` (MIT), chosen for its wrap cardigan, jeans and slouchy boots.
- `tools/char/rocketbox-to-glb.mts`: FBX → GLB with no Blender (three's FBXLoader + GLTFExporter in headless Chrome). Textures need PNG copies first (`sips`). Gotcha: keep `flipY = true` on loaded textures; the exporter flips images to glTF convention.
- `tools/char/attach-clips.mts`: copies 9 clips (idle, walk, jog, sprint, interact, sit, crouch, idle_arms, walk_carry) from Island's retargeted Rocketbox rig by bone name. The pelvis track is rewritten as q' = Sp·Hp⁻¹·q because the two exports use different Bip01/pelvis rest frames; children transfer unchanged. Then webp textures at 1024 and meshopt. `sage.glb` is 1.98 MB.
- `tools/char/paint-outfits.mts`: forest (sage-green knit, white tee, dark jeans, brown boots) and bookstore (pink-and-cream marl, pale pink top, mid-blue jeans) albedos on the same UVs. Runtime swap via `player.wear()` / `__sage.setOutfit()`.
- `engine/player/appearance.ts`: round wire glasses from the eye bones; procedural shoulder-length curls (2 thin twisted strands per ringlet, draped over an ellipsoid scalp, dark roots to caramel ends), count per tier (low 170, medium 300, high 440). Both parented to the head bone.
- `pnpm character-shots` (both outfits × face, front, back, back-close, side) and `pnpm character-clip` (22 s webm: walk, turn, run, stop, orbit in both outfits).
- Debug API: `setOutfit`, `cameraPose`, `cameraFollow`.
- Docs: `SHOT_BIBLE.md` (world-first production, Levels 1–4, R3 proof spec), credit sheet reclassified (N1, R3, D2, D3 are in-engine; don't spend on them), DECISIONS E11, T5a, T10, V3a.

## Evidence (local, `artifacts/`)
- Character sheet and clip under `artifacts/shots/2026-11-17T00-1*`.
- Scene cost at spawn: 239k triangles, 59 draws (the character is ~140k, hair most of it at high tier).

## Open
- **Author:** approve the look from the clip (P02 exit), or list fixes.
- **Fairy outfit:** not built. Options: (a) Meshy/Tripo from a CS-FAIRY sheet (credits), (b) repaint plus procedural skirt/cloak geometry over this body. Decide before P05.
- **Known look gaps:** one side curl can fall near her left eye in close-ups; hair is rigid to the head (no sway); the base bob is visible as a dark under-layer at the temples.
- Vercel linking, Supabase, Hive balance, AI_FOREST_VOICE approval (unchanged).
