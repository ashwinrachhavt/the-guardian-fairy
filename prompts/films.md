# Film prompts: the night film, the Dream, the Drive

Copy-paste prompts for the three short films, for Veo (Google Flow), Canva's AI video, Seedance, Kling and Runway. Written from `.agents/specs/SHOT_BIBLE.md` v2 (shot IDs, cameras, gates, continuity), `DECISIONS.md` and `story/CANON.md`. When this file and the shot bible disagree, the shot bible wins.

What the films are, in canon:
- **Night film, "Closing Time".** Granny's birthday is also the anniversary of her disappearance [S7]. Granny is gone. There is no party. Sage closes the shop with Granny's old book, drives home, and marks the day alone at her kitchen table: one small cake, one candle, a whispered happy birthday. She opens the book, the note slips out, and she falls asleep beside it [E3].
- **The Dream, "The Forest Calls".** Granny's sacrifice woke the forest for a moment, and that moment reaches Sage in a dream [S6]. It takes place in our own valley at night, graded as a dream. Granny appears only as rhododendron petals and ember light.
- **The Drive, "Going Home".** The next morning, she drives into the mountains and arrives at the trailhead, where the film becomes the game.

---

## 1. How to use this file

### The order of work (shot bible §3, no video credits before step 2)

1. **Stage.** Build the set and camera (in-engine, or the Intangible kitchen and car masters). Screenshot each camera.
2. **Still.** Make a 1K start still (and an end still if the shot moves). The author approves the composition.
3. **Motion test.** One cheap generation from the approved still(s): Seedance 2.0 Mini 720p or Veo 3.1 Fast.
4. **Final.** The same prompt at the final tier. Check it against §4 of the shot bible, then the author approves it.
5. **Log.** Model, settings, seed and prompt go in `artifacts/cinematic-reviews/<shot>/settings.md`. Approved files go to `assets-src/films/<shot>.mp4`.

### Shots you do NOT generate

These are rendered in-engine (Level 1). Never spend credits on them: **N1, D2, D3, R3.** R1 is already done in Flow.

### Settings per tool

| Tool | Aspect | Clip length | Mode to use | Notes |
|---|---|---|---|---|
| **Veo 3.1 (Google Flow)** | 16:9 | 8 s (trim in the edit) | **Frames to Video** with first and last frame where the shot has both. **Ingredients** for the character sheet when there is no start still. | Veo generates sound. Turn audio off if offered, otherwise mute it in the edit. Use Veo 3.1 Fast for motion tests. |
| **Canva (AI video)** | 16:9 | about 8 s | Text prompt. Attach a start image only if your Canva version offers it. | The prompt box is small: use the one-line variant under each shot. Without a start frame Canva cannot match our set or Sage, so keep Canva for shots with no face and a simple set (N6, D7), or as a last resort. |
| **Seedance 2.0** | 16:9 | 5 s (or 10 s) | Image-to-video with **first and last frame**. Video-to-video for D1 and D4. | Fix the **seed** and reuse it across retries of the same shot. Audio off. Mini 720p for tests. |
| **Kling** | 16:9 | 5 s | Image-to-video with start frame, plus end frame where offered. | Paste the NEGATIVE BLOCK into the negative prompt field. Keep the "creativity" setting low (stick to the image). |
| **Runway (Gen-4)** | 16:9 | 5 s | Image-to-video. A start image is required. | Fix the seed in settings. Runway follows camera words well: keep one camera move per prompt. |
| **Luma Ray (Intangible)** | 16:9 | plate length | Video-to-video, "Adhere" | For D1 and D4 only: keeps the plate's camera exactly. |

All films are letterboxed by the game, so keep important things away from the top and bottom tenth of the frame.

### Keeping Sage the same in every clip

The generators have no memory, so every clip needs all of these:
1. **The same reference image** for her outfit (never a real photo of Sage):
   - Pink cardigan (night film): `references/character/pink-cardigan.png` (**to make**, author; make it before any night-film shot).
   - Pajamas (Dream): `references/character/pajamas.png`.
   - Sage-green (Drive): `references/character/sage-green-cardigan.png`.
   - Or an in-engine frame of Sage in that outfit (`pnpm character-shots`).
2. **The approved start still** for the shot, as the first frame.
3. **The full character block, word for word**, inside the prompt. It is already written into every prompt below.
4. **The same seed** for retries, where the tool shows one.
5. **One action and one camera move per clip.** More than that and faces and hands drift.

