# Night film, review cut in the game (2026-11-17)

Eleven shots, 48.7 s, played by the game from `content/films.ts`. Reviewed from the frame on each side of every join (`artifacts/film-frames/joins-1.jpg`, `joins-2.jpg`) and two frames per shot. Motion inside the shots was not watched at full speed.

## The edit as it stands

| # | Shot | Arrives by | Plays | Line under the picture (draft) |
|---|---|---|---|---|
| 1 | B01 street | fade up from the title | 0.0 to 4.8 s | Closing time. The shop goes quiet, and so do I. |
| 2 | B02 car | dissolve | 0.3 to 5.0 | |
| 3 | B03 front door | dissolve | all | The same day comes round every year. |
| 4 | B03A cake down | dissolve | 0.2 to 5.0 | One small cake. One candle. |
| 5 | B04 looks at the photo | soft cut | 0.4 to 2.5 | Happy birthday, Granny. |
| 6 | B04A the photograph | cut | 0.3 to 4.7 | It is also the day you walked into the forest and did not come back. |
| 7 | B05 unlit match | cut | 0.4 to 5.0 | |
| 8 | B06 lights the candle | soft cut | 0.2 to 5.0 | You taught me to listen with my whole heart. |
| 9 | B07 blows it out | dissolve | 0.3 to 5.0 | I am still listening. |
| 10 | B08 opens the book | dissolve | all | Your book found its way back to me today. |
| 11 | B09 bedroom | dissolve, then fade out | all | Goodnight, Granny. |

## What breaks continuity (fix by regenerating)

1. **The photo shelf vanishes.** B03A, B04 and B04A have Granny's framed photo on a shelf at the left. B05, B06 and B07 were made from an older kitchen still with no shelf, and the lamp sits in a different place. Regenerate the B05, B06 and B07 start frames from B04's last frame so the shelf, lamp and framing match.
2. **The lamp pops back on.** B06 ends with the lamp dimmed and candlelight on her face. B07 starts with the lamp bright. Regenerate B07 with B06's last frame as its start image.
3. **B01's sign** has garbled readable lettering. Regenerate the still with a blank sign board or one out of frame.
4. **B02's car** shows the maker's badge, and the driver sits on the car's right-hand side, which is wrong for North Carolina. Regenerate with no badge and the driver on the left of the car (image right when the car faces the camera).
5. **Sage's hair** reads browner in B01 to B03 and more golden from B03A on. Attach the same pink-cardigan sheet to every still.

## What the story still needs

- **The note.** Nothing slips out of the book, so nothing sets up the dream or the leaf at dawn. B08A (the missing-page insert) should carry it: a folded blank page slides from the book.
- **Falling asleep.** B09 ends with her awake on the bed. One more shot of her asleep with the book beside her gives the dream a door.
- **A breath after the candle.** A two-second hold on the smoke before the book would let "I am still listening" land.

## For the narration (Deepgram)

Record one file per line above, named by its shot (`B01.mp3`, `B04A.mp3`), and put them in `assets-src/films/audio/`. `pnpm films:sync` brings them in and the player starts each with its shot. Each shot is on screen for about four seconds, so keep each line under that; the long B04A line is the one to watch. The lines on screen then act as subtitles.

## Prompts to regenerate B05, B06 and B07 (paste into the ChatGPT chat that has Higgsfield)

The idea: make three matching stills in the B04 kitchen (K1 unlit match, K2 candle lit and lamp dimmed, K3 candle out), each edited from the one before so the room cannot drift. Then each shot runs from one still to the next, so every join is the same frame on both sides.

### 1. The three stills

```text
Use the Higgsfield connector, unlimited only (use_unlim: true); stop and tell me if anything would cost credits.
Make still K1 with an unlimited image model that takes reference images, 16:9, same resolution as the B04 start still.
References: image job af1013f1-4c59-4cc6-a75a-bc6d935495a4 (the B04 kitchen frame: this is the exact room, camera, framing, shelf with the framed photograph, lamp, quilt chair, table, book, cake and window) and image job ed9f5bbe-5175-4c52-ab2d-5326c017cdf1 (Sage's pink-cardigan sheet: her exact face, hair colour and clothes).
Edit, do not redesign: keep every object, the camera position and the framing of the kitchen frame exactly, including the framed photograph on its shelf and the lamp where it is. Change only Sage's pose: she stands at the table where she stood, looking down at the single unlit candle, holding one unlit wooden match in her right hand a little above the table, her left hand resting on the table. Lips closed. One cake, one unlit candle, the closed old book with the pressed pink flower. No matchbox, no new objects, no text.
Show me K1 and wait.
```

```text
Make still K2 by editing K1 (use K1's job id as the reference). Keep the room, camera, framing, the framed photograph on its shelf and every object exactly as in K1. Change only this: the candle is now lit with a small steady flame; her right hand has lowered the spent match to just above the table; the table lamp is dimmed to a faint glow so the candle is the main warm light on her face, hands, the cake and the book; the window stays cool blue. She looks at the flame with a small closed-lip smile. No new objects, no text.
Show me K2 and wait.
```

```text
Make still K3 by editing K2 (use K2's job id as the reference). Keep the room, camera, framing, the framed photograph on its shelf, the dimmed lamp and every object exactly as in K2. Change only this: the candle is out, with one thin thread of smoke rising from the wick; the room is a little darker and bluer; she has straightened up and looks at the candle, lips closed, calm and sad, no tears. No new objects, no text.
Show me K3 and wait.
```

### 2. The three shots

Settings for all three: seedance_2_0, mode std, 16:9, 720p (or the highest the allowance covers), duration 5, generate_audio false, use_unlim true.

```text
Shot B05. start_image K1, end_image K1.
Camera locked off. One continuous shot. Her eyes drift from the unlit candle down to the old book, rest there with private sadness, then return to the candle. A small breath. Her hand with the unlit match stays almost still. She ends in exactly the starting pose. No flame, no talking, lips closed, no new objects, nothing else moves.
```

```text
Shot B06. start_image K1, end_image K2.
Camera locked off. One continuous shot. She strikes the match: a small soft flare. She brings it to the wick and the single candle catches. As the flame steadies, the table lamp dims slowly to a faint glow, so candlelight becomes the main light. She lowers the match and looks at the flame with a small closed-lip smile, ending exactly on the end frame. No matchbox appears, no extra flames, no talking, no new objects, the framed photograph does not change.
```

```text
Shot B07. start_image K2, end_image K3.
Camera locked off. One continuous shot. She watches the flame for two seconds. She leans in a few inches and softly blows; her lips part only to blow, no speech. The flame bends and goes out, and a thin thread of smoke rises. She straightens and stays still, ending exactly on the end frame. The lamp stays dimmed throughout. No relighting, no new objects, the framed photograph does not change.
```

### 3. Handing them back

Download the three keepers, save them over the old ones as `assets-src/films/B05.mp4`, `B06.mp4` and `B07.mp4`, and tell Claude Code "check the films". Because B06 ends on K2 and B07 starts on K2, that join can then be a hard cut, and the dissolve covering the lamp pop comes out.
