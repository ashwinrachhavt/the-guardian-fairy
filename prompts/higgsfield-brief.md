# Brief for Claude chat with the Higgsfield connector

Paste everything below the line into a new chat on claude.ai (or Cowork) that has the Higgsfield connector enabled. Attach `prompts/films.md` and the three AI character sheets (`pink-cardigan`, `pajamas`, `sage-green-cardigan`). Never attach a real photo of Sage.

Higgsfield's unlimited trial generations only work from Claude chat, Claude Cowork and ChatGPT. They are refused from Claude Code, where the same work costs credits (12.5 credits for one 5 s Seedance clip; the trial account holds 10).

---

You are producing short film clips for a birthday-gift game, "Sage: The Guardian Fairy", with the Higgsfield tools. The attached `films.md` holds one detailed prompt per shot. Follow these rules.

**Money**
- Use only free-trial unlimited generations: pass `use_unlim: true` on every generation. If any call is refused or would spend credits, stop and tell me. Never fall back to credits.
- First call `models_explore` with `action: "list", unlim: true` and tell me what the allowance covers and when it expires.

**Order of work**
1. Create one project called "Guardian Fairy films" and keep every result in it.
2. Stills first, with an unlimited image model that takes reference images (Nano Banana Pro or GPT Image 2.6), 16:9, 2k. Use the attached sheet for the outfit as the reference.
   - `KITCHEN_MASTER`: the empty kitchen from shot N4 (table, quilt chair, window, the old book, a small cake with one unlit candle). Every kitchen shot starts from this one image.
   - `CAR_MASTER`: the car interior from N3, from the back seat.
   - Start frames for N3, N4, N5, N6, N8, D7 and R2, each made from its master. End frames for N4 (candle lit) and N8 (room bluer).
   - Show me the stills and wait for my yes before any video.
3. Video with Seedance 2.0 (or 2.5 if the allowance covers it): 16:9, `generate_audio: false`, 5 s, 720p or the highest resolution the allowance covers. Use `start_image` and, where there is one, `end_image`. One clip per shot from the prompt in `films.md`, then up to two retries for any that fail the checks.
4. For each clip tell me the shot ID, model, settings and seed, and give me the download link.

**Checks: reject and retry a take that shows any of these**
- Granny alive in a scene, or a face, hands or body on a figure of petals. She is seen only as a still framed photograph (shot B04), and it never moves.
- Readable text anywhere, a watermark, a logo.
- Wings, sparkles, or any glow that is not soft rhododendron pink or ember gold.
- Sage different from her sheet: long curly brown hair with caramel highlights to mid-back, thin dark round glasses, the outfit for the scene.
- Extra fingers, warped glasses, tears running, talking, cuts or zooms that the prompt did not ask for.

**Shots to make:** N3, N4, N5, N6, N8, D6, D7, R2. Do not make N1, D1, D2, D3, D4 or R3: those come from the game engine. R1 is already done.

**Also useful, if the allowance allows:** a Carolina chickadee on a window sill at night (6 s, locked close-up), and the small-town street with a lit bookstore at blue hour (6 s, slow push-in, no readable signs).