### Reject a take if it shows any of these

- A face, hands or a body on Granny, or any human shape inside the petals beyond a loose suggestion of a standing figure.
- Wings, sparkles, fairy dust, or any neon, cyan, purple or magenta glow. The only magic colours are rhododendron pink `#D98BB0` and ember gold `#F2C46D`.
- Any readable text: on the note, book, cake, signs, the dashboard, a phone, a watermark or a caption.
- Extra or fused fingers, melting hands, warped or missing glasses, glasses changing shape.
- Hair that is straight, short, or a different colour; a different outfit; a different face from the previous clip.
- Tears running down her face (eyes may glisten, nothing falls).
- Lip-sync or talking. She may whisper silently in N5 only.
- Cuts, zooms or camera shake the shot did not ask for.
- A new car, kitchen or book design that does not match the master still.

---

## 2. Reusable blocks

Paste these where a tool has separate fields. The prompts below already contain them in full.

### CHARACTER BLOCK

```
Sage, a 27-year-old woman with adult proportions, about 1.65 m tall, a soft round face, fair warm skin and natural makeup. She wears thin dark round glasses. Her hair is very curly brown hair with caramel highlights, falling to the middle of her back.
```

Outfits (add the one for the film):

```
NIGHT FILM: a pink-and-cream knit cardigan over a pale pink top, blue straight jeans and cream sneakers.
DREAM: a soft grey t-shirt and blue plaid flannel pajama pants, barefoot.
DRIVE: a sage-green knit cardigan over a white t-shirt, dark straight jeans and brown leather boots.
```

### STYLE BLOCK

```
Painterly realism, warm, dense and tender, like a quiet console exploration game cinematic. Shot on a 35mm film look with shallow depth of field, gentle film grain and soft halation on light sources. Natural light, believable materials, real fabric and skin texture. The only magical colours are soft rhododendron pink and warm ember gold, used sparingly. 16:9, one continuous take, no cuts. No dialogue, no voice-over, no music.
```

### NEGATIVE BLOCK

```
No readable text anywhere: no writing on paper, books, cakes, signs or screens, no captions, no subtitles, no watermark, no logos. No face, hands or body on any figure made of petals or light. No wings, no sparkles, no neon, cyan or purple glow, no lens flares. No extra fingers, no distorted hands, no warped glasses, no changing hair or clothes. No tears running down cheeks. No talking or lip-sync. No cartoon, anime, low-poly or plastic look. No camera shake, no sudden zoom, no cuts, no extra people, no pets.
```

---

## 3. Night film, "Closing Time" (~45 s)

Order: N1 → N3 → N4 → N5 → N6 → N8.

### N1. Granny's book in her hands at the donation box

- **Length:** 5 s
- **How:** Level 1, in-engine. **Do not generate.** Rendered from the last gameplay frame (`08-grannys-book` framing), 35 mm, 1.3 m, slow push-in, `shopDusk` light.
- **Why it matters here:** it fixes the book every later shot must match: worn umber cloth cover, a thin gilt border, one pressed rhododendron bloom on the front, no title.

### N3. Night drive, the book on the passenger seat

- **Length:** 5 s
- **Bible tool:** Intangible car stage, then Canva or Flow for the video.
- **Start frame:** car master still `N3-seat`. **End frame:** the same still (only the passing lights change). Attach the pink-cardigan sheet.

```
Night, inside a small car driving along a winding two-lane mountain road in the Great Smoky Mountains of western North Carolina. The camera sits on the back seat behind and to the right of the driver, 28mm lens, locked off, not moving at all. Sage is driving, seen from behind and slightly to the side: Sage, a 27-year-old woman with adult proportions, about 1.65 m tall, a soft round face, fair warm skin and natural makeup, thin dark round glasses, very curly brown hair with caramel highlights falling to the middle of her back. She wears a pink-and-cream knit cardigan over a pale pink top, blue straight jeans and cream sneakers. Her hands rest steadily on the wheel. On the passenger seat lies an old book with a worn umber cloth cover, a thin gilt border and one pressed pink rhododendron bloom on the front, no title. The only light is the soft amber dashboard glow on her glasses and curls, and slow pools of warm streetlight that slide across the seat, the book and her shoulder, then fade to dark. Through the windscreen, dark forested ridges and the road in the headlights, softly out of focus. Mood: quiet, tired, carrying something precious. Painterly realism, film grain. No readable road signs, no dashboard text or screens, no car logos, no phone, no other cars close by, no camera movement, no cuts, no talking.
```

