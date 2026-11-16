# Handoff

**Last updated:** 2026-11-17 (P01 window).
**State:** P01 done except the preview deploy (blocked on the author linking Vercel). `main` builds and passes `pnpm check`.
**Next packet:** P02, Sage (`specs/WORK_PACKETS.md`).

## Done in P01
- Next.js 16.4.6 app (App Router, Turbopack), pinned versions, scripts, `.env.example`, `.nvmrc` (Node 24).
- Engine: `WebGPURenderer` with WebGL 2 fallback (`?webgl=1`), bloom on medium/high, ACES tone mapping, tier auto-detect (fixed: Mac GPU names were parsed as "ANGLE"), frame stats.
- Test field: heightfield ground with Poly Haven texture, boulders, trunk stand-ins, circle colliders.
- Placeholder character (Island's Rocketbox + Quaternius GLB) with stride-synced idle/walk/jog; walk 1.4 m/s, run 4.0 m/s.
- Third-person camera ported from Island: lagging pivot, shoulder offset, spring-arm pull-in with whiskers, recentring only when moving away from the camera.
- Six time-of-day presets (DESIGN_SYSTEM §3); overcast and night use a flat backdrop.
- Debug API `window.__sage` (teleport, setTimeOfDay, walk, freeze, state, stats), URL params, `pnpm shots` (`--both` for WebGPU + WebGL 2), `pnpm perf`.
- 10 unit tests (params, tiers, heightfield, colliders, test field).

## Evidence
- `pnpm shots --both`: 12 shots render on WebGPU and WebGL 2 with no page errors (`artifacts/shots/`, local only).
- `pnpm perf` against `pnpm build && pnpm start`: 60 fps, p95 16.8 ms at high and low, 27 draws, 100k tris. Headless and vsync-capped on the author's Mac; the test field is tiny, so this proves the pipeline, not the forest's cost.
- Scripted walk: 3.5 m in 2.5 s walking; 16 m in 4 s running; strafing moves 7.9 m in 2 s without circling.

## Blocked on the author
- **Vercel:** import `ashwinrachhavt/the-guardian-fairy` at vercel.com/new (framework: Next.js, defaults are fine). Every branch then gets a preview URL automatically. Alternatively install the CLI and run `vercel login`.
- Supabase project + service key, Hive key credit balance (needed by P05).
- Approve `specs/AI_FOREST_VOICE.md` (needed by P05).

## Notes for P02
- `tools/blender/rocketbox_to_glb.py` and `tools/retarget.ts` in Island (MIT) convert a Rocketbox avatar and retarget the Quaternius clips. Start from those for `Female_Adult_*`.
- React StrictMode mounts the game twice in dev, so dev logs show two loads and "multiple KTX2 loaders" warnings. Production mounts once.
- The browser pane pauses animation frames when hidden; use `pnpm shots` / Playwright for verification.
- Normal maps for the ground were not converted (EXR → PNG failed with sips). P03's asset pipeline should handle EXR with sharp or Blender.
