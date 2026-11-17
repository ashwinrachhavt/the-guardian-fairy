# Credit Spend Sheet

Every generation the project will make, with its prompt, ready to paste. **Free credits only [B1].** Nothing gets spent until its prompt is marked ready here. Log every spend in the ledger at the bottom, including failures.

**The author runs the generations** (the accounts are theirs). Agents prepare prompts, keyframes and shot lists, then review the results.

> **2026-11-17 (later): Flow is available again** for retries and precise first/last frames; R1 is done there. The film plan and Intangible budget now live in `SHOT_BIBLE.md` v2, which supersedes §3–4 below.

> **2026-11-17: Google Flow is no longer available to the author.** Films shift further toward in-engine shots (SHOT_BIBLE Levels 1–2). The remaining AI clips (close-ups such as N5, N8, D5) go to Intangible's credits first, then any free daily allowance (Kling, Dreamina) if the author has an account. The author has also asked Claude to run the generators, so Claude drives Tripo, Meshy and Intangible in the built-in browser after the author signs in there. Claude names every credit spend before making it.

## 0. Budgets and order

| Tool | Free allowance | Spend on | Start |
|---|---|---|---|
| Google Flow (Veo 3.1 Lite) | ~50 credits/day ≈ 5 clips/day | Night, dream and drive films | **Nov 16 night / Nov 17**, every day |
| Image generator you used for the character sheets (ChatGPT / Gemini) | Free daily | Keyframe stills, the fairy and Bigfoot sheets | Nov 17 |
| Intangible | 400 credits (~4 video shots + stills) | Kitchen candle sequence: the emotional core of the night film | Nov 17–18 |
| Meshy | 100 credits, 10 downloads, **only Meshy 6 Lite downloadable**; resets Dec 1, so this is all we get | The fairy-outfit Sage; Bigfoot if the free model fails | Nov 18 (after Packet 2 decides whether the Rocketbox base works) |
| Tripo | ~200 credits, 15 downloads | Second fairy attempt, props, rabbit | Nov 18–19 |
| World Labs Marble | 4 generations, **no export on free** | Not used. Optional visual reference only. | — |

**Privacy:** never upload real photos of Sage to any tool. Use only the AI character sheets in `references/character/`. Intangible may train on uploads.

## 1. Reusable text blocks

**SAGE** (paste into every prompt that shows her):
> a 27-year-old woman with shoulder-length curly brown hair with caramel highlights, round thin wire-rimmed glasses, fair warm skin, soft gentle features, natural makeup

**Outfits:**
- **PINK:** pink-and-cream marled knit cardigan, pale pink fitted top, blue straight-leg jeans, cream sneakers
- **PJ:** soft grey t-shirt, blue plaid flannel pajama pants, barefoot
- **SAGE-GREEN:** sage-green open cardigan, white t-shirt, dark straight jeans, brown leather ankle boots
- **FAIRY:** long moss-green layered linen skirt, deep umber wool wrap-cloak embroidered with pink rhododendron and fern, leather satchel across the body, brown boots, curly hair half-up with small green leaves woven in

**LOOK** (append to every video prompt):
> cinematic, shot on 35mm film, shallow depth of field, soft natural light, gentle film grain, muted warm color grade, quiet intimate mood, no text, no captions, no logos, no watermarks

**Reference images per clip:** the matching keyframe still (section 2) as the start frame, plus the character sheet for that outfit as an "ingredient".

## 2. Keyframe stills (free image generator)

Make one still per clip first: the clip's opening frame at 16:9. Keep the best one and use it as Flow's start frame. Name them `K-N1.png` and so on, in `references/keyframes/`.

## 3. Films: shot list and Flow prompts

> **Updated 2026-11-17 (world-first production, see `SHOT_BIBLE.md`):** N1, R3, D2 and D3 are **Level 1, rendered in-engine. Do not spend credits on them.** D1, D4 and D6 are staged in the game's forest set first; the prompts below become the enhancement pass. Close-ups (N5, N6, N8) stay with Flow using first and last frames. Prefer Flow's first-and-last-frame mode wherever a shot's start or end must match something else.

Priority: **P1** = must have (12 clips), **P2** = if credits allow. Each clip is about 8 s. Expect roughly half the generations to be usable, so the P1 list alone needs about 24 generations, or about 5 days of Flow.

### Night film: "Closing Time" (target 60–90 s)