Short variant (Canva): `Night, back-seat view of a young woman with long caramel curls and round glasses driving a mountain road, an old umber cloth book on the passenger seat, dashboard glow, streetlight sliding past, locked camera, no text.`

### N4. Kitchen wide: the small cake, the book, one candle

- **Length:** 5 s
- **Bible tool:** Intangible (kitchen master).
- **Start frame:** kitchen master camera `N4-wide`, candle unlit. **End frame:** the same camera, 0.5 m closer, candle lit. Attach the pink-cardigan sheet.

```
Night, a small warm kitchen in a house in a Smoky Mountains town. A wooden table, a chair draped with a hand-knit quilt, a window over the sink showing deep blue night outside. On the table: an old book with a worn umber cloth cover, a thin gilt border and one pressed pink rhododendron bloom on the front, no title. Sage stands at the table: Sage, a 27-year-old woman with adult proportions, about 1.65 m tall, a soft round face, fair warm skin and natural makeup, thin dark round glasses, very curly brown hair with caramel highlights falling to the middle of her back. She wears a pink-and-cream knit cardigan over a pale pink top, blue straight jeans and cream sneakers. She gently sets one small plain cake on a plate beside the book, then lights a single thin candle on it with a match. The small flame catches and warms her face and the table. She is alone, calm and tender, marking someone's birthday. The camera is at 1.4 m, 35mm lens, and dollies in slowly and smoothly by about half a metre. Light: warm candle against a cool blue window. Painterly realism, film grain. No writing on the cake, no balloons, no decorations, no other people, no readable text, no cuts.
```

Short variant (Canva): `Night kitchen, a young woman with long caramel curls and round glasses in a pink knit cardigan lights one candle on a small plain cake beside an old umber book, blue window, slow dolly in, no text.`

### N5. Close: candlelight on her face, a whispered happy birthday

- **Length:** 4 s
- **Bible tool:** Intangible (kitchen master).
- **Start frame:** `N5-close` still. **End frame:** `N5-close` end still. Attach the pink-cardigan sheet.

```
Close-up at eye level, 85mm lens, locked off, very shallow depth of field. Night in a small kitchen, lit only by one candle just below the frame. Sage: Sage, a 27-year-old woman with adult proportions, about 1.65 m tall, a soft round face, fair warm skin and natural makeup, thin dark round glasses, very curly brown hair with caramel highlights falling to the middle of her back. She wears a pink-and-cream knit cardigan over a pale pink top; only the collar and shoulders are in frame. She looks down at the candle. The tiny flame is reflected in both lenses of her glasses. Her eyes glisten, but no tears fall. Her lips part and move very slightly, a silent whispered "happy birthday" to someone who is not there; no sound, no clear mouthing. She breathes out softly and the flame leans a little, then steadies. Warm amber light on her face, the room behind her falling into soft blue darkness. Mood: love and missing someone together, tender, not tragic. Painterly realism, film grain, natural skin. No tears running down her cheeks, no talking, no readable text, no camera movement, no cuts.
```

Short variant (Canva): `Close-up, candlelight on a young woman's face, round dark glasses reflecting the flame, long caramel curls, eyes glistening, silent whisper, locked camera, no tears, no text.`

### N6. Her hands open the book; the note slips out; pressed petals

- **Length:** 5 s
- **Bible tool:** Canva (Flow for retries).
- **Start frame:** `N6-hands` still made in the Intangible kitchen. **End frame:** the note lying on the table. No character sheet needed (hands only), but keep the pink cuffs.

```
Overhead shot looking straight down at a wooden kitchen table, 50mm lens, locked off. Night, lit by one candle just at the edge of the frame, warm amber light and soft shadows. In the centre lies an old book with a worn umber cloth cover, a thin gilt border and one pressed pink rhododendron bloom on the front, no title. A young woman's hands enter the frame, with the pink-and-cream knit cuffs of her cardigan at the wrists; natural fair warm skin, short clean nails, exactly five fingers on each hand. She opens the cover slowly. Between the yellowed pages lie a few dried, pressed pink rhododendron petals. A folded, yellowed sheet of paper slips out from the pages and slides onto the table beside the book. The paper is blank, or its marks are too soft and out of focus to read. Her fingertips rest beside it, still. Mood: careful, hushed, a discovery. Painterly realism, film grain, real paper and cloth texture. No readable writing on the note or the pages, no printed text, no extra fingers, no camera movement, no cuts.
```

