# Sage - The Guardian Fairy

A birthday gift: a short browser game set in a forest in the Great Smoky Mountains that is forgetting itself, plus a short story written by the author.

- Agent docs and specs: [`.agents/`](.agents/README.md)
- Story canon: [`story/CANON.md`](story/CANON.md)
- v1 planning docs (history only): [`docs/archive/v1/`](docs/archive/v1/)

## Run it

```bash
pnpm install
pnpm dev
```

Then open http://localhost:3100. `pnpm check` runs typecheck, lint and unit tests; `pnpm playthrough` plays the whole story in a real browser (needs `pnpm dev` running). Secrets go in `.env.local` (see `.env.example`).