| ID | P | Prompt (prefix with SAGE + outfit, suffix with LOOK) |
|---|---|---|
| N1 | P1 | PINK. Inside a small cozy independent bookstore at dusk, she turns the hanging sign on the glass door and switches off a green banker's lamp; warm lamplight, wooden shelves, the window glowing blue behind her. Slow push-in. |
| N2 | P2 | PINK. She locks the bookstore's wooden door from outside and pulls her cardigan close; a small Appalachian mountain-town main street of old brick storefronts at blue hour, string lights, forested ridges dark behind. Static wide shot. |
| N3 | P1 | PINK. Night drive along a winding river road in the Smoky Mountains, seen from inside the car; she drives quietly, dashboard glow on her glasses, a wrapped old book on the passenger seat. Gentle handheld. |
| N4 | P1 | PINK. A small warm kitchen at night. She sets a single small cake on a wooden table beside an old cloth-bound book and lights one candle; a hand-knit quilt over a chair; she smiles sadly. Slow dolly in. **(Intangible, see §4)** |
| N5 | P1 | PINK. Close-up: candlelight on her face as she whispers a quiet happy birthday to someone absent; her eyes glisten. Very shallow focus. **(Intangible)** |
| N6 | P1 | PINK. Overhead close-up: her hands open the old book; a folded yellowed note slips out from between the pages; dried pink rhododendron petals pressed inside. |
| N7 | P2 | A small grey-black-and-white Carolina chickadee lands on the dark kitchen windowsill outside the glass, tilting its head at the candle. Macro, rain-beaded window. |
| N8 | P1 | PINK. She has fallen asleep at the kitchen table, cheek on her arm beside the open note; the candle burns low; the room dims into deep blue. Slow pull-back. |

The note's handwriting is overlaid by the game in N6 and N8. Don't put words on the paper in the prompt.

### Dream film: "The Forest Calls" (target ~60 s)

| ID | P | Prompt |
|---|---|---|
| D1 | P1 | PJ. She opens her eyes lying on thick green moss in a moonlit ancient Appalachian forest, rhododendron thickets and tall tulip poplars around her, mist glowing silver. Top-down slow rotation. |
| D2 | P1 | PJ. She stands barefoot by a perfectly still creek that reflects the trees and moon but not her; she leans over the water and there is no reflection. Eerie, beautiful. |
| D3 | P1 | Ancient tree trunks slowly turning to clear glass from the roots upward, faint cracks of light inside, in a misty moonlit forest; pink petals drifting upward instead of falling. Slow tilt up. |
| D4 | P1 | PJ, seen from behind. Far ahead between trees, a human-height swirl of glowing pink rhododendron petals and warm light, shaped like a figure, turns slightly toward her and dissolves into the wind. Absolutely no face visible. |
| D5 | P2 | A Carolina chickadee lands on her outstretched fingertip in the moonlit forest; it sings two notes; gentle macro. |
| D6 | P1 | PJ. The forest collapses into a storm of falling leaves and petals around her; she gasps — match cut feel, ending in white light. |
| D7 | P2 | Early dawn in her kitchen: a single fresh green leaf lies on the folded note beside the burnt-out candle. Static close-up. |

### Drive film: "Going Home" (target ~30 s)

| ID | P | Prompt |
|---|---|---|
| R1 | P1 | Aerial: a small car on a winding two-lane road through the Great Smoky Mountains at misty morning, autumn-tinged forested ridges, fog in the valleys. Slow drone forward. |
| R2 | P2 | SAGE-GREEN. Inside the car, she glances at the old book on the passenger seat, determined, morning light flickering through trees across her face. |
| R3 | P1 | SAGE-GREEN. She steps out of the car at a quiet gravel trailhead beside a rushing mountain creek and dense rhododendron, shoulders a small bag, and walks toward the forest trail, seen from behind. |

### Ending (optional)

| ID | P | Prompt |
|---|---|---|
| E1 | P2 | Aerial at sunrise over a healed misty Smoky Mountain valley, a creek glinting, pink rhododendron blooming along the banks. Slow rise. Used behind the credits if made. |

**Daily Flow plan** (≈5 generations a day, P1 first):

| Day | Clips |
|---|---|
| Nov 17 | N3, R1, R2, N7 (R3 and D2 are in-engine now) |
| Nov 18 | N6, N8, D5 (D1, D3, D4 and N1 wait for the in-engine staging) |
| Nov 19 | N8, D6, plus retries of the weakest |
| Nov 20 | Retries |
| Nov 21 | P2 clips |
| Nov 22 | Last retries |

Films lock on Nov 21.

## 4. Intangible (400 credits)

Use it for the **kitchen scene (N4, N5)**, where consistent staging matters most.
1. Block out the kitchen: a small wooden table, a chair with a quilt, a window over the sink, a single candle on a small cake, and the old book.
2. Place two cameras: wide (N4) and close (N5).
3. Make test stills at 1K (cheap) until the look is right.
4. Render 2 video shots (N4, N5), then 1–2 retries.
5. Keep about 80 credits in reserve.
6. Export the stills as keyframes for N6 and N8 so they match.

## 5. Character sheets to make first (free image generator)

These feed the 3D tools.
- **Format:** A-pose, full body, front and back views on one sheet, plain light-grey background, flat even lighting, no shadows, feet visible, 2048 px.
- **Generate without glasses.** Glasses are added in code [Tech §6].

| Sheet | Prompt |
|---|---|
| CS-FAIRY | Character turnaround sheet, front view and back view side by side, full body A-pose, of SAGE (without glasses) wearing FAIRY. Realistic, grounded, not a costume; plain light grey studio background, even flat lighting, no shadows, 2048px. |
| CS-BIGFOOT | Character turnaround sheet, front and back, full body A-pose, of a gentle ancient forest giant (Sasquatch), 2.6 m tall, stooped, long matted dark-brown fur with moss and lichen tangled in it, kind sad eyes, realistic, not monstrous; plain light grey background, flat light. |
| CS-RABBIT | Realistic eastern cottontail rabbit, side view and front view, neutral sitting pose, plain grey background. (Only if credits remain.) |

