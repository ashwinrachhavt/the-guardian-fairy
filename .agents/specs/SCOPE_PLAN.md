# Scope Plan: the finished game (freeze Nov 22, 2026)

Agreed with the author 2026-11-19 (grill rounds 1 and 2; decisions E20 to E24). This says what the end looks like. Where it differs from PRODUCT_SPEC, this plan and DECISIONS win.

## 1. The end state in one paragraph

Sage plays a cozy bookstore (frozen), three films (frozen or made by the author), then the forest. In the forest she **earns a power at each trial and needs it for the next chapter**: Listen after the river, ember orbs after the grove, levitation when she is transformed in the meadow. She starts missions by walking up to them, and her powers get a reaction from the world everywhere, not only at mission spots. At dawn Granny blesses her, the dedication and credits play, and then **"Keep wandering"** puts her back in the healed valley as the fairy with every power, with 20 hidden mushrooms and 20 hidden stones to find.

## 2. Principles for every mission

1. **The action is the story beat.** Mending the verse means placing its words in order; the keeper's trail can only be seen by listening.
2. **Hard means thinking, never reflexes.** No timers, no failure state, no dexterity checks.
3. **Never stuck.** Hints escalate after about 60 s and again after about 120 s: first the chickadee, then the objective line, then a glow on the answer.
4. **The newest power solves the next chapter.** Older powers stay useful.
5. **No new words from agents.** Rewards for powers and collectibles are light, bloom and sound. Any line of text the author writes, or it stays draft.

## 3. The powers

| Power | Earned | Input | What it does | Required in |
|---|---|---|---|---|
| **Listen** ("with your whole heart") | River trial | Hold Q | The world dims and goes quiet; memory traces glow ember within a radius: riddle hints on grove objects, wisp trails, keeper's tracks, hidden mushrooms. Faint and short-range before the transformation, full afterwards. | Grove, Meadow, Keeper, free roam |
| **Ember orb** | Grove trial | Click (aim with the camera) | Sends out a ball of ember light on a soft arc. Thaws a patch of glass, lights dark places, carries a voice wisp, breaks a memory jar. Anywhere: glass trees ring and colour a little, birds scatter, water sparkles. | Meadow, Keeper |
| **Levitate** | Meadow transformation | Hold Space in the air | She rises to about 4 m, hovers, and glides down slowly. Petals and embers under her feet, no wings. The mist wall still blocks. About 8 m after dawn, never above the canopy. | Keeper (rise up the falls to the den), free roam |

Only rhodo-400 pink and ember-300 gold, as the design system requires. Reduced motion: short fades instead of swirls.

## 4. Chapter by chapter

| Chapter | Mission (in the world) | Uses | State today |
|---|---|---|---|
| Arrival | The chickadee leads; two small joys; the Hollowing is revealed at the water's edge | — | Built (E18) |
| 1 River, *Listening* | Carry five word-stones to the stepping stones **in verse order** (each shows its word in her hand), kneel, write the memory. **Earns Listen.** | Carry | Built, but any order: fix it |
| 2 Grove, *Knowing* | Each glass tree asks its riddle; Listen shows faint traces on the forest floor; she brings the right object (feather, acorn, frond, stone, bloom); the page thaws the trees. **Earns the orb.** | Listen, carry | Objects built, not wired; riddle cards still in |
| 3 Meadow, *Naming* | Animals with swapped voices. Listen shows where each wisp belongs; she sends the wisp to its animal with an orb. All four put right → film F1 to F4 → transformation. **Earns levitation.** | Listen, orb | Puzzle built with carrying; switch to orbs |
| 4 Keeper | The tracks only show with Listen, and one trail is false. Dark stretches lit with orbs. The den sits above the falls: she levitates up. Inside, she breaks the jars open with orbs after writing to him. | All three | Tracking and den built; add the powers |
| Dawn | Granny as a spirit of light, the hidden memory, the dedication, the credits | — | Built |
| Free roam | "Keep wandering": the healed valley, no mist, all powers. 20 mushrooms (they glow under Listen; all 20 bloom into a fairy ring at the sitting rock). 20 stones (some only reachable by levitating; all 20 found make a cairn at the skipping pool that lights up). Counts on the map. | All three | New |

## 5. Movement model (the physics redo)

A movement-state model inside `Player`: `grounded | jumping | falling | levitating | gliding`, as a discriminated union with an exhaustive switch. It keeps the existing colliders, the standable rocks, logs and stumps, and the trunks and thickets that block her at any height. Levitating never takes her over a mist wall or out of the valley. The author's notes on how walking and jumping feel are fixed in the same pass.

## 6. Polish (always in scope)

- The first minute in the forest: arrival light, the trailhead floor, the chickadee.
- The book held at its real size (`HELD_SCALE`).
- The weak spots in the handoff: periwinkle staying pink in the Hollow, oversized flowers.
- Headed fps on the author's Mac in Chrome and Safari, plus the low tier.
- Every power and every collectible: a sound, a light and a reduced-motion version.

## 7. MoSCoW and cut order

**Must:** Listen, the orb in missions, levitating to the den, the grove wired with objects, the river in order, no screen cards left, the playthrough passing on foot, first-minute polish.
**Should:** free roam with 20 mushrooms and 20 stones; orb reactions everywhere.
**Could:** the 8 m ceiling after dawn; a false trail in Chapter 4.
**Won't (this gift):** flight above the canopy, combat, an inventory screen, new text by agents, Bigfoot as a 3D model.

**If behind, cut from the top:**
1. The 20 stones (the mushrooms stay)
2. Orb reactions outside missions
3. The raised ceiling after dawn
4. The false trail

**Never cut:** the river memory, the transformation, the den offering, Granny at dawn, the dedication, Listen, levitating to the den.

## 8. Build order and helpers (up to 3 at once, each reviewed with screenshots)

| Day | Helper A | Helper B | Helper C |
|---|---|---|---|
| Nov 19 | Movement-state model + levitate (`engine/player/`) | Listen + orb as engine effects with a `powers` slice in the story reducer (`POWER_EARNED`) | Grove wired with objects (E17) + river in order |
| Nov 20 | Chapters 3 and 4 rewired to the powers | Free roam: "Keep wandering", mushrooms, stones, map counts | Hints that escalate; orb reactions everywhere |
| Nov 21 | Polish list (§6) | Full on-foot playthrough + Safari + low tier | Critic pass, then fix the top gaps |
| Nov 22 | Freeze: the author plays start to finish; production only with the author's yes | | |

Every helper writes its exit criteria before it starts, runs `pnpm check`, and returns before and after shots. The story state stays in the reducer (powers, collectibles), with save migration and tests.

## 9. Open for the author

- A line at the fairy ring or the cairn? (The author's words, or none.)
- Names for the powers on screen ("Listen" is canon; "ember orb" and "levitate" are working names).
- Notes on how walking and jumping feel now (for §5).
