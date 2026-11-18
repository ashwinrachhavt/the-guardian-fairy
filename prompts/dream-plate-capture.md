# Dream plate capture — Chapter 2

This capture kit prepares exact 1280×720 night environment images from the existing Three.js game; it does **not** create a new forest.

## Steps

1. Check out this branch and run `pnpm dev`.
2. In a second terminal run `pnpm exec tsx scripts/capture-dream-plates.ts`.
3. Inspect `artifacts/dream-plates/manifest.json` and the three PNGs:
   - `dream-trailhead-night.png`
   - `dream-river-bend-night-hollow.png`
   - `dream-glass-grove-night-hollow.png`

The existing browser harness is used. The script opens the game's real spots at night, freezes the simulation, and takes fixed screenshots. A GPU-equipped desktop browser is recommended because cloud software WebGL can time out.

## Character reference

The author's approved character sheet is `pajamas.png`: soft grey T-shirt, blue plaid flannel pajama pants, bare feet, long curly brown hair with caramel highlights, thin dark round glasses. **The binary asset is not included in this text-only change**; use the supplied Dream Production Kit to place it at `references/character/pajamas.png` locally. Do not replace an approved local file without comparing.

## Dream consistency and approval

- Review the real valley screenshot before using it to generate a D01 keyframe.
- Review Sage in pajamas against the reference sheet before animating a take.
- The river becomes still and glassy, without Sage's reflection; trees become pale glass from the roots upward.
- The only magical color accents are rhododendron pink `#D98BB0` and ember gold `#F2C46D`.
- No on-frame text, logo, audio dialogue, wings, sparkles or additional characters.
- Keep one action and at most one camera movement per five-second clip.
- For Higgsfield use Seedance 2.0 Standard, 720p, 16:9, five seconds, audio off and **`use_unlim: true`**. Never fall back to paid credits.

## Existing Higgsfield D01 draft

The first D01 video was submitted with job ID `90884e6e-3409-4c5a-931d-45675b93f498` using a game-grounded River Bend keyframe and the author's pajamas sheet. This video is for visual review and should not be merged into the game without checking identity, creek geometry, and motion.

The true D01 video output is separate from this code PR and remains an asset to be reviewed and copied into `assets-src/films/D01.mp4`.