Short variant (Canva): `Overhead, candlelit wooden table, hands in pink knit cuffs open an old umber cloth book, pressed pink petals inside, a blank folded note slides out, locked camera, no text.`

### N8. Asleep at the table beside the note; the candle burns low

- **Length:** 5 s
- **Bible tool:** Canva (Flow for retries).
- **Start frame:** `N8-asleep` still. **End frame:** the same still with the room bluer. Attach the pink-cardigan sheet. The candle must be visibly shorter than in N5.

```
Night turning toward the small hours, the same small kitchen. Sage has fallen asleep at the wooden table, her cheek resting on her folded arm: Sage, a 27-year-old woman with adult proportions, about 1.65 m tall, a soft round face, fair warm skin and natural makeup, thin dark round glasses, very curly brown hair with caramel highlights falling to the middle of her back and spilling over her arm. She wears a pink-and-cream knit cardigan over a pale pink top and blue straight jeans. Beside her hand lie the old book with a worn umber cloth cover and gilt border, and the yellowed note, its paper blank. The candle on the small cake has burned low, a short stub with a small flame. She breathes slowly. The candle flickers smaller and the warm light shrinks, so the room slowly turns deep blue from the window. The camera, 35mm lens, pulls back slowly and smoothly from medium to wide. Mood: peaceful, a long day ending, something about to begin. Painterly realism, film grain. No readable writing on the note, no other people, no tears, no cuts.
```

Short variant (Canva): `Night kitchen, a young woman with long caramel curls and round glasses asleep at a wooden table beside an old book and a blank note, candle burning low, room fading to blue, slow pull-back, no text.`

---

## 4. The Dream, "The Forest Calls" (~45 s)

The Dream happens in **our** valley, graded as a dream. Every forest plate is an in-engine render of the places she walks the next morning. Generators only add a dream finish; they never redesign the forest.

Order: D1 → D2 → D3 → D4 → D6 → D7.

### D1. She opens her eyes on moss by the creek

- **Length:** 5 s
- **Bible tool:** in-engine plate, then Intangible video-to-video (Luma Ray "Adhere" or Seedance 2.0 v2v).
- **Source:** the engine plate at the river bend, top-down, 24 mm overhead at 2.2 m, 20° slow rotation. Attach the pajamas sheet. Keep the plate's camera and layout exactly.

```
Restyle the attached video. Keep its camera, framing, slow rotation and every rock, fern and tree exactly where they are. A moonlit dream in an old cove forest in the Great Smoky Mountains, seen from directly above. Sage lies on her back on thick green moss beside a creek, among rounded grey boulders and ferns: Sage, a 27-year-old woman with adult proportions, about 1.65 m tall, a soft round face, fair warm skin and natural makeup, thin dark round glasses, very curly brown hair with caramel highlights falling to the middle of her back, fanned out over the moss. She wears a soft grey t-shirt and blue plaid flannel pajama pants, barefoot. She slowly opens her eyes and looks up, calm and wondering. Silver-blue moonlight, soft glowing mist drifting low over the moss, a few pink rhododendron blooms at the edges of the frame. The image feels slightly too soft and luminous, like a dream: gentle bloom on highlights, deep blue shadows that are never pure black. Painterly realism, fine film grain. No wings, no sparkles, no neon or cyan glow, no other people, no text.
```

Short variant (Canva): `Top-down, moonlit Smokies forest, a young woman with long caramel curls and round glasses in grey tee and plaid pajamas lies on moss by a creek and opens her eyes, dreamy mist, slow rotation, no text.`

### D2. The creek holds the moon but not her

