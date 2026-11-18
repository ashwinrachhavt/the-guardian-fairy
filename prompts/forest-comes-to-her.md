# Film prompts: the forest comes to her (F1 to F4)

A fourth film, about 20 s, in four 5 s shots. It plays in Meadow Hollow right after the third trial, when the forest names Sage its guardian [S9], and it hands over to the transformation the game already plays (camera circles her, her clothes weave on). The film shows the forest gathering around her. It never shows her changing: she is in her own clothes in every frame.

Written 2026-11-18 at the author's request, in the same form as the B shots. `SHOT_BIBLE.md` §4 checks apply to every take.

## What must hold in every shot

- **Place:** Meadow Hollow, a small clearing ringed by tulip poplar, hemlock and rhododendron thickets, a creek heard but not seen. Golden afternoon, sun low at about 25°, warm haze.
- **Sage:** her sage-green outfit. Attach `references/character/sage-green-cardigan.png` to every still. Never a real photo.
- **The look (author, 2026-11-18):** a storybook-ideal Smokies. The real plants of the cove, heightened: fuller blooms, richer greens, luminous light. Painterly, never cartoon and never neon.
- **Magic:** only soft rhododendron pink `#D98BB0` and ember gold `#F2C46D`. Petals and slow drifting motes of light. No sparkles, no fairy dust, no wings.
- **Not in this film:** Granny in any form, Bigfoot, the guardian's dress, any text. The forest's words are overlaid by the game.
- **Animals:** a white-tailed deer, a frog on a stone, a raven on a stump, a hummingbird. Real proportions, calm.

## Order of work

1. **Plates.** Each shot starts from a frame of our own meadow, rendered by the game, so the film and the play belong to the same place. The four plates are in `assets-src/films/stills/naming/` (`F1-plate.png` to `F4-plate.png`, captured 2026-11-18 with `scripts/film-plates.ts naming`). Each has a small dev badge in the bottom-left corner: crop it or tell the image model to ignore it. The game's meadow floor is still mostly leaf litter with sparse grass, so every STILL prompt asks for long soft grass: keep the trees, the trail and the clearing's shape from the plate, and let the still fill the ground.
2. **Keyframe stills.** Run the STILL prompt for each shot with the plate and the sage-green sheet attached (GPT Image 2.6 or Nano Banana Pro, 16:9, 2k). Approve the four stills before any video. F1 and F4 also need an end still.
3. **Video.** Seedance 2.0, image-to-video, 16:9, 5 s, 720p, audio off, standard mode, with `start_image` and, where given, `end_image`. One take per shot, then up to two retries.
4. **Deliver.** Save each approved clip as `assets-src/films/F1.mp4` to `F4.mp4`. The game picks them up on the next `pnpm films:sync`.

If the unlimited allowance is short, F2 is the one to drop: F1, F3, F4 still tell it in 15 s.

## Blocks used below

**SAGE:** Sage, a 27-year-old woman with adult proportions, about 1.65 m tall, a soft round face, fair warm skin and natural makeup. She wears thin dark round glasses. Her hair is very curly brown hair with caramel highlights, falling to the middle of her back. She wears a sage-green knit cardigan over a white t-shirt, dark straight jeans and brown leather boots.

**TAIL** (the last lines of every video prompt):

```
Start exactly on the input frame. Keep the meadow, every tree, every animal, the woman's face, long curly hair, round glasses and clothes unchanged. One continuous shot, no cuts, no zoom, no camera shake. Lips closed, no talking. Slow, quiet, natural movement. Painterly storybook realism, luminous golden light, gentle film grain. The only magical colours are soft rhododendron pink and warm ember gold. No text, no new objects, no other people, no wings, no sparkles, no neon or purple or cyan glow, no lens flares.
```

---

## F1: the meadow turns to her

Wide. She stands small in the clearing and everything living leans her way.

**STILL (start), attach F1-plate and the sage-green sheet:**

