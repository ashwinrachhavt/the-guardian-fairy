# Running the film shots from ChatGPT (Higgsfield unlimited trial)

The unlimited trial works in ChatGPT and ends Nov 20, 2026, 5:43 PM Pacific. The start frames below already sit in the Higgsfield account, so ChatGPT can use them by id with nothing to upload.

## 1. Paste this first

```text
Use the Higgsfield connector for everything below. Rules for the whole chat:
- Pay only with my unlimited trial: pass use_unlim: true on every generation. If a call is refused or would spend credits, stop and tell me. Never fall back to credits.
- Model seedance_2_0, mode std, 16:9, generate_audio false, duration 5, and the highest resolution the unlimited allowance covers (check with models_explore; say which you used).
- Each shot gives a start frame as a Higgsfield job id. Pass it in medias with role start_image. Do not regenerate the stills.
- One generation per shot. Show me the result, then wait. I will say "keep", or "retry" with a note.
- For every result tell me: shot id, job id, resolution, and the download link.
- Reject a take yourself and retry once if it shows readable text, a cut, a zoom, her lips moving as if speaking, tears running, extra fingers, or any new object that was not in the start frame.

Every prompt ends with this block, add it yourself:
"Start exactly on the input frame. Keep the room, every object, the woman's face, long curly hair, round glasses and clothes unchanged. One continuous shot, no cuts, no zoom, no camera shake. Lips closed, no talking. Slow, quiet, natural movement, natural hands. Painterly realism, gentle film grain. No text, no new objects, no other people."

Reply "ready" and tell me what my unlimited allowance covers.
```

## 2. Then one message per shot

**N4** start frame `4f07b812-3aed-4d41-85ba-488ab2ee5137`
```text
Shot N4. start_image 4f07b812-3aed-4d41-85ba-488ab2ee5137.
Camera locked off, no movement at all. The woman strikes the wooden match in her hand; it flares softly. She lowers it and lights the single thin candle on the small cake. As the flame catches, the table lamp behind her dims, so the candle becomes the warm main light on the table, the old book and her hands, while the window stays cool blue. She lowers the match and stands still, looking at the flame with a small tender closed-lip smile.
```

**N5** start frame `cfe8a00f-4fea-448c-b916-6f9846478973`
```text
Shot N5. start_image cfe8a00f-4fea-448c-b916-6f9846478973. Duration 4.
Camera locked off. Close on her face by candlelight. She breathes in slowly and breathes out; the candle flame at the bottom of the frame leans and steadies, and its reflection trembles in both lenses of her glasses. Her eyes glisten but no tear falls. Her gaze drops a little, then her closed-lip smile deepens very slightly.
```

**N6** start frame `fbf365d5-8a9d-42f6-9bbc-3e1f772efcb0`
```text
Shot N6. start_image fbf365d5-8a9d-42f6-9bbc-3e1f772efcb0.
Overhead, camera locked off. Her two hands slowly open the cover of the old cloth-bound book. Between the yellowed pages lie a few dried pink rhododendron petals. A folded sheet of aged cream paper slips out from the pages and comes to rest on the table beside the book. The paper stays folded and completely blank. One fingertip touches it and stays still. Exactly five fingers on each hand. The pages are blank or too soft to read.
```

**N8** start frame `053336f4-ad96-427d-9867-c702d284801a`
```text
Shot N8. start_image 053336f4-ad96-427d-9867-c702d284801a.
She stays asleep, her shoulders rising and falling with slow breathing. The camera pulls back very slowly and smoothly, about half a metre. The short candle flame flickers smaller and lower, and as its light shrinks the room turns gradually deeper blue from the window. Nothing else moves.
```

**D7** start frame `bbf79e6e-6e6a-4c09-aeed-850fa2922299`
```text
Shot D7. start_image bbf79e6e-6e6a-4c09-aeed-850fa2922299. Duration 4.
Camera locked off, nobody in the room. Dawn light rises slowly through the window: the cool blue warms to soft rose-gold and slides across the table until it reaches the fresh green leaf on the folded paper, making the dew drops glint. Dust motes drift in the beam. A corner of the paper lifts very slightly in a breath of air. The candle stays out, no smoke. No glow or sparkle around the leaf.
```

## 3. The car shots (need a still first)

```text
Make one still with an unlimited image model that takes reference images, 16:9: interior of a small older car at night seen from the back seat over the driver's right shoulder, 28mm. The driver is the woman in reference image ed9f5bbe-5175-4c52-ab2d-5326c017cdf1, seen from behind: long curly brown hair with caramel highlights to mid-back, the edge of thin round glasses, pink-and-cream knit cardigan. On the passenger seat lies an old umber cloth-bound book with a thin gilt border and one pressed pink bloom on the cover, no title. Soft amber dashboard glow, a dark mountain road ahead, no readable signs, no screens, no logos. Show it to me and wait.
```
After I approve it:
```text
Shot N3. start_image <the car still's job id>.
Camera locked off. She drives, hands steady on the wheel. Warm pools of streetlight slide slowly across the windscreen, the passenger seat and the book, one after another, then fade to dark. Nothing else moves. No readable road signs, no other cars close by.
```
```text
Make the morning version of the same car still: same car, same camera, same book on the seat, but early morning light on a misty Smoky Mountains road, and she wears the sage-green cardigan over a white tee from reference image ed6461e8-0976-41e9-8f75-47007d49062e (keep her hair long, to mid-back). Show it to me and wait.
```
```text
Shot R2. start_image <the morning car still's job id>.
Camera locked off. Pale gold morning light flickers through the trees across the dashboard and the book. She glances down at the book for a moment, the corner of a small closed-lip smile visible, then looks back to the road. Green hillsides, pink rhododendron and low mist slide past the windows.
```

## 4. Handing clips back to the game

1. Download each kept clip and save it in `assets-src/films/` named by its shot id: `N3.mp4`, `N4.mp4`, `N5.mp4`, `N6.mp4`, `N8.mp4`, `D7.mp4`, `R2.mp4`.
2. Tell Claude Code "check the films". It pulls frames from each, checks them against SHOT_BIBLE §4, and reports any that fail.
3. The ones that pass go into the game on the next `pnpm films:sync` and play in order in their film.

Not from a generator: N1, D1, D2, D3, D4 and R3 come from the game engine. D6 needs D4's last frame from the engine first; ask Claude Code for that plate when the rest are done.
