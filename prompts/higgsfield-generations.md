# Higgsfield video generations (read 2026-11-17 evening)

Read from the Higgsfield account with `show_generations` (type video). Ten jobs, all Seedance 2.0 from a start image, 16:9, no audio. The download links are kept out of git, in `assets-src/films/higgsfield/generations.json`.

"B" numbers are the author's own shot list for the birthday night, made with ChatGPT. They are not the N/D/R ids in SHOT_BIBLE v2, so `pnpm films:sync` does not pick them up yet.

| Shot | What happens | Job id | Start image job | Res / length | Status |
|---|---|---|---|---|---|
| B01 | Outside the bookshop at blue hour: she looks back, then steps away | `50b6c154-4e18-490c-afe6-5b7fd3ea942c` | `ed7dc836-5672-46f7-9ef6-243c81307a96` | 720p std, 5 s | in progress when read |
| B02 | Subaru Outback drives along the town road at blue hour, roadside camera | `0578a6e0-d25c-403f-aefb-7d071b4acb59` | `47d133f3-6861-4bec-a7dd-62655ae4f84b` | 720p std, 5 s | done |
| B03 | Home: she closes the front door, grocery bag and boxed cake in her arms | `bfd4d990-d14a-4c1e-bc75-b5034a5ccfaf` | `aed57a94-4ee9-4c14-b826-de12f96c9c10` | 720p std, 5 s | done |
| B04 | Kitchen: she looks at a framed photograph of her grandmother, then at the unlit candle | `189422da-3841-430e-979f-1d2703778cc3` | `af1013f1-4c59-4cc6-a75a-bc6d935495a4` | 720p std, 5 s | done |
| B05 | Kitchen: unlit match in hand, eyes go from candle to book and back | `163eddaa-2e52-4dc1-b13e-53bbdecf43eb` | `4f07b812-3aed-4d41-85ba-488ab2ee5137` (N4-wide) | 720p std, 5 s | done |
| B06 | Kitchen: she strikes the match and lights the candle, the lamp dims (the prompt of B05 calls this one approved) | `b6abf2ea-2566-4047-aad1-b1d157909231` | `4f07b812-3aed-4d41-85ba-488ab2ee5137` (N4-wide) | 720p std, 5 s | done |
| B07 | Kitchen: she watches the flame, then blows the candle out | `81cde095-1c6e-4231-8265-e1cbbcb76c66` | `346a689a-fd82-4271-b17b-4e28ab3333f9` | 720p std, 5 s | done |
| B08 | Kitchen close-up: she opens the old book's cover a few inches, blank endpaper | `97d99d4f-fd7e-45ba-b47c-46a61ca38b80` | `61f154cc-12a6-46eb-9734-d04ffa1ef24b` | 720p std, 5 s | done |
| B09 | Bedroom: she sets the old book on the nightstand and pauses | `83809cc3-55b6-4c9c-8784-51b65a28b912` | `be3cebd1-e8af-44d2-8229-2930604319d1` | 720p std, 5 s | done |
| (test) | Claude's N4 motion test from Claude Code, not for the game | `ca3051b4-b70c-449d-8aba-2346bf4e1905` | `4f07b812-3aed-4d41-85ba-488ab2ee5137` (N4-wide) | 480p fast, 4 s | done |

## Points for the author

- **B04 shows a framed photograph of the grandmother.** The author kept it and changed the rule (2026-11-17): Granny's face may appear in a still photograph in the films. The photo was generated without the author's Granny sheet, so it may not match her; a regeneration should attach that sheet.
- **B07 has her blow the candle out.** The shot bible's N8 has the candle burning low while she sleeps, and D7 has it burnt out at dawn. With B07 kept, N8 needs the candle already out.
- **B09 is a bedroom**, and B08 opens the book with no note slipping out. The bible has her fall asleep at the kitchen table beside the note (N6, N8), and the dawn leaf is found on that note (D7).
- **B02 is an exterior of a Subaru.** The bible's N3 is inside the car from the back seat.
- These B shots are a new, longer cut of the night film. If it replaces N1 to N8, SHOT_BIBLE §5 should be rewritten to this list so the game and the films agree.

## Update 2026-11-18

Three kitchen shots were regenerated on shared keyframes (K1 `84e341a8…`, K2 `5232137f…`, K3 `066ada9f…`) and replace the old takes in the game. The old files are in `assets-src/films/superseded/2026-11-17/`.

| Shot | What happens | Job id | Frames |
|---|---|---|---|
| B05 | Unlit match in hand, eyes go to the book and back | `9fd827aa-b214-4b58-8664-a113c64eaa27` | K1 to K1 |
| B06 | She strikes the match, lights the candle, the lamp dims | `76d00989-9aee-4795-8756-5717868ba3d5` | K1 to K2 |
| B07 | She watches the flame and blows it out; the room turns blue | `0fbadc60-9305-4b67-b02c-7985859c0a71` | K2 to K3 |

The photograph shelf and the lamp now hold through all three. Still open: B08 (older take) has the lamp bright and no photograph shelf in view, right after B07 ends in a blue, dimmed room; B01's sign and B02's badge.

**D00 (2026-11-18 evening):** Sage lies down and falls asleep, job `65b06905-7a77-4357-adca-d8743a9c35be`, made by the author with ChatGPT from B09's last frame. It opens with her holding the open book and setting it down, which B09 has already shown, so the game starts it 1.3 s in. She sleeps in her cardigan, jeans and shoes, glasses on.
