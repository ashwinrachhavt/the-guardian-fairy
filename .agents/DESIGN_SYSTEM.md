# Design System — Look, Feel, Sound

Core document, loaded every session. It is the visual and audio contract: every pixel and every sound in the game follows it. When this document and a reference image disagree, this document wins. Change it deliberately and log the change at the bottom.

---

## 1. North star

**A storybook-ideal Smokies cove** [V1, V1a]: the warmth and density of Michi-Neko, rendered with Island's craft (real light, real sound, a moving day). The forest is the real cove, *heightened*: its own plants and shapes in an ideal, luminous version, with fuller blooms, richer colour, glowing water and light drifting in the air. She should still know it as home. Magic is warm and organic, never neon and never cartoon.

Three words for every review: **warm, dense, tender.**

**Rejected outright:**
- low-poly or flat-shaded geometry
- cartoon proportions
- neon or saturated magenta/cyan glows
- lens-flare spam
- primitive trees (cylinders + spheres)
- visible texture tiling
- floating objects
- pure black shadows
- generic fantasy pine forest
- a realistic Granny face on the forest spirit (her face is seen only in a photograph, in the films)
- wings

## 2. World states (the Hollowing language)

The valley has one geometry and three material states, driven by uniforms (`hollow` 0→1 and per-site `healed` 0→1). Nothing is a separate level.

| State | Light | Color | Water | Trees | Sound | Life |
|---|---|---|---|---|---|---|
| **Illusion** (entry) | Soft misty morning, god rays | Rich greens, pink rhododendron, slightly *too* perfect: saturated, oddly symmetrical blooms | Clear, sparkling | Lush | Birds, creek, wind, but loops a little too cleanly | Butterflies |
| **Hollow** | Flat grey overcast, low contrast, cold | Desaturated ~70%, blue-grey shift, rhododendron petals turn papery white | **Still, glassy, no reflection of Sage**, no sound | Bark and leaves turn **glass**: refractive, pale blue-white, faint inner cracks, ringing tone when near | Near-silence: a low room tone, distant wrong animal calls | None moving |
| **Restored** | Warm sun through breaking cloud | Full natural palette, warmer than Illusion but *less* perfect: asymmetry, wear, life | Flowing, foam at rocks, caustics | Bark, moss, new leaves | Full layered ambience | Animals, fireflies at dusk |

**Healing transition rules:**
- Healing spreads **outward from a source** (the riverbed, a found page, an animal) as a soft ring, taking 2–4 s per site.
- Color returns before motion, and motion before sound, so healing reads as waking up.
- Every healing ends with a **rhododendron bloom burst** near the source: 6–12 blooms opening and a few petals drifting.

## 3. Time of day (progress clock) [E5]

| Beat | Time | Sun elevation / color | Fog | Mood |
|---|---|---|---|---|
| Ch1 arrival | Misty morning | 15°, pale gold `#F3D9A4` | Dense low valley fog | Wonder |
| Ch1 reveal → Ch2 | Overcast | Sun hidden, sky `#9AA3A8` | Even grey haze | Unease |
| Ch2 end → Ch3 | Golden afternoon | 25°, warm `#FFC27A` | Light, warm haze | Joy |
| Ch4 | Dusk → night | Sunset `#FF8A4C` → moon `#9DB4D8` | Blue night mist; fireflies `#F7E37A` | Courage, mystery |
| Dawn | Sunrise | 5°, rose-gold `#FFB59A` | Thin bright mist | Peace |

Transitions between beats are scripted and take 20–40 s, never instant, except a deliberate cut at the illusion break.

## 4. Palette tokens

Used for the UI, VFX tints and grading targets. Defined once in `ui/tokens.ts` and in the engine's `palette.ts`.

| Token | Hex | Use |
|---|---|---|
| `moss-900` | `#1F2A1C` | Deep shade, UI ink on parchment |
| `moss-600` | `#4A5D3A` | Foliage mid, fairy skirt |
| `fern-400` | `#7E9B5C` | Highlights, success |
| `sage-300` | `#A7B79A` | Sage's cardigan, UI secondary |
| `bark-700` | `#4B3726` | Trunks, umber cloak, book cloth |
| `creek-500` | `#5E7F86` | Water body |
| `glass-200` | `#D7E6EC` | Hollow glass |
| `mist-100` | `#ECEEEA` | Fog, UI background tint |
| `parchment-50` | `#F5EEDD` | Journal page |
| `rhodo-400` | `#D98BB0` | Catawba rhododendron, healing accent (the **only** magic accent color) |
| `ember-300` | `#F2C46D` | Lantern, words-as-light, fireflies |

**Magic uses only `rhodo-400` and `ember-300`.**

## 5. Camera and feel

- **Third person**, behind and slightly above:
  - distance 3.2 m (2.4 m in the bookstore)
  - height 1.7 m, aimed at the upper chest
  - vertical FOV 55°
  - pitch clamp −10° to 55°
