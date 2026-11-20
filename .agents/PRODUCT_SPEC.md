# Product Spec — Sage: The Guardian Fairy (v2.0)

> A girl inherits the responsibility of remembering a world that is forgetting itself.

**Owner:** the author. **Status:** approved 2026-11-16. **Ship:** freeze Nov 22, gift Nov 24, 2026.
**Changed 2026-11-18, not yet folded into the sections below (DECISIONS E16 to E19, V1a win where they differ):** forest play comes first and the opening is frozen as it is; the Dream film is made by the author with ChatGPT (shots D00 to D08); the river and grove trials become world missions with carried objects, not screen cards; the arrival is about two minutes before the Hollowing is revealed and each level opens as a moment; a fourth film plays in the meadow before the transformation; the look is a storybook-ideal Smokies.

Core document, loaded every session. Decision IDs in brackets (e.g. [S5]) point to `specs/DECISIONS.md`, the source of truth when anything here is unclear.

---

## 1. What we are making

A birthday gift for Sage, who grew up in Bryson City near Deep Creek. It is a 25–35 minute browser game. A short cozy bookstore scene and three short films lead into an explorable Smokies creek valley. That valley is suffering **the Hollowing**: water has forgotten how to flow, trees are turning to glass, and animals have forgotten their own voices. Sage heals it chapter by chapter, partly with memories the real Sage writes herself. Then she finds the creature who caused it.

The author writes a separate ~5,000-word short story, delivered alongside the game. The game does not contain the story [G3].

**Who plays it:** one person, Sage, on her Mac. She may replay it on an older Windows laptop [G4]. She is not a gamer and is a thoughtful reader. She has to understand the controls in under a minute and should never get stuck for long.

**What success looks like:**
1. She recognizes her home in the forest.
2. She laughs at the animals.
3. She cries at the river or the dawn.
4. She never sees a broken moment.
5. She keeps what she wrote.

## 2. Experience principles

1. **Small and finished beats big and rough.** Every space the player can reach looks deliberate.
2. **It feels like a console game.** That feeling comes from camera, light, sound and pacing, not from map size [G5].
3. **Her words matter.** When she writes, the world visibly responds with her own words.
4. **Never stuck.** The chickadee guides, hints escalate gently, and nothing can softlock.
5. **Tender, not tragic.** Granny's illness is never named. The tone is wonder first and grief second, with comfort at the end [S2].
6. **Never broken.** Every AI call and network call has a fallback. Every asset has a loading state.

## 3. The story the game tells (canon summary)

- **Sage (27)** works in a bookstore. Her grandmother, who loved the forest and introduced her to reading, vanished in old age with her mind fragmenting. People lost to the forest become part of its consciousness [S1–S3].
- Long ago, **Bigfoot** kept the forest's memories. In the logging era he trusted the timber men and showed them the old paths, and they used those paths to cut the forest down. Hurt, he began hoarding memories to keep them safe. Hoarded memories die, and the forest began to forget: **the Hollowing** [S5].
- **Granny gave herself to the forest** to hold what remained together. That woke the forest for a brief moment, long enough to reach Sage in a dream on Granny's birthday, which is also the anniversary of her disappearance [S6, S7].
- Sage enters the forest. Its first beauty is an illusion, and behind it everything is fading. She heals the river, and with it she **becomes a forest fairy** [S9]. She thaws the glass trees by finding Granny's note pages, which tell the folk tale of the keeper who was betrayed [S13]. She gives the animals back their voices. At dusk she tracks Bigfoot to his den, full of memories held in glass, and offers him a memory instead of a fight. He lets them go [S10].
- At dawn, Granny appears as rhododendron petals and light, and blesses her. Sage keeps her memories but now shares them with the forest. She is its guardian [S11, S14].

**Motifs:**
- the Catawba rhododendron, which blooms at every healing
- the phrase *"Listen with your whole heart"*
- the Carolina chickadee and its *fee-bee* song [S12]

**Boundaries:**
- No Cherokee names or lore [S15].
- Granny is seen as she was only in **a photograph** (the framed portrait in the kitchen film) [S14]. As a presence in the forest she has no face: she is petals and light.
- The illness is never named.

## 4. Experience flow

| # | Segment | Format | Length | Purpose |
|---|---|---|---|---|
| 0 | Title | Animated title over a live in-engine forest shot | — | First impression, quality signal |
| 1 | **The Bookstore** | Playable 3D | ~2 min | Teach controls; show who Sage is; find Granny's book |
| 2 | Closing time, the way home, Granny's birthday | Video | 1–2 min | Grief, love, the note |
| 3 | The Dream | Video | ~1 min | The forest calls; Granny as petals |
| 4 | The Drive | Video | ~30 s | Transition home to the mountains |
| 5 | **The Forest**: four chapters | Playable 3D, one continuous valley | 20–30 min | The Hollowing and its healing |
| 6 | Dawn | Playable epilogue → hidden memory → dedication → credits | ~3 min | Blessing, payoff |

