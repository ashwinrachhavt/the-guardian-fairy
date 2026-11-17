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

## Textures

| Asset | Author | Licence | Source | Used for |
|---|---|---|---|---|
| Forest Ground 04 | Poly Haven | CC0 1.0 | [polyhaven.com/a/forest_ground_04](https://polyhaven.com/a/forest_ground_04) | test-field ground (`public/assets/tex/forest_ground_04/`) |

## Fonts

| Font | Licence | Source |
|---|---|---|
| Cormorant Garamond, EB Garamond | SIL OFL 1.1 | Google Fonts (via `next/font`) |

## Libraries

three.js (MIT), Next.js (MIT), React (MIT), Basis Universal transcoder (Apache 2.0, `public/basis/`).

Full licence texts for adapted code are in `licenses/`.
