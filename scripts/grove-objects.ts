/**
 * Stills of the grove's five answer objects and of Sage's carry pose, before either is wired into the story.
 * The game's debug API cannot host them, so this file is two things: run under tsx it bundles itself with esbuild,
 * serves the bundle to a headless page on the running server's origin (for its assets) and takes the pictures; in
 * that page it is a small stage built from the real engine pieces (valley, light, player, follow camera).
 * Needs a running server; writes to artifacts/grove-objects/.
 *
 *   BASE_URL=http://localhost:3110 pnpm tsx scripts/grove-objects.ts
 */
import type { GroveObjectKind } from '../engine/fx/GroveObjects';

type Chase = { right: number; up: number; ahead: number; aimUp: number; fov: number };
type Stage = {
  frames(): number;
  drawCalls(): number;
  stand(x: number, z: number, yaw: number): void;
  move(forward: number, run: boolean): void;
  jump(): void;
  carry(kind: GroveObjectKind | null): void;
  /** the five in a shallow arc in front of where she stands */
  layAhead(spacing: number, distance: number): void;
  /** one alone on the bare trail in front of her */
  layOne(kind: GroveObjectKind, distance: number): void;
  layNothing(): void;
  look(look: 'illusion' | 'hollow' | 'restored', tod: 'golden' | 'overcast' | 'morning'): void;
  follow(): void;
  chase(view: Chase): void;
  /** hold the camera `distance` from a lying object and `height` above it, `around` radians about it, aimed `aim` m above the ground */
  closeUp(kind: GroveObjectKind, distance: number, height: number, around: number, aim: number): void;
  /** hold the camera close on her right hand, from her front-right */
  handUp(fov: number): void;
  /** where the hand anchor is relative to her (right, up, ahead; m) and where its +Y and +Z point in the same frame */
  hand(): { at: number[]; up: number[]; fingers: number[] };
};
declare global {
  interface Window {
    __grove?: Stage;
  }
}

const KINDS: readonly GroveObjectKind[] = ['feather', 'acorn', 'frond', 'stone', 'bloom'];
/** how near the close-up camera comes to each (m) */
const CLOSE: Record<GroveObjectKind, { distance: number; aim: number }> = {
  feather: { distance: 0.75, aim: 0.02 },
  acorn: { distance: 0.42, aim: 0.03 },
  frond: { distance: 1.1, aim: 0.03 },
  stone: { distance: 0.5, aim: 0.03 },
  bloom: { distance: 0.6, aim: 0.09 },
};
/** the critic's spot at the edge of the glass grove */
const START = { x: 25.5, z: 38, yaw: 0.3 };