Videos are skippable after the first viewing and replayable from the menu.

## 5. Segment specs

### 5.1 The Bookstore (playable)

- **Space:** a small, warm, independent bookstore at closing time, in golden-hour light through the windows. It has tall wooden shelves, a reading nook, a counter with a donation box, a "Staff Pick: Sage" display and a window looking onto a small-town street.
- **Books:** the shelves are mostly Jane Austen's six novels. *The Wildwood Whispers* by Willa Reece is face-out on the staff-pick display [E2]. Spines may show real titles; covers stay generic.
- **Loop:**
  1. Walk around.
  2. Shelve three returned books (each prompts a one-line thought from Sage).
  3. Notice the chickadee at the window.
  4. Open the donation box.
  5. Recognize Granny's book.
  6. Pick it up, which fades into the night film.
- **Controls taught:** move, look, interact (E), jump (Space). Jumping is a hop: trunks and thickets stay walls at any height, so it never lifts Sage over a gate, but rocks, logs and stumps are solid and she can jump up onto them (author, 2026-11-17, evening).
- **Outfit:** pink-and-cream knit cardigan, pale pink top, jeans, cream sneakers [V3].

### 5.2 Films (video)

Generated with free credits and played full-screen with letterboxing, subtitles where needed, and a skip control. On-screen text, such as the note's handwriting, is overlaid by the game, never generated inside the video. Shot list and prompts: `specs/CREDIT_SPEND_SHEET.md`.

### 5.3 The Forest: the valley

- **Map:** one authored creek valley, about 250 × 350 m playable. A creek runs from a waterfall at the head of the valley down past four sites:
  - **River Bend** (Chapter 1), near the entrance trail.
  - **Glass Grove** (Chapter 2), on a hemlock slope.
  - **Meadow Hollow** (Chapter 3), a small clearing.
  - **The Falls and the Den** (Chapter 4), at the valley head.

  Trails connect the sites, and side spots hold small secrets: a sitting rock, a skipping-stone pool, a rhododendron tunnel, a lookout.
- **Soft gating:** the story opens areas in order through fallen logs, deep water, thickets that part, and the chickadee leading the way. There are no invisible walls in the middle of open ground. The valley edges are steep slopes and dense rhododendron.
- **Free verbs** (Michi-Neko-style "small joys"): sit, skip stones at the pool, open the journal, whistle for the chickadee. None of these are required.
- **HUD:** minimal. A place name fades in when entering a site, interaction prompts appear only near targets, and there's a subtle top compass with a chickadee marker. Esc pauses. **M opens the valley map** (author, 2026-11-17): the whole valley drawn from the world's own layout, places named as the story reaches them, the rest under mist, healed ground in colour. Choosing a place she has reached takes her there.

### 5.4 Chapter 1: The River Bend (morning mist → overcast)

1. Sage walks in. The forest is beautiful, almost too beautiful, and that is the **illusion** [E5].
2. Approaching the creek, the illusion flickers. The water is still and glassy, makes no sound, and shows no reflection of her. The light drains to grey overcast. **The Hollowing is revealed.**
3. Interacting at the bank opens **the Journal**. The forest asks, in AI text with a fallback: *"The river has forgotten its song. Perhaps you could remind it of something it once knew."* She picks a sense (*the sound of water*, *being carried somewhere*, *a warm moment beside a river*) and **writes a memory** (free text, optional; a prepared Sage memory is used if she skips). The journal shows *"Your memories will be kept."*
4. Her **actual words lift off the page** as light, drift down and dissolve into the riverbed. Flow starts upstream and travels down. Sound returns layer by layer, rhododendrons bloom along the bank, and the forest replies in 1–3 sentences (AI with a fallback).
5. The chickadee arrives and the story's guide is now active. **The first of the forest's three trials is passed** [S9]: before she could offer her memory she had to mend the river's verse (set its lost words back in order). A bud opens on the HUD for each trial passed.

### 5.5 Chapter 2: The Glass Grove (overcast → breaking light)

1. Hemlocks and poplars here are turning to glass: refractive, pale and ringing faintly.
2. **Five note pages** from Granny's book are scattered through the grove, under roots, on a stump and in a hollow log. The chickadee hints at them.
3. Each page found **thaws the nearest trees** (glass → bark and leaves, a ripple of color) and shows a page of **Granny's folk tale** about the keeper who trusted the timber men. The author writes this text [B4].
4. Each glass tree asks **a riddle** before it gives up its page (the second trial). With all five pages found, the sun breaks through and the grove is restored. The player now knows who the keeper was.

