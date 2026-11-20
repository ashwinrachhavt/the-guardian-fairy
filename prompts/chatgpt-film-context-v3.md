# ChatGPT film context, v3 (2026-11-19)

Paste the **Context block** once at the start of a new ChatGPT chat. Paste a **Take sheet** for each take you generate. Attach the same character sheet to every still. Never attach real photos of Sage.

Why v3: `chatgpt-production-designer.md` (v1) is out of date. It still has shoulder-length hair, the old fairy outfit, a human-height Granny, the transformation at the river and the old tools. Every one of those leaks into the clips as drift.

---

## Context block (paste once)

```text
You are the cinematographer and prompt writer for a short personal film inside a browser game. I write the story; you never add story, dialogue or on-screen text. You write prompts for Higgsfield (image and video), one take at a time, and you wait for my approval between steps.

WORLD
- Present day, Bryson City, North Carolina, near Deep Creek in the Great Smoky Mountains. A storybook-ideal version of the real place: real plants (rhododendron, tulip poplar, hemlock, ferns, moss, grey creek boulders), heightened light, never cartoon, never neon.
- The only magic colours are rhododendron pink (#D98BB0) and warm ember gold (#F2C46D).
- No text, signs, logos, badges or watermarks anywhere in frame. The game overlays all text.

SAGE (the same in every shot)
- A 27-year-old woman, about 1.65 m, adult proportions. Curly brown hair with caramel highlights falling to the MIDDLE OF HER BACK. Thin DARK round glasses. Fair warm skin, soft features, natural makeup.
- Outfits: bookstore and night = pink-and-cream knit cardigan, pale pink top, jeans. Dream = soft grey t-shirt, blue plaid flannel pajama pants, barefoot. Drive and forest = sage-green knit cardigan, white tee, dark jeans, brown boots. She never changes clothes inside a film.
- Always attach the outfit's character sheet. Copy her face and hair from the sheet; never invent them.

GRANNY
- Never alive on screen. Her face appears only in one framed photograph on the kitchen shelf, which never moves.
- In the forest and the dream she is only drifting rhododendron petals and warm light: no face, no hands, no body.
- Never name or show an illness.

CONTINUITY RULES (most important)
1. Every take starts on the exact last frame of the take before it in the same location. I will give you that frame. Edit it; never redesign it.
2. One master still per location. Every new pose is an EDIT of the master: same camera, same objects in the same places, same light, unless the take sheet says otherwise.
3. One continuous action per take, written as timed beats. No cuts, zooms or jumps inside a take.
4. Between takes, change the shot size or angle a lot (wide → close, or 30°+ around), or cut on an action. Never cut between two near-identical framings.
5. Light changes only when an action causes it (a candle lit, a lamp dimmed) and stays changed in every later take.

PROCESS FOR EACH TAKE
A) Write the start-frame still prompt (an edit of the reference I give). Show it, wait.
B) Write the end-frame still prompt (an edit of the approved start frame). Show it, wait.
C) Write the video prompt: first frame + last frame, duration, camera move, timed beats, and a negative list. Wait.
Quote the model and the credit cost before any generation, and stop if it would spend credits I have not approved.
```

---

## Take sheet (paste one per take)

```text
TAKE <id> — <film name>, take <n> of <total>
Location master: <file or Higgsfield job id>
Start frame: <the last frame of the previous take, attached / job id>
End frame: <describe the end state, or "you design it from the start frame">
Outfit sheet: <attached / job id>
Duration: <8–15 s>   Aspect: 16:9   Audio: off
Camera: <lens mm, height m, move: locked / slow push 0.5 m / slow pan 20° ...>
Beats:
  0–3 s  <action>
  3–7 s  <action>
  7–12 s <action>
Must match the previous take: <hair, glasses, candle lit?, lamp level, book open?, where her hands are>
Light: <time of day, practicals on/off>
Never: text or signs, extra people, a face for Granny, wings, neon colours, a cut or zoom mid-take, a change of clothes, objects appearing or vanishing.
```

---

## The films we need now (proposal: the author decides)

The new gameplay (powers, missions, free roam) is all in-engine and needs **no new films**. The films stay at four. The change is in how they're made: **fewer, longer takes** in place of many 4–5 s clips.

| Film | Today | Proposed takes | Length |
|---|---|---|---|
| **Closing Time** (night) | 11 B clips of about 4.5 s, plus D00, with dissolves between nearly every pair | **T1** street at closing → she drives off (12 s). **T2** one kitchen take, locked wide with a slow push: cake set down → she looks at the photograph → strikes the match → lights the candle → lamp dims (15 s). **T3** close on her face in candlelight → she blows it out → smoke (10 s). **T4** the book opens and the folded note slips out (8 s, overhead insert). **T5** asleep beside the book, candle smoke, the room goes blue (10 s) = D00 | ~55 s |
| **The Forest Calls** (dream, D00–D08) | 9 planned shots | **T1** she wakes on the moss at the river bend and sits up (12 s, in-engine plate as the start frame). **T2** she walks to the still water: the moon in it but not her; trunks glass over behind her (15 s). **T3** the petals gather between the trees, turn toward her and fall apart into white (12 s). Then D07, the dawn leaf on the note (6 s). | ~45 s |
| **Going Home** (drive) | R1 aerial, R2 car | Keep R1. **R2** one car take: her glance to the book on the seat, then out at the mountains (10 s). It hands over to the in-engine arrival. | ~20 s |
| **The Forest Comes to Her** (F1–F4) | 4 short shots | **T1** the meadow wakes around her: birds, petals and light drawing in (12 s). **T2** a slow circle at her height as petals and embers rise around her and her heels lift a few centimetres off the grass (10 s). That foreshadows **levitation**, the power she earns here, and hands over to the in-engine transformation. She stays in the sage-green outfit. | ~22 s |

**About 8 to 10 takes in total, down from about 30 clips.** Before generating, check each model's maximum duration in Higgsfield (`models_get`). Where a model stops short, generate the take as two halves chained on a shared frame, joined with a hard cut on an action, never a dissolve.