async function stage() {
  const [THREE, { Engine }, { Assets }, { KNOBS }, { WorldState }, { buildValley }, { Lighting }, { Colliders }, { Standables }, { Player }, { CameraRig }, { GroveObjects }] = await Promise.all([
    import('three/webgpu'),
    import('../engine/core/Engine'),
    import('../engine/core/assets'),
    import('../engine/core/quality'),
    import('../engine/world/WorldState'),
    import('../engine/world/valley/ValleyScene'),
    import('../engine/sky/Lighting'),
    import('../engine/world/Colliders'),
    import('../engine/world/Standables'),
    import('../engine/player/Player'),
    import('../engine/player/CameraRig'),
    import('../engine/fx/GroveObjects'),
  ]);
  const query = new URLSearchParams(window.location.search);
  const knobs = KNOBS[query.get('tier') === 'low' ? 'low' : 'high'];
  const container = document.getElementById('stage')!; // the page this script writes always has it
  const engine = await Engine.create(container, knobs, query.has('webgl'));
  const assets = new Assets(engine.renderer);
  const world = new WorldState();
  const [valley, character, clips, outfit] = await Promise.all([
    buildValley(assets, knobs, world),
    assets.loadGLTF('/assets/character/sage.glb'),
    fetch('/assets/character/sage.clips.json').then((r) => r.json() as Promise<Record<string, { duration: number; speed: number }>>),
    assets.loadTexture('/assets/character/outfits/body_forest.webp', { color: true, repeat: 1 }),
  ]);
  outfit.wrapS = outfit.wrapT = THREE.ClampToEdgeWrapping;
  engine.scene.add(valley.group);
  const colliders = new Colliders(valley.colliders);
  const cameraBlockers = new Colliders(valley.cameraBlockers);
  const standables = new Standables(valley.standables);
  const earth = (x: number, z: number) => valley.heightfield.heightAt(x, z);
  const ground = {
    heightAt: earth,
    standAt: (x: number, z: number, r: number) => Math.max(earth(x, z), standables.topUnder(x, z, r)),
    resolve: (x: number, z: number, r: number) => colliders.resolve(x, z, r),
    contains: () => true,
  };
  const lighting = new Lighting(engine.scene, knobs.shadowMapSize, knobs.shadows);
  const light = (tod: 'golden' | 'overcast' | 'morning') => {
    lighting.apply(tod, engine.renderer);
    valley.setSkyTint(lighting.current.skyColor);
  };
  light('golden');
  const player = new Player(character, clips, { curls: knobs.hairCurls, staffShadow: false });
  player.wear(outfit);
  engine.scene.add(player.root);
  const rig = new CameraRig(engine.camera, {
    groundAt: earth,
    raycast: (from, dir, maxDist) => {
      const level = Math.hypot(dir.x, dir.z);
      return level < 1e-3 ? Infinity : cameraBlockers.raycastXZ(from.x, from.z, dir.x, dir.z, maxDist * level, 0.15) / level;
    },
  });
  const objects = new GroveObjects(world);
  engine.scene.add(objects.group, objects.light);

  const intent = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, run: false, jump: false, jumpHeld: false, zoom: 0 };
  let chase: Chase | null = null;
  let carried: GroveObjectKind | null = null;
  const held = { kind: 'pose' as const, position: new THREE.Vector3(), target: new THREE.Vector3() };
  const forward = new THREE.Vector3();
  const lens = (fov: number) => {
    engine.camera.fov = fov;
    engine.camera.updateProjectionMatrix();
  };
  const stand = (x: number, z: number, yaw: number) => {
    player.place(x, z, yaw, ground);
    rig.snapBehind(yaw);
  };
  stand(START.x, START.z, START.yaw);

  engine.onUpdate((dt) => {
    player.update(dt, intent, rig.yaw, ground);
    intent.jump = false;
    if (chase) {
      const fx = Math.sin(player.heading);
      const fz = Math.cos(player.heading);
      held.position.set(player.position.x - fz * chase.right + fx * chase.ahead, player.position.y + chase.up, player.position.z + fx * chase.right + fz * chase.ahead);
      held.target.copy(player.position).setY(player.position.y + chase.aimUp);
    }
    rig.update(dt, intent, player.position, player.speed, player.headingAsYaw);
    lighting.follow(player.position);
    valley.update(engine.camera.position, engine.camera.getWorldDirection(forward));
    objects.update(dt);
  });
  await engine.renderer.compileAsync(engine.scene, engine.camera);
  engine.start();

  const spot = new THREE.Vector3();
  window.__grove = {
    frames: () => engine.frames,
    drawCalls: () => engine.stats().drawCalls,
    stand,
    move: (ahead, run) => Object.assign(intent, { moveY: ahead, run }),
    jump: () => {
      intent.jump = true;
    },
    carry: (kind) => {
      if (carried && carried !== kind) objects.hide(carried);
      carried = kind;
      player.setCarrying(kind !== null);
      if (kind) objects.carry(kind, player.handAnchor);
    },
    layAhead: (spacing, distance) => {
      const fx = Math.sin(player.heading);
      const fz = Math.cos(player.heading);
      objects.lay(
        Object.fromEntries(
          KINDS.map((kind, i) => {
            const across = (i - 2) * spacing;
            const x = player.position.x + fx * (distance - Math.abs(across) * 0.25) + fz * across;
            const z = player.position.z + fz * (distance - Math.abs(across) * 0.25) - fx * across;
            return [kind, { x, y: earth(x, z), z }];
          }),
        ),
      );
    },
    layOne: (kind, distance) => {
      const x = player.position.x + Math.sin(player.heading) * distance;
      const z = player.position.z + Math.cos(player.heading) * distance;
      objects.lay({ [kind]: { x, y: earth(x, z), z } });
    },
    layNothing: () => objects.lay(null),
    look: (look, tod) => {
      world.setLook(look);
      light(tod);
    },
    follow: () => {
      chase = null;
      lens(55);
      rig.mode = { kind: 'follow' };
      rig.snapBehind(player.headingAsYaw);
    },
    chase: (view) => {
      chase = view;
      lens(view.fov);
      rig.mode = held;
    },
    closeUp: (kind, distance, height, around, aim) => {
      chase = null;
      if (!objects.positionOf(kind, spot)) throw new Error(`${kind} is not laid out`);
      held.target.copy(spot).setY(spot.y + aim);
      held.position.set(spot.x + Math.sin(around) * distance, spot.y + height, spot.z + Math.cos(around) * distance);
      lens(24);
      rig.mode = held;
    },
    hand: () => {
      const anchor = player.handAnchor;
      anchor.updateWorldMatrix(true, false);
      const fx = Math.sin(player.heading);
      const fz = Math.cos(player.heading);
      const local = (v: InstanceType<typeof THREE.Vector3>) => [-fz * v.x + fx * v.z, v.y, fx * v.x + fz * v.z].map((n) => Math.round(n * 100) / 100);
      const m = anchor.matrixWorld.elements;
      return {
        at: local(anchor.getWorldPosition(new THREE.Vector3()).sub(player.position)),
        up: local(new THREE.Vector3(m[4], m[5], m[6]).normalize()),
        fingers: local(new THREE.Vector3(m[8], m[9], m[10]).normalize()),
      };
    },
    handUp: (fov) => {
      chase = null;
      player.handAnchor.getWorldPosition(spot);
      const fx = Math.sin(player.heading);
      const fz = Math.cos(player.heading);
      held.target.copy(spot);
      held.position.set(spot.x + fx * 0.55 - fz * 0.45, spot.y + 0.3, spot.z + fz * 0.55 + fx * 0.45);
      lens(fov);
      rig.mode = held;
    },
  };
}