### 5.6 Chapter 3: Meadow Hollow (golden afternoon)

1. Four animals sit around the clearing with **swapped voices** [E6, E7]:
   - the deer croaks
   - the frog caws
   - the raven hums
   - the hummingbird bellows (deer call)
2. Interacting with an animal plays the voice it has now. Voice wisps float in the air. The player picks up a wisp and carries it to the animal it belongs to. Each correct match brings a short happy animation and that animal's real call.
3. Wrong matches get a funny confused reaction with no penalty. After two misses a gentle hint highlights the right animal.
4. When all four are restored (the third trial), the meadow fills with sound and the light turns golden. The forest names her the one, and **she transforms on screen**: the camera circles her, petals and embers rise, and the guardian's clothes weave onto her piece by piece [S9].

### 5.7 Chapter 4: The Keeper (dusk → night)

1. The sun sets and fireflies come out. Sage carries a soft lantern.
2. **Tracking:** large footprints in mud, broken branches, tufts of hair on bark, and distant knocks and calls. The lantern brightens near the next clue. There are 6–8 clues along a route up to the falls.
3. **The den** behind the waterfall is a cave lit by hundreds of memories in glass jars and shards, each glowing faintly, with stolen sounds murmuring inside. Bigfoot sits hunched and huge, and turns. He does not attack.
4. The Journal opens with the prompt: *"He has forgotten that he was ever loved. Tell him about someone who loved you, even when they forgot."* [E8]. She writes. The forest, through AI with a fallback, weaves her words into what it says to him.
5. Her words drift to him. He opens his hands. The jars open, and memories stream out of the cave and into the night valley as rivers of light. Color floods back.

### 5.8 Dawn (epilogue)

1. Sage walks out to the creek at sunrise. The whole valley is healed and singing.
2. Petals gather, and **Granny rises over the water as a vast forest spirit of light**, many times Sage's height [S14]. Her words appear as text, written by the author. She blesses Sage.
3. The chickadee lands on Sage's hand.
4. The river returns a **hidden memory written by the author** [E10]. It writes itself onto the journal page, then turns into the **dedication**.
5. Credits roll over the dawn valley, with the Granny motif played in full.

## 6. Journal and AI

- The Journal is an HTML overlay styled as an old cloth-bound book (see DESIGN_SYSTEM). Writing is optional at the river. At the den the field is required but has a "help me begin" suggestion.
- **AI call sites:**
  - the river reply
  - the den reply
  - ambient whispers (at most one every 90 s, only while idle)
  - hint lines
- **Every call site:**
  - has a server route, a 3 s timeout and an author-approved fallback line
  - output limited to 1–3 sentences
  - persona from `specs/AI_FOREST_VOICE.md` [D1–D4]
- **Never AI:** Granny's note, the folk tale, Granny's dawn words, the hidden memory, the dedication, chapter beats.
- **Keepsake:** each written memory and its reply is posted to one Supabase table [D5] and kept locally too. "Your memories" in the menu reads the local copy.

## 7. Scope

**In:**
- the bookstore
- 3 films
- the valley with 4 chapters and dawn
- the journal
- the AI forest voice
- the keepsake table
- the menu (Continue/New, Settings, Your memories, Dedication, Credits)
- quality tiers
- save/continue at chapter checkpoints
- subtitles and captions
- the reduced-motion option
- the credits screen

**Out:**
- phones
- combat
- open-ended crafting or inventory
- multiplayer
- accounts
- runtime asset generation
- the full story text in-game
- swimming
- weather beyond mist and night

**Cut order if behind (cut from the top):**
1. Ambient AI whispers
2. Skip-stones and other free verbs
3. The night film shortened to ~45 s
4. Chapter 4 tracking reduced to 4 clues
5. The bookstore reduced to "find the book" only
6. Glass Grove pages reduced from 5 to 3

**Never cut:**
- the river memory
- the transformation
- the den offering
- Granny at dawn
- the dedication

## 8. Acceptance (release gate, Nov 22)

1. A full playthrough with no softlock, on her Mac in Chrome **and** Safari, and on a Windows laptop with an integrated GPU (low tier).
2. Frame rate:
   - High tier: 60 fps in normal play on the Mac.
   - Low tier: at least 30 fps on Windows.
3. First interactive frame in under 10 s on home broadband.
4. AI is disabled (bad key or offline) → every beat still works with the fallback lines.
5. Supabase is down → the memory is still accepted locally, and the error is invisible to the player.
6. Reload at any point → resumes at the last chapter checkpoint.
7. No placeholder text marked `DRAFT` remains in the build.
8. The credits list every third-party asset.
9. The critic agent's final round finds no gap rated "would a viewer notice in the first minute".
10. The author has played it start to finish and signed off.
