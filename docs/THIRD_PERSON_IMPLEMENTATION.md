# Sage — Third-Person Controller & Gameplay Implementation Contract
**Date:** November 15, 2026  
**Authoritative for navigation and physics:** This document + docs/THIRD_PERSON_DIRECTION.md; older guided-camera assumptions in existing specs are superseded.

## 1. Outcome to prove

A visible, believable human character walks and runs around a small forest zone in third person. Keyboard/mouse and touch controls work; physics keeps her above ground and out of large obstacles; the follow camera preserves a good view; she can approach an interactive object, receive a contextual prompt, make a choice, witness a scene change and reload with the consequence retained.

No shooting, cars, combat, NPC AI, jumping challenges, multiplayer, large-world streaming or player-avatar customization.

## 2. Dependencies to evaluate before installing

| Responsibility | Candidate | Rationale |
| --- | --- | --- |
| App and browser build | React 19 + Vite + TypeScript | Static Vercel site, single language |
| Scene | Three.js + @react-three/fiber **v9** + Drei | R3F 9 supports React 19; v10 remains alpha per docs checked |
| Physics | @react-three/rapier **v2** | R3F 9 / React 19 support per project README |
| Controller | **ecctrl**, current maintained API | R3F/Rapier character movement, input and camera logic |
| Animation | Drei useGLTF/useAnimations + ecctrl animation state | One model, idle/walk/run actions |
| Content | Pure typed TypeScript transition/reducer | No scene-specific business logic in physics layer |
| Asset optimization | @gltf-transform/cli (dev-only) | Inspect, validate, optimize scene GLBs |

**Version lock is a required step:** inspect latest compatible peer versions and examples before adding packages; install, record exact versions in lockfile, run smoke test. Do not cargo-cult older ecctrl examples, because its public documentation/API has evolved. Prefer imports documented in the installed release.

**Official sources:**
- R3F: https://r3f.docs.pmnd.rs/
- Rapier v2: https://github.com/pmndrs/react-three-rapier
- ecctrl current README: https://github.com/pmndrs/ecctrl/blob/main/readme.md
- ecctrl current API: https://github.com/pmndrs/ecctrl/blob/main/docs/api-reference.md

## 3. World coordinate and scale contract

- Units = meters; Y up.
- Ground height y=0 at spawn (unless terrain geometry says otherwise).
- Avatar asset feet rest on ground; skeleton root/mesh scale normalized once on asset import, never with recurring per-frame fixes.
- Human reference height 1.6–1.8 m, collider tuned to chosen avatar geometry.
- Spawn is authored from stable scene data, not from random placement.
- Path initially within a single small, bounded world (nominal visual zone 50m × 70m; exact size determined by assets and actual camera test).
- Decorative foliage does not get unnecessary rigid-body colliders.

## 4. Controller design

### Ownership and data flow
~~~text
Keyboard / touch input
        ↓
Input adapter
        ↓
Ecctrl + Rapier (kinematic/physics position, grounded/velocity)
        ├── character orientation and animation state
        ├── follow/orbit camera
        └── proximity/interaction context
                               ↓ explicit "interact" intent
                     narrative transition(state, event)
                               ↓
                    approved state + visual cue
                               ↓
                  3D renderer / dialogue / save
~~~

Physics state and story progression are **not the same state**. Never save physics-engine internals in the story ledger; only restart/checkpoint transform and required narrative flags where necessary.

### Movement requirements
**Desktop:** W/A/S/D or arrows, mouse drag/turn camera (decide whether pointer lock is used based on usability), Shift to run, E to interact, Escape to pause. Document keyboard-focus behavior when dialogue or menu is open.

**Touch:** left joystick to move, right-side swipe/drag to rotate view, prominent contextual Interact button, separate run control if necessary. Inputs must not conflict with scrolling the dialogue UI; controls hide or disable in modal state.

**State transitions:** IDLE, WALK, RUN; jumping only if needed for a route, and not required for the birthday. Blend on speed thresholds. An interrupted animation may crossfade, not hard cut. Character should face movement direction consistently.

**Camera:** trailing/orbit camera using current controller facilities when available. Initial follow distance 3–4.5 m, target near torso, yaw free, pitch roughly 10–65°, distance clamped; smoothing should be damped rather than frame-count dependent. Use raycast/spherecast-style obstruction avoidance where controller supports it. Do not make a camera controlled by both a controller library and an unrelated OrbitControls simultaneously.

