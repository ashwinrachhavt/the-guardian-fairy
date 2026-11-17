# Credits

Every third-party asset and adapted source file in this project, with author, source and licence.

## Code adapted from other projects

| What | Author | Licence | Source | Used in |
|---|---|---|---|---|
| Camera rig, input, quality tiers, asset loader, engine pattern | Prasenjit (StarKnightt), "Island" | MIT | [github.com/starknightt/island](https://github.com/starknightt/island) | `engine/player/CameraRig.ts`, `engine/core/Input.ts`, `engine/core/quality.ts`, `engine/core/assets.ts`, `engine/core/Engine.ts`, `engine/player/Player.ts` (stride-synced locomotion) |

## Character and animation

| Asset | Author | Licence | Source | Used for |
|---|---|---|---|---|
| Microsoft Rocketbox avatar `Female_Adult_14` (mesh, skin, textures), converted and repainted for Sage | Microsoft (Rocketbox Studios) | MIT | [github.com/microsoft/Microsoft-Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) | `public/assets/character/sage.glb`, `public/assets/character/outfits/` (glasses and curls are procedural, `engine/player/appearance.ts`) |
| Animation clips retargeted onto the Rocketbox skeleton by Island (`hero.glb`) | Island project (Prasenjit / StarKnightt) | MIT | [github.com/starknightt/island](https://github.com/starknightt/island) | clip source `assets/source/island-hero.glb`, copied into `sage.glb` by `tools/char/attach-clips.mts` |
| Universal Animation Library 1 and 2 | Quaternius | CC0 1.0 | [quaternius.itch.io](https://quaternius.itch.io/universal-animation-library) | idle, walk, jog, sprint, interact, sit, crouch and carry clips inside `sage.glb` |

## Trees and plants

| Asset | Author | Licence | Source | Used for |
|---|---|---|---|---|
| EZ-Tree procedural tree generator (code and its bark/leaf textures) | Daniel Greenheck | MIT (`licenses/ez-tree-MIT.txt`) | [github.com/dgreenheck/ez-tree](https://github.com/dgreenheck/ez-tree) | baked tulip poplar, yellow birch, hemlock and rhododendron GLBs in `public/assets/veg/trees/` (`tools/veg/bake-trees.mts`) |
| Fern 02, Moss 01, Shrub Sorrel 01, Rock Moss Set 02, Dead Tree Trunk, Tree Stump 01 | Poly Haven | CC0 1.0 | [polyhaven.com](https://polyhaven.com/models) (fern_02, moss_01, shrub_sorrel_01, rock_moss_set_02, dead_tree_trunk, tree_stump_01) | ground cover, boulders, logs and stumps in `public/assets/veg/props/` (decimated and webp-compressed) |

## Textures

| Asset | Author | Licence | Source | Used for |
|---|---|---|---|---|
| Forest Leaves 02, Rocky Trail, Brown Mud Leaves 01, Mossy Rock | Poly Haven | CC0 1.0 | [polyhaven.com](https://polyhaven.com/textures) | valley ground layers (`public/assets/tex/ground/`) |

## Fonts

| Font | Licence | Source |
|---|---|---|
| Cormorant Garamond, EB Garamond | SIL OFL 1.1 | Google Fonts (via `next/font`) |

## Libraries

three.js (MIT), Next.js (MIT), React (MIT), Basis Universal transcoder (Apache 2.0, `public/basis/`).

Full licence texts for adapted code are in `licenses/`.