- **Length:** 6 s
- **How:** Level 1, in-engine (`?spot=river-bend`, dream grade, the game's still-water state). **Do not generate.**

### D3. Tree trunks turning to glass from the roots up

- **Length:** 6 s
- **How:** Level 1, in-engine (glass grove, `glass` 0 → 1, the game's own glass material). **Do not generate.**

### D4. Granny's petal figure between the trees; she turns and dissolves

- **Length:** 6 s
- **Bible tool:** in-engine `grannyAppear` plate; Intangible video-to-video restyle is optional.
- **Source:** the plate in the grove, 50 mm behind Sage's shoulder, slow drift in. Attach the pajamas sheet. If the plate already looks right, use it as it is and skip this generation.

```
Restyle the attached video. Keep its camera, the slow drift forward, the framing and the trees exactly as they are. A moonlit dream in an old cove forest in the Great Smoky Mountains: tall grey tulip poplar trunks, dark drooping hemlocks, rhododendron thickets, ferns and low silver mist. In the foreground, seen from behind over her shoulder, stands Sage: Sage, a 27-year-old woman with adult proportions, about 1.65 m tall, fair warm skin, thin dark round glasses, very curly brown hair with caramel highlights falling to the middle of her back. She wears a soft grey t-shirt and blue plaid flannel pajama pants, barefoot. Her face is not visible. Ahead of her, between the trees, a human-height swirl of pink rhododendron petals hangs in the air, lit from inside by soft warm ember-gold light. It only suggests a standing figure: there is no face, no hands and no body, only drifting petals and glow. The swirl turns slowly toward her, holds for a moment, then loosens and dissolves into the air as drifting petals. Mood: wonder first, then longing. Painterly realism, fine film grain. Absolutely no face or hands in the petals, no ghost, no wings, no sparkles, no neon or cyan glow, no text.
```

Short variant (Canva): `Moonlit misty Smokies forest, seen over a barefoot young woman's shoulder, a human-height swirl of pink petals and warm gold light with no face turns and dissolves, slow drift in, no text.`

### D6. The forest collapses into falling leaves and petals, then white

- **Length:** 4 s
- **Bible tool:** in-engine plate, then Intangible image-to-video with an end frame.
- **Start frame:** D4's last frame. **End frame:** pure white. Attach the pajamas sheet.

```
Start from the attached frame and end on pure white. A moonlit dream in an old cove forest in the Great Smoky Mountains. Camera locked off, 35mm lens, no movement. Sage stands among the trees, still: Sage, a 27-year-old woman with adult proportions, about 1.65 m tall, fair warm skin, thin dark round glasses, very curly brown hair with caramel highlights falling to the middle of her back. She wears a soft grey t-shirt and blue plaid flannel pajama pants, barefoot. All at once the forest lets go: real Smokies leaves, green and gold tulip poplar and birch leaves and dark hemlock sprigs, fall in a soft slow storm from above, mixed with pink rhododendron petals. They thicken until they fill the frame. The moonlight brightens through them, warm and soft, and the whole image fades evenly into pure white. Her hair lifts gently in the moving air. Mood: overwhelming, tender, waking up. Painterly realism, fine film grain. No fire, no explosion, no lightning, no neon or cyan glow, no sparkles, no wings, no face in the petals, no text, no camera movement.
```

Short variant (Canva): `Moonlit forest, a barefoot young woman with long caramel curls stands still as leaves and pink petals fall around her in a slow storm, filling the frame, fading to pure white, locked camera, no text.`

### D7. Dawn kitchen: a fresh leaf on the folded note

- **Length:** 4 s
- **Bible tool:** Canva.
- **Start frame:** kitchen master still `D7-note`. No character in shot.

```
Early dawn in the same small kitchen as the night before. Close shot on the wooden table, 50mm lens, locked off. On the table: the old book with a worn umber cloth cover, a thin gilt border and one pressed pink rhododendron bloom on the front, no title; the yellowed note folded beside it, its paper blank; the small cake with a burnt-out candle stub, cold, with no smoke. Lying on the folded note is a single fresh green forest leaf, still slightly damp, out of place indoors. Nobody is in the frame. Very slowly, the first pale dawn light rises through the window and spreads across the table, warming from cool blue to soft rose-gold, catching the leaf's veins and the gilt border. Dust drifts in the light. Nothing else moves. Mood: quiet, a small impossible sign, hope. Painterly realism, film grain, real paper and wood texture. No readable writing on the note or book, no people, no hands, no glow or sparkle around the leaf, no camera movement, no cuts.
```

Short variant (Canva): `Dawn light slowly rising over a wooden kitchen table, an old umber cloth book, a blank folded note with one fresh green leaf on it, a burnt-out candle, no people, locked camera, no text.`

---

## 5. The Drive, "Going Home" (~20 s)

Order: R1 → R2 → R3.

### R1. Aerial, misty mountain road

- **How:** Level 4, **done** (author, Flow). Before locking it, check: the light is misty morning (pale gold, low fog in the valleys), and there is no readable sign, number plate or logo anywhere in the frame.

### R2. Inside the car, she glances at the book on the seat

- **Length:** 5 s
- **Bible tool:** Intangible car stage, then Canva or Flow.
- **Start frame:** a still from the **same car master as N3**, morning light. **End frame:** the same still with her head turned toward the book. Attach the sage-green sheet.

```
Early morning, inside the same small car as the night before, driving a winding two-lane road into the Great Smoky Mountains. The camera sits on the back seat behind and to the right of the driver, 28mm lens, locked off. Sage is driving: Sage, a 27-year-old woman with adult proportions, about 1.65 m tall, a soft round face, fair warm skin and natural makeup, thin dark round glasses, very curly brown hair with caramel highlights falling to the middle of her back. She wears a sage-green knit cardigan over a white t-shirt, dark straight jeans and brown leather boots. On the passenger seat lies the old book with a worn umber cloth cover, a thin gilt border and one pressed pink rhododendron bloom on the front, no title. She glances down at the book for a moment, in soft profile, then back to the road, steady and resolved. Outside, forested slopes of tulip poplar and hemlock slide past, rhododendron along the banks, low mist in the valley ahead. Pale gold morning sunlight flickers through the trees across her face, hair and the dashboard. Mood: quiet resolve, going home. Painterly realism, film grain. No readable road signs, no dashboard screens or text, no car logos, no phone, no other cars close by, no camera movement, no cuts, no talking.
```

Short variant (Canva): `Morning, back-seat view of a young woman with long caramel curls and round glasses in a sage-green cardigan driving a misty Smokies road, she glances at an old umber book on the seat, flickering sunlight, no text.`

### R3. Arrival at the trailhead, into play

- **Length:** 9 s
- **How:** Level 1, in-engine, **built** (`content/cinematics/shots.ts`). It ends on the gameplay camera with no cut. **Do not generate.**

---

## 6. Open questions for the author

1. **Film lengths.** PRODUCT_SPEC §4 says the night film is 1 to 2 min, the Dream ~1 min and the Drive ~30 s. SHOT_BIBLE v2 targets ~45 s, ~45 s and ~20 s, and its shot durations add up to less (night ~29 s, dream ~31 s). Which target holds, and are shots held longer in the edit or are more shots needed?
2. **Dropped shots.** N2 (locking the door, town at blue hour), N7 (chickadee at the kitchen window) and D5 (chickadee on her fingertip) are in the older Credit Spend Sheet but not in SHOT_BIBLE v2. Are they cut for good? If D5 is cut, the chickadee does not appear in any film.
3. **"The wrapped book" in N3.** The bible says the book on the seat is "wrapped", and also that its cover matches N1. Is it wrapped (in what?), or lying with its cover visible? The N3 prompt above shows the cover.
4. **Is the note open or folded?** The older sheet says the note's handwriting is overlaid in N6 and N8, which needs an open page. D7 shows it folded. The prompts keep it folded and blank in N6 and D7 and say only "blank" in N8. Where should the overlay sit?
5. **Footwear.** The brief and PRODUCT_SPEC say cream sneakers for the bookstore and night outfit; DECISIONS V3a (Claude's call) keeps the game model's brown slouchy boots. The night-film prompts say cream sneakers. Feet are rarely in frame, but N1 hands off from gameplay. Which is it?
6. **Cardigan cut.** The game model wears a knit wrap cardigan with a tie belt. Should the prompts say "wrap cardigan" so the films match the in-game silhouette?
7. **The cake and candle.** The docs say "a small cake" and "one candle". Any detail you want (homemade, Granny's favourite kind, a plain sponge)? Does she blow the candle out, or let it burn (the prompts let it burn, since N8 shows it low and D7 burnt out)?
8. **The leaf in D7.** Which leaf? A rhododendron leaf would tie it to Granny's flower; a tulip poplar leaf to the valley. The prompt says only "a fresh green forest leaf".
9. **The whisper in N5.** The prompts keep it silent with no clear mouthing. Should a whispered "happy birthday" be heard in the final mix (recorded voice, or none)?
10. **R2 camera.** The bible names no camera for R2. The prompt reuses the N3 back-seat camera so night and morning echo each other. Is that right, or should R2 be a new named camera in the car master?
11. **Kitchen location.** Is the kitchen Sage's own home, or Granny's old house? The docs say only "her kitchen table". The prompts say "a small warm kitchen in a house in a Smoky Mountains town".
