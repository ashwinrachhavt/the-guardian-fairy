# Shot Bible

One record per cinematic shot. The game's three.js world is the source of truth (DECISIONS E11). AI generators enhance shots that benefit from it. They never redesign Sage, a set, or a camera the player also sees.

## Production levels

| Level | Method | Control | Use for |
|---|---|---|---|
| 1 | In-engine, rendered from the game with the shot player | Exact | Anything the player also sees: bookstore, trailhead, river, grove, transformations, handoffs into play |
| 2 | 3D-staged (Intangible or in-engine stills), then AI image/video | High | Granny's petal figure, the kitchen candle scene |
| 3 | Reference-conditioned AI video (Flow first+last frame, or ingredients) | Moderate | Emotional close-ups (faces), car interior, hands and props |
| 4 | Text-to-video only | Low | Character-free scenic inserts (aerials) |

The closer a shot is to gameplay, the lower its level number. Faces in close-up go to Level 3, because a game character's face is its weakest asset.

## Shared foundations

- **Character master:** `public/assets/character/sage.glb` plus the outfits in `public/assets/character/outfits/`. Reference renders for AI shots come from `pnpm character-shots`. Generated shots must match its hair, glasses, silhouette and wardrobe.
- **Set master:** every playable location is a three.js scene. Anchors (named camera and actor positions) live in `content/cinematics/anchors.ts` (from P04).
- **Cinematography master:** shot records live in `content/cinematics/shots.ts` (from P04). Each record gives the camera from/to anchors, the lens, the actor, their outfit and animation, the time of day, the forest state, and the handoff.
- **Sound and grade:** films use the game's own sound library and the colour targets in DESIGN_SYSTEM §3–4. Generated audio is never used.

## Review for every shot

Each shot must pass these checks:
1. Character identity.
2. Spatial continuity.
3. Camera continuity.
4. Lighting and style.
5. Action continuity.
6. For handoffs into play only: the film's last frame and the first live frame match at the same viewport.

Review material goes in `artifacts/cinematic-reviews/<shot>/`, which is local only. It holds the first, middle and last frames, the video, the generation settings and the approval note. The author gives final approval.

## Shot records

| ID | Shot | Level | Character / outfit | Light / state | Notes |
|---|---|---|---|---|---|
| N1 | Closing the bookstore | 1 | Sage, bookstore | golden → blue hour | Same bookstore the player just walked |
| N2 | Locking up, town at blue hour | 3 | Sage, bookstore | blue hour | No readable signage |
| N3 | Night drive | 3 | Sage, bookstore | night, dashboard glow | Car interior from references |
| N4 | Cake and one candle | 2 | Sage, bookstore | warm practical + blue window | Kitchen master layout staged first |
| N5 | Candlelit whisper (close-up) | 3 | Sage, bookstore | candle | Start/end frames from N4's staging |
| N6 | Granny's book, note, pressed petals | 3 | hands only | candle | Note text overlaid by the game |
| N7 | Chickadee at the window | 4 | none | night, rain-beaded glass | |
| N8 | Asleep at the table | 3 | Sage, bookstore | candle burning low | |
| D1 | Waking on moss | 2 | Sage, pajamas | moonlit dream | Staged in the forest set, dream grade |
| D2 | Creek with no reflection | 1 | Sage, pajamas | moonlit dream | River set, hollow water state |
| D3 | Trees turning to glass | 1 | none | moonlit dream | Glass material transition |
| D4 | Granny's petal figure | 2 | Sage from behind, pajamas | moonlit dream | Never a face or hands |
| D5 | Chickadee on a fingertip | 3 | hand | moonlit | |
| D6 | Forest collapses into leaves | 2 | Sage, pajamas | dream → white | |
| D7 | Leaf on the note at dawn | 3 | none | dawn kitchen | |
| R1 | Aerial, car on a misty mountain road | 4 | none | misty morning | |
| R2 | Sage driving, book on the seat | 3 | Sage, forest | morning through trees | |
| R3 | Arrival at the trailhead → play | 1 | Sage, forest | misty morning, illusion | **First proof.** Ends exactly on the gameplay camera; control hands over with no cut |

## R3 in detail (the proof shot)

| Property | Locked value |
|---|---|
| World | Forest trailhead (P03 layout) |
| Character | Sage, forest outfit |
| Lighting | `morning`, forest state `illusion` |
| Camera | Starts beside the parked car (prop only); ends at the follow camera's resting pose behind Sage at the `trailhead` spawn |
| Action | Sage closes the car door, shoulders her bag, walks toward the trail |
| Ending | The shot player hands the camera to the follow rig; the first live frame equals the last film frame |
| Production | In-engine. AI enhancement only if it clearly adds something, and only up to the last second before the handoff |
| Acceptance | Six-point review above; author approval |

## Change log

- 2026-11-17: created from the author's world-first virtual production proposal (GPT session) and Claude's review.