```
Cinematic film still, 16:9, 28mm lens, eye-level wide shot. Use the attached forest clearing exactly: same trees, same clearing shape, same camera position. A small meadow in a Great Smoky Mountains cove in golden late-afternoon light, ringed by tall straight tulip poplars, dark drooping hemlocks and dense rhododendron thickets heavy with pink Catawba blooms, long soft grass, ferns at the edges, warm haze between the trunks. In the middle distance, seen from behind and slightly to her left, stands Sage, a 27-year-old woman with adult proportions, thin dark round glasses, very curly brown hair with caramel highlights falling to the middle of her back, wearing a sage-green knit cardigan over a white t-shirt, dark straight jeans and brown leather boots. She is small in the frame, about one fifth of its height, arms at her sides. Around the clearing, each at a distance: a white-tailed deer grazing, a frog on a mossy stone, a raven on a stump, a hummingbird hovering by a bloom. None of them look at her yet. The air is still. Storybook-ideal and luminous but real plants and real proportions, painterly realism, gentle film grain. No text, no other people, no glow effects, no wings.
```

**STILL (end), made from the start still:**

```
The same image, same camera, same trees, same woman in the same place and clothes. Change only this: the long grass and the rhododendron branches all lean gently toward her as if a slow wind circles the clearing, the deer has lifted its head and looks at her, the raven and the frog face her, the hummingbird hangs in the air turned toward her, and a few pink rhododendron petals drift in the air around her at knee height. Nothing else changes.
```

**VIDEO (start_image = start still, end_image = end still):**

```
F1 — THE MEADOW TURNS TO HER. Five seconds, one continuous locked wide shot of the exact supplied forest clearing in golden afternoon light. Sage stands still in the middle distance, seen from behind, same sage-green cardigan, dark jeans, brown boots, long curly brown hair with caramel highlights. 0–2 seconds: a slow soft wind moves around the edge of the clearing in a circle, the long grass and the pink rhododendron branches begin to lean inward toward her. 2–4 seconds: the white-tailed deer lifts its head and looks at her, the raven on the stump and the frog on the stone turn to face her, the hummingbird turns in the air toward her. 4–5 seconds: a few pink petals drift past her at knee height and everything holds, leaning toward her. She does not move except for her hair lifting slightly. END exactly on the supplied end frame. No animal walks toward her, no animal changes size or shape, no new animals.

[TAIL]
```

---

## F2: the light comes down

No Sage in frame. The canopy opens and the light finds the clearing.

**STILL (start), attach F2-plate:**

```
Cinematic film still, 16:9, 24mm lens, low angle looking steeply up from the floor of a forest clearing into the canopy. Use the attached view exactly: same trunks, same gap of sky. Tall straight grey tulip poplar trunks and dark hemlock boughs rise on every side and close overhead, leaves backlit green-gold, a small gap of warm late-afternoon sky at the centre. Soft haze. A few rhododendron blooms at the lower edge of the frame. Storybook-ideal and luminous but real trees, painterly realism, gentle film grain. No people, no animals, no text, no glow effects.
```

**VIDEO (start_image = start still):**

```
F2 — THE LIGHT COMES DOWN. Five seconds, one continuous shot looking up into the canopy from the supplied frame, camera locked. 0–2 seconds: the highest branches sway apart slowly, as if the trees lean back, and the gap of sky widens a little. 2–4 seconds: broad soft shafts of golden light sweep down through the haze and gather toward the centre of the frame. 4–5 seconds: slow motes of ember-gold light and a few pink rhododendron petals begin to fall gently down the shafts toward the camera. The trunks never bend or stretch, no branch breaks, the trees stay the same trees.

[TAIL]
```

---

## F3: she listens

Close on her face. The one shot where we see her feel it.

**STILL (start), attach F3-plate and the sage-green sheet:**