## 5a. Sage herself: generated from her sheet (author rejected the Rocketbox look, 2026-11-17)

The input is ready: `references/character/gen-inputs/sage-forest-front.png` (1536², the front view of the sage-green sheet, centred on grey).

**Step 1: optional but better, free.** In the image generator you used for the sheets, attach `references/character/sage-green-cardigan.png` and ask for:

> Using the attached woman exactly (same face, same curly shoulder-length brown hair with caramel highlights, same round wire glasses, same sage-green open cardigan, cream t-shirt, dark straight jeans, brown ankle boots), make a character turnaround sheet: front view and back view side by side, full body, **A-pose** (arms 30 degrees away from the body, palms in), feet visible and slightly apart, plain light-grey background, flat even studio light, no shadows, no text, 2048px wide.

Save it as `references/character/gen-inputs/sage-forest-apose.png`. A-pose rigs far better than arms-down.

**Step 2: Tripo, first attempt.**
1. Use image-to-3D. Pick multiview (front plus back) if the free plan offers it; otherwise use the single front image, either from step 1 or `sage-forest-front.png`.
2. Set texture on, high-detail texture if free, and a face limit of about 25k.
3. Run Rig Check (free), then Auto-Rig (about 25 credits).
4. Add the idle, walk and run animations from the free presets.
5. Export GLB with the animations included.

**Step 3: Meshy, second attempt or comparison.**
1. Run image-to-3D with **Meshy 6 Lite**, the only model the free plan can download, from the same image.
2. Generate the texture, then remesh to about 25k (free).
3. Auto-rig (free), and add the idle, walk and run animations from the free set.
4. Download the GLB.

**Step 4: hand-off.** Drop every downloaded file into `references/character/generated/` (private, git-ignored). Then tell Claude. Claude does the rest:
1. Imports each file through `tools/char/import-generated.mts`: height normalised to 1.65 m, clips mapped to idle, walk and run, textures compressed.
2. Renders both through `pnpm character-shots` next to the sheet for you to pick from.
3. Builds the outfits from the winner.

Glasses and hair come from the generated model itself. The procedural glasses and curls were for the Rocketbox base only.

**Budget:** this uses Tripo's credits first and keeps Meshy for the fairy outfit and Bigfoot. If Tripo's result wins, the fairy outfit follows the same steps with a fairy A-pose sheet (CS-FAIRY below).

## 6. Meshy (100 credits, Meshy 6 Lite)

| Order | Job | Input | Cost | Download? |
|---|---|---|---|---|
| 1 | Fairy Sage, try 1 | CS-FAIRY front view, target ~25k faces, A-pose | 10 + 10 texture | yes |
| 2 | Fairy Sage, try 2 (adjusted crop or prompt) | CS-FAIRY | 20 | if better |
| 3 | Bigfoot (**only if** the free Sketchfab "bigfoot v1" (CC-BY) fails the look test) | CS-BIGFOOT front | 20 | yes |
| 4 | Reserve | — | ~30 | — |

Rigging is free in Meshy. Export as GLB, then retarget to our animation set. Credit: "Generated with Meshy (CC BY 4.0)".

## 7. Tripo (~200 credits)

| Order | Job | Notes |
|---|---|---|
| 1 | Fairy Sage alternative (multiview: front and back from CS-FAIRY) | Compare with Meshy and keep the better one |
| 2 | Props: brass lantern, old cloth-bound journal, leather satchel, glass memory jar (×1, instanced) | Low face count, ~5k each |
| 3 | Donation box (wooden crate with books) | Bookstore |
| 4 | Rabbit from CS-RABBIT | Only if credits remain |

## 8. Free assets (no credits needed)

| Need | Source |
|---|---|
| Sage's base body and everyday outfits | Microsoft Rocketbox `Female_Adult_*` (MIT) + repaint |
| Animations | Quaternius Universal Animation Library 1+2 (CC0); Mixamo as backup |
| Trees | Procedural / EZ-Tree (MIT) |
| Ground, rock, HDRIs | Poly Haven (CC0): already have `forest_ground_04`, `rock_moss_set_01`, `forest_grove`, `mossy_forest`, `rogland_clear_night`; add `fern_02`, `moss_01`, `root_cluster_01`, `dead_tree_trunk`, `tree_stump_01/02`, `shrub_sorrel_01` |
| Animals | Sketchfab CC-BY: elk → deer (WildMesh), frog (ffish.asia CC0), hummingbird (animalanimator), raven (David Clowes) |
| Bigfoot | Sketchfab "bigfoot v1" (toro_ardido_modelos_3d, CC-BY), checked first |
| Ambience | Freesound (CC0 filter), Sonniss GDC 2026 bundle |
| Music | CC0 or CC-BY instrumental (dulcimer, fiddle, piano); credited |

## 9. Ledger

| Date | Tool | Job ID | Credits | Result | Kept? |
|---|---|---|---|---|---|
| | | | | | |
