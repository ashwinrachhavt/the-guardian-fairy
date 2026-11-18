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