```
Cinematic film still, 16:9, 85mm lens, eye-level medium close-up, shallow depth of field. Sage, a 27-year-old woman with adult proportions, a soft round face, fair warm skin and natural makeup, thin dark round glasses, very curly brown hair with caramel highlights falling to the middle of her back, wearing a sage-green knit cardigan over a white t-shirt. She stands in a forest clearing in golden late-afternoon light, framed from the chest up, turned three-quarters to camera, looking slightly upward and past the camera, lips closed, quiet and attentive. Warm sunlight rims her curls. Behind her, soft and out of focus: the attached clearing, tulip poplar trunks, hemlock, pink rhododendron blooms, warm haze. Two or three pink petals hang in the air between her and the camera, out of focus. Storybook-ideal and luminous, painterly realism, real skin and knit texture, gentle film grain. No text, no other people, no glow on her skin, no wings.
```

**VIDEO (start_image = start still):**

```
F3 — SHE LISTENS. Five seconds, one continuous locked medium close-up from the supplied frame. Sage keeps the exact same face, thin dark round glasses, long curly brown hair with caramel highlights and sage-green cardigan. 0–2 seconds: pink rhododendron petals and slow motes of ember-gold light drift down past her face, and the light on her cheek warms. 2–3.5 seconds: she closes her eyes and takes one slow breath, lips closed. 3.5–5 seconds: she opens her eyes and looks up, calm and sure, with the smallest closed-lip smile. Her glasses catch the gold light. No tears fall. Her hair moves only slightly. Nothing lands on her, nothing touches her, her skin does not glow, her clothes do not change.

[TAIL]
```

---

## F4: the ring

Straight down from above. Petals and light settle into a ring around her and the thickets bloom outward. The game takes over from the last frame.

**STILL (start), attach F4-plate and the sage-green sheet:**

```
Cinematic film still, 16:9, 24mm lens, directly overhead top-down view from about 18 metres above a small forest meadow in golden late-afternoon light. Use the attached overhead view exactly: same clearing shape, same thickets at the edges. Long soft grass fills the frame, with the tops of rhododendron thickets and fern clumps around the edges and long tree shadows lying across the grass from the lower left. At the exact centre stands Sage, seen from directly above: very curly brown hair with caramel highlights, the shoulders of a sage-green knit cardigan, her arms slightly out from her sides with palms open. A few pink rhododendron petals and motes of ember-gold light are scattered loosely in the air around her. Storybook-ideal and luminous, painterly realism, gentle film grain. No text, no other people, no animals, no wings.
```

**STILL (end), made from the start still:**

```
The same image, same overhead camera, same woman in the same place, pose and clothes. Change only this: the petals and the motes of ember-gold light have gathered into one soft, loose ring on the air around her, about four metres across, like a slow eddy seen from above; and the rhododendron thickets at the edges of the frame are now in full pink bloom, the blooms thickest nearest to her. Nothing else changes. The ring is made of petals and small soft lights only, not a drawn circle, not a symbol, no shapes or letters.
```

**VIDEO (start_image = start still, end_image = end still):**

```
F4 — THE RING. Five seconds, one continuous locked overhead shot from the supplied frame, looking straight down. Sage stands still at the centre, arms slightly out, palms open, same curly hair and sage-green cardigan. 0–2.5 seconds: the scattered pink petals and ember-gold motes begin to circle her slowly, clockwise, drawing inward. 2.5–4 seconds: they settle into one loose ring turning gently around her, and rhododendron blooms open along the thickets at the frame edges, spreading outward from her. 4–5 seconds: the ring holds and turns slowly, the grass inside it brighter and warmer. END exactly on the supplied end frame. She does not rise, float, spin or change clothes. The ring never becomes a solid line, a symbol or a pattern.

[TAIL]
```

---

## Reject a take if it shows

- Her clothes, hair or glasses changing, or any part of a dress, cloak or crown appearing. The change belongs to the game.
- Wings, sparkles, a halo, glowing skin, a beam on her, or any colour of magic other than pink and ember gold.
- A human shape, a face or hands in the petals or the light.
- An animal that walks up to her, speaks, glows, doubles, or changes size.
- Trees that stretch, bend like rubber or grow faces.
- Readable text, a symbol or a rune in the ring, a watermark.
- She floats, spins, cries, or opens her mouth.
- A cut, a zoom, or a camera move in a locked shot.
