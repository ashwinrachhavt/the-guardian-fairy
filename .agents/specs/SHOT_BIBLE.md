# Shot Bible (v2, 2026-11-17)

Every film shot, with its approved references, reproducible camera and continuity checks. The game's three.js world is the source of truth (DECISIONS E11, E14). Generators add motion and finish; they never design Sage, a set, or a camera the player also sees.

**The rule (author, 2026-11-17):** every cinematic has an approved visual reference and a reproducible camera setup. The films and the gameplay must belong to the exact same world.

## 1. Where each kind of reference comes from

| Subject | Master (the only allowed source) | How it is made | Never |
|---|---|---|---|
| Game locations (bookstore, trailhead, creek, glass grove, falls) | Three.js renders from this repo | `pnpm capture-shot <id>` (Level 1 records in `content/cinematics/shots.ts`) or a debug `cameraPose` still | Generate a location the player walks through |
| Sage | Character sheets in `references/character/` plus in-engine renders (`pnpm character-shots`) | Attach the sheet for the outfit to every generation | A prompt-only Sage; a real photo |
| Kitchen (night film) | One approved **kitchen master** staged in Intangible | Built in Intangible's Build mode (free), cameras saved by name, 1K stills | Re-describing the kitchen per shot |
| Car interior (drive) | One approved **car master** still | Intangible stage or one approved image | A new car per clip |
| Granny, in the forest and the dream | Petals and ember light only, from the in-engine `grannyAppear` figure | In-engine plate, optionally restyled | A face, hands or body |
| Granny, as she was | A still photograph only: the framed portrait in the kitchen (author's film shot B04, 2026-11-17). It never moves or comes to life. Her look follows the author's Granny sheet (grey-streaked curls, wire glasses, green embroidered cardigan, book locket) | Generated with the Granny sheet as the reference | Granny alive in a scene; a moving or speaking portrait |

**Outfit sheets:**

| Outfit | Sheet | Status |
|---|---|---|
| Sage-green (drive, forest) | `references/character/sage-green-cardigan.png` | have |
| Pajamas (dream) | `references/character/pajamas.png` | have |
| Pink cardigan (bookstore, night film) | `references/character/pink-cardigan.png` | **to make** (author) |

## 2. Production levels

| Level | Method | Camera control | Use for |
|---|---|---|---|
| 1 | In-engine, rendered by the shot player | Exact, in code | Anything the player sees in play |
| 1+ | In-engine plate, then **video-to-video** restyle (Luma Ray 3.14 "Adhere" or Seedance 2.0 v2v) | Exact: the plate's camera is kept | Dream shots in our forest that need a dream finish |
| 2 | Intangible stage → approved 1K stills → image-to-video with **first and last frame** | Saved named camera in the stage | Kitchen, car |
| 3 | Approved still → image-to-video (Canva, Flow) | Start frame only | Hands and props inserts |
| 4 | Text-to-video | None | Scenic only (R1 is done) |

**How a camera is made reproducible:**
- Level 1 and 1+: the shot record in `content/cinematics/shots.ts` (anchor positions, lens, duration). Re-rendering gives the same frames.
- Level 2: the Intangible scene is saved as `sage-kitchen` or `sage-car`. Each camera is named after its shot (`N4-wide`). Its lens (mm), height (m) and move are written in the shot record below, with a screenshot of the camera setup in `artifacts/cinematic-reviews/<shot>/camera.png`.
- Every generation's model, settings, seed (if shown) and prompt go in `artifacts/cinematic-reviews/<shot>/settings.md`.

## 3. Approval gates (no video credits before gate 2)

1. **Stage:** the set and cameras are built (in-engine or in Intangible, free). Claude or the author screenshots each camera.
2. **Still:** a 1K still per shot, and a last-frame still where the shot moves. **The author approves the composition.**
3. **Motion:** one video generation from the approved first and last frames. A cheap tier first (Seedance 2.0 Mini 720p or Veo 3.1 Fast) as a motion test, then the final tier.
4. **Review:** the continuity checks below, then the author's approval. Approved files go to `assets-src/films/<shot>.mp4`.

## 4. Continuity checks (every shot)

1. **Sage:** same curls (mid-back, caramel), thin dark round glasses, outfit for the scene, adult proportions.
2. **Set:** matches its master (furniture, window, props) with nothing new.
3. **Camera:** matches the record's lens, height and move. No unplanned cuts or zooms.
4. **Light:** matches the time of day in DESIGN_SYSTEM §3 and the shot's preset.
5. **Action:** begins where the previous shot ended (hand positions, book open or closed, candle lit or out).
6. **Magic colour:** only rhododendron pink and ember gold.
7. **Text:** no readable text in the frame. The game overlays the note's handwriting.
8. **Handoffs into play:** the last frame equals the first live frame at the same viewport.

## 5. Shot records

Durations are targets. Lens is the full-frame equivalent focal length. Tools: **I** = Intangible, **C** = Canva, **F** = Google Flow (retries, precise first/last frames), **E** = in-engine.

### Night film, "Closing Time" (~45 s)

| ID | Shot | Lvl | Tool | Start → end frame | Camera | Sage / outfit | Light | Continuity notes |
|---|---|---|---|---|---|---|---|---|
| N1 | Granny's book in her hands at the donation box; she straightens, still | 1 | E | Last gameplay frame (`08-grannys-book` framing) → medium on her hands and the book | 35 mm, 1.3 m, slow push-in, 5 s | Sage, pink | `shopDusk`, counter lamp on | Same book cover as the game (gilt border, pressed bloom) |
| N3 | Night drive, the wrapped book on the passenger seat | 2 | I stage → C/F video | Car master `N3-seat` → same, lights sliding across | 28 mm from the back seat, right shoulder, locked off, 5 s | Sage, pink, from behind | Night, dashboard glow | Book cover matches N1; no readable signs |
| N4 | Kitchen wide: she sets the small cake by the book and lights one candle | 2 | I | Kitchen master `N4-wide` first frame → candle lit, last frame | 35 mm, 1.4 m, slow dolly in 0.5 m, 5 s | Sage, pink | Warm candle and blue window | Cake, book, quilt chair as in the master |
| N5 | Close: candlelight on her face; a whispered happy birthday | 2 | I | `N5-close` first → last | 85 mm, eye level, locked off, 4 s | Sage, pink | Candle only | Glasses catch the flame; eyes glisten, no tears falling |
| N6 | Hands open the book; the folded note slips out; pressed petals | 3 | C (F retry) | `N6-hands` still (made in the I kitchen) → note on the table | 50 mm overhead, locked off, 5 s | Hands, pink cuffs | Candle | Note is blank (text overlaid); same cover |
| N8 | Asleep at the table beside the note; the candle burns low | 2 | C (F retry) | `N8-asleep` still → same with the room bluer | 35 mm, slow pull-back, 5 s | Sage, pink | Candle low → blue | Candle height lower than N5 |

### Dream film, "The Forest Calls" (~45 s)

The dream takes place in **our** valley at night, graded as a dream. Every plate is an in-engine render of the same places she will walk the next morning.

| ID | Shot | Lvl | Tool | Start → end frame | Camera | Sage / outfit | Light | Continuity notes |
|---|---|---|---|---|---|---|---|---|
| D1 | She opens her eyes on moss by the creek | 1+ | E plate → I v2v | Engine plate at the river bend, top-down → slow rotation, 5 s | 24 mm overhead, 2.2 m, 20° rotation | Sage, pajamas | Moonlit dream (`night`, `hollow` 0) | Same boulders and ferns as River Bend |
| D2 | The creek holds the moon but not her | 1 | E | `?spot=river-bend` dream grade, still water | 35 mm low over the water, slow push, 6 s | Sage, pajamas | Moonlit | Uses the game's still-water state |
| D3 | Tree trunks turning to glass from the roots up | 1 | E | Glass grove, `glass` 0 → 1 | 28 mm, slow tilt up, 6 s | none | Moonlit | The game's glass material, exactly |
| D4 | Granny's petal figure between the trees; she turns and dissolves | 1+ | E plate → I v2v (optional) | `grannyAppear` in the grove | 50 mm behind Sage's shoulder, slow drift in, 6 s | Sage from behind, pajamas | Moonlit, ember inside the petals | No face or hands, ever; pink and ember only |
| D6 | The forest collapses into falling leaves and petals; white | 1+ | E plate → I i2v (end frame white) | D4's last frame → pure white | 35 mm, locked off, 4 s | Sage, pajamas | Moonlit → white | Petals pink, leaves real Smokies species |
| D7 | Dawn kitchen: a fresh leaf on the folded note | 3 | C | Kitchen master `D7-note` still → light rises | 50 mm, locked off, 4 s | none | Dawn through the window | Same table, book, burnt-out candle |

### Drive, "Going Home" (~20 s)

| ID | Shot | Lvl | Tool | Notes |
|---|---|---|---|---|
| R1 | Aerial, misty mountain road | 4 | F | **Done** (author, Flow). Check it against §4 checks 4 and 7. |
| R2 | Inside the car, she glances at the book on the seat | 2 | I stage → C/F | Same car master as N3; sage-green outfit; morning light |
| R3 | Arrival at the trailhead → play | 1 | E | Built. Ends on the gameplay camera with no cut |

### In-game (no generator, for the record)

Bigfoot's den reveal, the reconciliation and the release are directed and rendered in-engine with the game's own Bigfoot (author, 2026-11-17). They are authored camera moves (`EngineApi.regard` and shot records), not films.

## 6. Intangible budget (550 credits)

Exact per-model prices appear only on Studio's generate button. The author reads them before any spend (see §7). Planning estimates from Intangible's pack sizes: a 1K still costs about 6 credits, and video about 12.5 credits per second.

| Use | Shots | Estimate |
|---|---|---|
| Stills for gate 2 (kitchen, car, dream finishes), about 15 | N3, N4, N5, N6, N8, D7, R2 start/end frames | ~90 |
| Motion tests at a cheap tier | 3 × 4 s | ~75 |
| Final video | N4 5 s, N5 4 s, D1 5 s, D6 4 s | ~225 |
| Optional | D4 restyle, 6 s | ~75 |
| **Reserve** | — | **~80** |
| **Total** | | **~545** |

Canva (Education) and Flow get N3, N6, N8, D7 and R2 from Intangible's approved stills, so the expensive renders stay with Intangible. Canva's allowance is unconfirmed; the author is checking it.

## 7. What to read off Intangible's generate button before spending

For each, the credits shown at **1080p, 5 s, audio off** (and 720p if offered):
- Seedance 2.0 (US), image-to-video with first and last frame
- Seedance 2.0 Mini, 720p (motion tests)
- Veo 3.1 Fast and Veo 3.1, first and last frame
- Kling o3 Pro, image-to-video with references
- Luma Ray 3.14, video-to-video (for the D1 and D4 plates)
- Omni Flash, image-to-video with end frame
- Direct Render (the flat fee)
- One 1K still with Nano Banana Pro, and with GPT Image 2.5 Sunburst

## Change log

- 2026-11-17: v1 from the author's world-first proposal.
- 2026-11-17: v2. Intangible for the Dream and the kitchen; Bigfoot in-engine only; Dream plates rendered from our valley; approval gates; continuity checks per shot; budget and the price checklist.