async function capture() {
  const { mkdirSync, readFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { execFileSync } = await import('node:child_process');
  const { launch, BASE_URL, ROOT } = await import('./lib/browser');
  const dir = join(ROOT, 'artifacts', 'grove-objects', process.env.WEBGL === '1' ? 'webgl' : '');
  mkdirSync(dir, { recursive: true });
  const bundle = join(ROOT, 'artifacts', 'grove-objects', '.stage.js');
  execFileSync(join(ROOT, 'node_modules', '.bin', 'esbuild'), [import.meta.filename, '--bundle', '--format=esm', '--platform=browser', '--external:node:*', '--external:./lib/browser', '--define:process.env.NODE_ENV="development"', `--outfile=${bundle}`, '--log-level=warning'], { stdio: 'inherit' });

  const only = process.env.ONLY?.split(',');
  const wants = (part: string) => !only || only.includes(part);
  const { browser, newPage, console: log } = await launch();
  const page = await newPage();
  const still = (name: string) => page.screenshot({ path: join(dir, `${name}.png`) });
  const settle = (ms: number) => page.waitForTimeout(ms);
  try {
    await page.route(`${BASE_URL}/__grove-objects/**`, (route) =>
      route.request().url().endsWith('.js')
        ? route.fulfill({ contentType: 'text/javascript', body: readFileSync(bundle) })
        : route.fulfill({ contentType: 'text/html', body: '<!doctype html><body style="margin:0;background:#000"><div id="stage" style="width:100vw;height:100vh"></div><script type="module" src="/__grove-objects/stage.js"></script></body>' }),
    );
    await page.goto(`${BASE_URL}/__grove-objects/${process.env.WEBGL === '1' ? '?webgl=1' : ''}`);
    await page.waitForFunction(() => (window.__grove?.frames() ?? 0) > 60, undefined, { timeout: 90_000 });

    for (const [look, tod] of [['restored', 'golden'], ['hollow', 'overcast']] as const) {
      if (!wants('objects')) break;
      await page.evaluate(([l, t, start]) => {
        const g = window.__grove!;
        g.carry(null);
        g.stand(start.x, start.z, start.yaw);
        g.look(l, t);
        g.layAhead(0.5, 3.2);
        g.follow();
      }, [look, tod, START] as const);
      await settle(2500);
      const state = look === 'hollow' ? 'hollow' : 'alive';
      await still(`five-on-the-ground-${state}`);
      await page.evaluate(() => {
        const g = window.__grove!;
        g.layAhead(0.5, 1.5);
        g.chase({ right: 1.1, up: 1.25, ahead: 3.4, aimUp: 0.5, fov: 45 });
      });
      await settle(1200);
      await still(`five-at-her-feet-${state}`);
      const laid = await page.evaluate(() => window.__grove!.drawCalls());
      await page.evaluate(() => window.__grove!.layNothing());
      await settle(400);
      console.log(`draw calls (${state}): ${laid} with the five laid, ${await page.evaluate(() => window.__grove!.drawCalls())} with none`);
      for (const kind of KINDS) {
        for (const [view, around] of [['a', 2.2], ['b', 0.5]] as const) {
          await page.evaluate(([k, c, turn]) => {
            window.__grove!.layOne(k, 2.2);
            window.__grove!.closeUp(k, c.distance, c.distance * 0.7, turn, c.aim);
          }, [kind, CLOSE[kind], around] as const);
          await settle(700);
          await still(`${kind}-${state}-${view}`);
        }
      }
    }

    if (wants('pose')) {
      await page.evaluate((start) => {
        const g = window.__grove!;
        g.look('restored', 'golden');
        g.layNothing();
        g.stand(start.x, start.z, start.yaw);
        g.carry('stone');
      }, START);
      const views = {
        behind: null,
        side: { right: 2.3, up: 1.15, ahead: 0.5, aimUp: 1.05, fov: 40 },
        front: { right: 0.7, up: 1.2, ahead: 2.4, aimUp: 1.05, fov: 40 },
      } as const;
      for (const [gait, ahead, run] of [['standing', 0, false], ['walking', 1, false], ['running', 1, true]] as const) {
        for (const [name, view] of Object.entries(views)) {
          await page.evaluate(([start, v, a, r]) => {
            const g = window.__grove!;
            g.stand(start.x, start.z, start.yaw);
            if (v) g.chase(v);
            else g.follow();
            g.move(a, r);
          }, [START, view, ahead, run] as const);
          // two moments of the stride, so the arm can be judged against the swing of the rest of her
          await settle(1300);
          await still(`carry-${gait}-${name}`);
          if (gait !== 'standing') {
            await settle(run ? 230 : 330);
            await still(`carry-${gait}-${name}-b`);
          }
        }
      }
      await page.evaluate(() => window.__grove!.move(0, false));
    }

    if (wants('hand')) {
      // each object in her hand, close, and the arm given back to the jump
      for (const kind of KINDS) {
        await page.evaluate(([start, k]) => {
          const g = window.__grove!;
          g.look('restored', 'golden');
          g.layNothing();
          g.move(0, false);
          g.stand(start.x, start.z, start.yaw);
          g.carry(k);
        }, [START, kind] as const);
        await settle(900);
        await page.evaluate(() => window.__grove!.handUp(30));
        await settle(500);
        await still(`in-hand-${kind}`);
        if (kind === 'feather') console.log('hand anchor while carrying:', JSON.stringify(await page.evaluate(() => window.__grove!.hand())));
        await page.evaluate(() => window.__grove!.follow());
        await settle(500);
        await still(`in-hand-${kind}-follow`);
      }
      await page.evaluate(() => {
        const g = window.__grove!;
        g.chase({ right: 2.3, up: 1.15, ahead: 0.5, aimUp: 1.05, fov: 40 });
        g.jump();
      });
      await settle(330);
      await still('carry-jump-side');
      await settle(1500);
      await page.evaluate(() => window.__grove!.carry(null));
      await settle(900);
      await still('carry-released-side');
    }
    console.log(`grove objects in ${dir}`);
  } finally {
    if (log.length) console.log(log.slice(0, 12).join('\n'));
    await browser.close();
  }
}

if (typeof document === 'undefined') await capture();
else void stage();