**Grounding:** prevent wall penetration, infinite falling, and visible terrain hovering. Keep colliders simplified: broad terrain/trimesh where truly needed, primitive colliders for rocks/trees; no collider per blade of grass. Use static/appropriate rigid body types, not dynamic colliders for immovable terrain.

**Interaction:** authored anchor on world object with stable ID and world position; within roughly 1.8–2.5 m and line of sight where appropriate, show "E — Inspect" / touch action. Interact only once per keypress; don't fire every render frame. On dialogue, pause/mute movement input, keep camera steady, and keep all gameplay and text accessible through HTML UI.

**Saving:** narrative engine persists event IDs/flags/version; a checkpoint (scene + spawn point) may be saved, but do not serialize physics simulation step state. Restore at stable safe spawn, not a body inside a tree.

**Animation/asset:** load a licensed adult clothed female GLB with a normalized skeleton, matched Mixamo or authored idle/walk/run clips, crossfade via AnimationMixer/useAnimations, test GLB round-trip and nonuniform scaling. Avoid adding separate animation libraries unless verified necessary.

## 5. Modular responsibilities (keep files minimal)

~~~text
src/game/
  World.tsx                 # scene composition, lighting, colliders, hotspots
  PlayerController.tsx      # ecctrl integration; input wiring
  Character.tsx             # rig, materials, animations
  FollowCamera.tsx          # only if ecctrl camera needs a thin adapter
  InteractionSystem.tsx     # nearby hotspot selection + dispatch
  WorldEffects.tsx          # observed story-state-driven environment cues
src/domain/story/
  transition.ts             # pure story facts, choices, discoveries
src/content/
  release-v1/               # authored dialogue and hotspot descriptions
~~~

Do not create a 12-layer dependency injection framework. Make a small, testable implementation, name the boundaries clearly, extract only when real repetition emerges.

## 6. Contract-level controller acceptance scenarios

1. Spawn: avatar appears upright at y=ground, camera behind; no input -> idle.
2. Forward/back/strafe: controls relative to camera, predictable heading; no jitter on turns.
3. Run: Shift accelerates, RUN animation blends and speed returns normally.
4. Stop: returns to IDLE within a reasonable transition; no frozen pose.
5. Collision: a large tree blocks the player; camera does not pass visibly through trunk.
6. Terrain: small slope traversable, steeper obstruction handled gracefully; no levitation.
7. Interaction: no prompt when distant; prompt in range; E/tap opens text once; movement locked during text.
8. Story consequence: approved/placeholder choice changes visible cue and survives reload; unrelated physics does not persist erroneously.
9. Mobile: touch controls work, character visible with readable UI.
10. Fallback: failed 3D / missing GLB yields an illustrated, readable story state, not a crash.

## 7. Tests and instrumentation

**Pure unit tests:** story transitions, blocked events, replayed events, save compatibility, content-ID integrity.

**Controller browser tests:** repeat recorded manual scenario; test keyboard focus after opening dialogue, camera clipping when approaching trunk, walking along slopes/edges, touch joystick releasing when modal opens.

**Performance evidence:** actual FPS on creator machine and target phone (or explicitly "untested"), draw calls and triangle counts (three.js renderer.info), asset bytes and network waterfall, camera distance at obstacles. Controller physics time step and animation updates must not cause avoidable React state updates every frame.

**Visual proof:** real in-browser screenshot 1920 × 1080 + 20–30-second third-person video + phone portrait capture. Never render a mock image and call it gameplay.

## 8. Hard fallback strategy

If ecctrl version integration is incompatible or consumes too much spike time: isolate PlayerController behind a small input/movement contract and use a minimal Rapier capsule controller with exactly the supported movement functions; avoid rewriting the story system. This is a fallback, not permission to build a general controller framework.

If humanoid materials are too poor: keep a temporary rigged placeholder for mechanics, continue the art pass separately with an approved realistic asset. Graybox success ≠ product success.

If the phone cannot perform: reduce foliage draw calls, pixel ratio, shadows, resolution and textures before changing engine. Preserve a readable HTML/illustrated fallback.

## 9. What you should learn

After the first PR you should be able to:
- Distinguish a render mesh from a Rapier collider and explain why both are needed.
- Trace WASD input through movement and camera updates without a network request.
- Describe how idle/walk/run animations are chosen and blended.
- Trace proximity interaction into the pure story reducer and a visual world effect.
- Explain why a good offline 3D render does not establish acceptable realtime frame rate.

## 10. No hidden inference

No DeepSeek, GLM, Claude or 3D model provider is invoked in the game at runtime. AI assistants are **development tools**, and all authored story choices are deterministic and approved. This protects cost, latency, privacy and replayability.