- Damped follow, with the time constant given in seconds (never per frame). Spring-arm obstruction pull-in. Never clip through trees.
- Gentle auto-recenter behind Sage after 2 s of no mouse input while moving.
- **Authored shots:** each healing, the transformation, the den reveal and dawn use a scripted camera move of 3–8 s, with ease-in-out and letterbox bars. Control returns smoothly.
- **Movement:** walk 2.4 m/s, run 5.8 m/s (Shift). Acceleration is about 0.14 s, so movement has weight and never snaps. Jump (Space): a hop of about 0.8 m lasting about 0.7 s, with take-off, fall and landing clips; trunks and thickets block her at any height, while rocks, logs and stumps are solid: low ones she walks up (0.35 m), taller ones she jumps onto, and she falls off their edges. Footsteps are synced to the animation, with one on landing.

## 6. Characters

**Sage** [V3]:
- **Features:** curly brown hair with caramel highlights, falling to the middle of her back, thin dark round glasses, adult proportions (~1.65 m). Her face is seen only at medium distance or in soft shots.
- **Outfits:**

| Scene | Outfit |
|---|---|
| Bookstore | Pink-and-cream knit cardigan, pale pink top, jeans, cream sneakers |
| Forest before transformation | Sage-green cardigan, white tee, dark jeans, brown boots |
| Fairy (the forest's guardian) | After the author's reference sheet (2026-11-17): long ragged layers of gauze, cream underneath, bark and olive over it, moss outermost, with lichen and moss caught in them; a short mantle over the shoulders; torn open sleeves; a bark-brown wrapped sash; a thin vine with rhododendron and leaves woven into her loose curls. No wings |

- **Animation set:** idle (with occasional glasses-push and look-around variants), walk, run, start and stop, turn in place, kneel and reach (pick up, interact), sit, write in journal, hold lantern, a small surprised step-back.

**Bigfoot:** huge (2.6 m), stooped, matted dark-brown fur with moss and lichen in it, and old sad eyes. He is never shot from below in a heroic or monstrous way. Frame him at eye level, gentle.

**Animals** move realistically and have one *comic* reaction each when given the wrong voice: the deer shakes its head, the frog puffs up, the raven tilts its head, and the hummingbird flies backward.

**Chickadee:** a small grey, black and white bird that hops and flits. It always lands within view of the camera when guiding.

**Granny at dawn:** a towering spirit of the forest, about 13 m tall, made of thousands of small lights in `rhodo-400`, `ember-300` and warm white: a bowed head in a cloud of curls, shoulders, a robe of light that thins into the mist, one hand raised with a light in it, the other cupping a great rhododendron bloom. Petals still rise at her feet. No features on her face. The camera drops low behind Sage and looks up, so Sage is small in a corner of the frame.

## 7. Environment craft

- **Layering in every frame:** foreground detail (fern, rock, root) → midground subject (path or creek) → background trees → atmospheric depth (fog). If a shot lacks a layer, add vegetation, not geometry.
- **Flora mix** [V2]:
  - rhododendron thickets (dominant understory)
  - ferns
  - moss carpets on rocks and logs
  - tulip poplar (tall straight grey trunks)
  - eastern hemlock (dark, drooping)
  - yellow birch (curling bronze bark)
  - leaf litter
  - fallen logs
  - grey rounded creek boulders
- **Density:** the ground is never bare in view. Grass and leaf-litter scatter densely near the camera and fade with distance. The creek banks are rocky, with ferns.
- **Materials:** PBR ground and rock from Poly Haven. Wetness darkening within 1 m of water. Moss on top-facing rock surfaces via world-normal blend.
- **Wind:** everything sways (grass, ferns, leaves, rhododendron), with gusts traveling across the valley.
- **Bookstore:** wood shelves, warm practical lamps plus golden window light, dust motes in the beams, plants, a quilt-draped reading chair, and a cat-free counter (no pets unless the author asks). The street seen through the window is soft-focus.

## 8. Interface

**Typography** (Google Fonts, OFL):

| Role | Font | Notes |
|---|---|---|
| Titles, place names | **Cormorant Garamond** 500 | letter-spaced 0.08em |
| Body text, UI, subtitles | **EB Garamond** 400 | ≥ 20 px at 1080p |
| Granny's handwriting (note, pages, dawn) | **Homemade Apple** | |
| Sage's journal entries | **Caveat** | |

**Journal:**
- An open cloth-bound book filling ~70% of the screen. Parchment pages (`parchment-50`) with subtle paper texture, a soft vignette and deckled edges.
- The left page shows the forest's prompt. The right page holds the writing area: ruled faintly, with a blinking quill-ink caret.
- Sense choices appear as three pressed-flower tags.
- The submit button is a wax-seal style: *"Offer this memory"*. Under it, in small italic text: *"Your memories will be kept."*
- Opening and closing animate as a book opening (400 ms), with a page-turn sound.

**HUD:**
- Interaction prompt: a key glyph plus a verb in a soft pill near the bottom center, e.g. `E  Kneel by the water`.
- Place names fade in at the top center for 3 s.
- The top compass is a thin line with a chickadee icon. It shows only when guidance is active.
- **The valley map (M):** a full-screen parchment sheet, never a minimap on the HUD. Ink and wash: `moss` greens where the forest is alive, pale `glass-200` silver where it is hollow, `rhodo-400` thickets, `creek-500` water, Sage as an ember-ringed arrow. Places not yet reached lie under parchment mist.
- No health, no inventory, no minimap.

**Menus:** a title over a live forest shot. Items are text-only, with a hover underline in `ember-300`. Settings:
- volume (master, music, ambience)
- mouse sensitivity
- invert Y
- quality tier
- reduced motion
- subtitles

**Subtitles:** EB Garamond on a 60% `moss-900` band, at the bottom.

**Motion:**
- UI eases with `cubic-bezier(0.22, 1, 0.36, 1)`.
- Fades take 300–600 ms.
- Nothing bounces.
- Reduced motion replaces camera moves with cuts and particle swirls with fades.

**Accessibility:**
- Text contrast ≥ 4.5:1 on its background.
- Every sound cue that carries information has a visual cue too (animal voices show icons in the puzzle).

## 9. Audio

**Layers:**
1. Ambience bed per zone and state.
2. Positional sources: the creek along its spline, the waterfall, animals.
3. Foley: footsteps by surface (leaf litter, rock, wet stone, wood floor in the bookstore), cloth, journal and pages.
4. Music.
5. The forest voice: a soft airy whoosh under the text, never spoken words.

**Music** [V4]:
- **Instruments:** mountain dulcimer, fiddle, soft piano, low strings.
- **The Granny motif** opens with the chickadee's two-note *fee-bee* (a descending whole tone) and resolves upward. It plays:
  - fragmented and detuned in the Hollow
  - partial and warmer after each healing
  - whole at dawn
- Music is mostly sparse. Silence is part of the design, especially in the Hollow.

**Mix:**
- Dialogue and UI sounds duck the music by −6 dB.
- The hollow state lowpasses the ambience to ~800 Hz.
- Healing opens the filter as part of the "waking up" moment.

**Sources:** free-to-use only (Freesound CC0, Sonniss GDC bundle, CC0/CC-BY composers with credit). No AI music. Every file is logged in the manifest.

## 10. Visual references

| Reference | Take from it | Not from it |
|---|---|---|
| Michi-Neko (MIT): https://c1t1zen1.github.io/Michi-Neko-The-Cat-Philosophers-Path/ | Warm grading, grass density, path readability, soft UI prompts, the "small joys" verbs, explorable valley feel | Japanese architecture, cat-scale camera |
| Island (MIT): https://starknightt.github.io/island/ | Light and sky model, time-of-day transitions, layered positional audio, footsteps by surface, loading-screen still from the engine, tier auto-select | Tropical palette, scale of map |
| Author's concept images (local, `references/concept/`) | The three-state triptych (illusion / hollow / restored), creek composition, Smokies flora mix | Painted mountain vistas we will not build |
| Author's character sheets (local, `references/character/`) | Sage's hair, glasses, outfits, proportions | Faces as exact likeness targets |

**Fixed critic spots** (used by `pnpm shots`):
- `trailhead`
- `river-bend`
- `glass-grove`
- `meadow`
- `falls`
- `den`
- `bookstore-counter`
- `bookstore-window`

Each spot is shot at its chapter time of day.

## Change log

- 2026-11-16: v1 of the design system from the planning grill.
- 2026-11-16 (P01): walk 1.6 → 1.4 m/s and run 3.6 → 4.0 m/s, to match the authored stride of the walk and jog clips so feet don't slide.
- 2026-11-17 (P03): author asked for a snappier walk: walk 1.9 m/s, run 4.6 m/s, acceleration 0.14 s, turn rate 15. Stride sync speeds the clips up to match.
- 2026-11-17: author asked for faster movement and a jump: walk 2.4 m/s, run 5.8 m/s, Space to jump (hop only).
- 2026-11-17 (P10): author asked for longer hair: mid-back curls, and dark thin glasses, after the Tripo references.
- 2026-11-17 (evening): author asked for a map, solid rocks and a more magical forest: the valley map (M), standable rocks/logs/stumps, motes in the air that follow the Hollowing (ember pollen and petals where alive, pale ash where hollow, fireflies at night), and an ember seam at the edge of every healing.
- 2026-11-17 (night): the fairy outfit follows the author's guardian reference sheet: layered gauze dress, mantle, torn sleeves, rhododendron in her hair (`engine/player/guardian.ts`).
- 2026-11-17 (night): author asked for Granny as a vast forest spirit (reference: a towering figure of light over a small person). `engine/actors/GrannySpirit.ts`; S14 updated.
- 2026-11-17 (night): the author kept film shot B04, which shows a framed photograph of Granny. Her face may appear in a photograph in the films; the spirit at dawn stays without features (S14).
- 2026-11-18: the author changed the north star from "believable first, magical second" to a storybook-ideal Smokies (V1a): heightened and luminous, still real plants, still only pink and ember magic. The rejected list is unchanged.
