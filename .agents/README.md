# .agents — the agent's brain

Everything an agent needs to build this project repeatably lives here.

## Always loaded (core, every session)

| File | What it governs |
|---|---|
| [PRODUCT_SPEC.md](PRODUCT_SPEC.md) | What we are building, for whom, the experience flow, scope and acceptance |
| [CODING_GUIDELINES.md](CODING_GUIDELINES.md) | Session protocol, reproducible environment, architecture rules, testing and proof |
| [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) | Look, light, camera, characters, UI, motion and sound |

`CLAUDE.md` and `AGENTS.md` at the repo root import these three.

## Read when relevant (specs)

| File | Read when |
|---|---|
| [HANDOFF.md](HANDOFF.md) | **Start of every session**: where the last window stopped |
| [specs/DECISIONS.md](specs/DECISIONS.md) | Any doubt about canon, scope or stack. Source of truth |
| [specs/TECH_SPEC.md](specs/TECH_SPEC.md) | Writing or changing code structure, routes, state, pipeline |
| [specs/WORK_PACKETS.md](specs/WORK_PACKETS.md) | Choosing what to do in this window |
| [specs/CREDIT_SPEND_SHEET.md](specs/CREDIT_SPEND_SHEET.md) | Anything involving generated video, images or 3D |
| [specs/AI_FOREST_VOICE.md](specs/AI_FOREST_VOICE.md) | Touching `/api/forest` or forest text |
| [specs/SHOT_BIBLE.md](specs/SHOT_BIBLE.md) | Any film, cutscene, authored camera move or AI video |

## Rules for changing these files

- Core docs and specs change only through a commit that says why, with a change-log line at the bottom of the file.
- Canon changes need the author's yes, recorded in `specs/DECISIONS.md`.
- Add a new spec under `specs/` when a subsystem needs more than a page of design. Link it here.
- `docs/archive/v1/` is history. Do not follow it.
