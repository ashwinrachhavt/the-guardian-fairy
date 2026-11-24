/**
 * The guardian's staff and its bolts: in her hand from every side standing, running, in a jump and floating; a bolt
 * leaving the staff, in flight and landing; and the same by night on the keeper's trail.
 * `BASE_URL=... pnpm tsx scripts/staff-shots.ts` → artifacts/staff/. ONLY=day,night,carry,reduced,ember picks scenes.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from 'playwright-core';
import { CLUES, SITES } from '../engine/world/valley/layout';
import { launch, openGame, ROOT } from './lib/browser';

const dir = join(ROOT, 'artifacts', 'staff');
mkdirSync(dir, { recursive: true });
const only = process.env.ONLY?.split(',');
const wanted = (scene: string) => !only || only.includes(scene);
const session = await launch();

const shoot = (page: Page, name: string) => page.screenshot({ path: join(dir, `${name}.png`) });
const frames = (page: Page, count: number) =>
  page.evaluate(async (n) => {
    for (let i = 0; i < n; i++) await new Promise((next) => requestAnimationFrame(next));
  }, count);
const freeze = (page: Page, on: boolean) => page.evaluate((f) => window.__sage!.freeze(f), on);

/**
 * The lens set round her by her own heading: `turn` radians from straight ahead of her (0 looks at her face, π at
 * her back, π/2 from her left, the staff's side), `metres` away, `up` above her feet, looking at `aim` above them.
 */
async function lens(page: Page, turn: number, metres: number, up = 1.3, aim = 1.05) {
  await page.evaluate(
    ([t, m, u, a]) => {
      const { position, heading } = window.__sage!.state();
      const [x, y, z] = position as [number, number, number];
      const angle = heading + t!;
      window.__sage!.cameraPose([x + Math.sin(angle) * m!, y + u!, z + Math.cos(angle) * m!], [x, y + a!, z]);
    },
    [turn, metres, up, aim],
  );
  await frames(page, 3);
}

const SIDES = { front: 0, left: Math.PI / 2, back: Math.PI, right: -Math.PI / 2, quarter: 0.7 } as const;
async function allSides(page: Page, name: string, metres = 3.1) {
  for (const [side, turn] of Object.entries(SIDES)) {
    await lens(page, turn, metres);
    await shoot(page, `${name}-${side}`);
  }
}

/** a point `metres` ahead of her, `up` above the ground there */
const ahead = (page: Page, metres: number, up: number) =>
  page.evaluate(
    ([m, u]) => {
      const { position, heading } = window.__sage!.state();
      const x = position[0]! + Math.sin(heading) * m!;
      const z = position[2]! + Math.cos(heading) * m!;
      return [x, window.__sage!.groundAt(x, z) + u!, z] as const;
    },
    [metres, up],
  );

/** one cast at a point, stopped `after` frames later with the lens where the player's is, then seen from her left */
async function boltStills(page: Page, name: string, target: readonly [number, number, number]) {
  await page.evaluate(() => window.__sage!.cameraFollow());
  await page.waitForTimeout(700);
  // the staff arm at its furthest and the flash at the tip
  if (!(await page.evaluate(([x, y, z]) => window.__sage!.castOrbAt(x, y, z), target))) throw new Error(`${name}: the staff would not cast`);
  await frames(page, 4);
  await freeze(page, true);
  await shoot(page, `${name}-cast-follow`);
  await lens(page, Math.PI / 2 + 0.5, 3.4, 1.5, 1.3);
  await shoot(page, `${name}-cast-left`);
  await lens(page, 0.5, 2.6, 1.5, 1.3);
  await shoot(page, `${name}-cast-front`);
  await page.evaluate(() => window.__sage!.cameraFollow());
  await freeze(page, false);
  await page.waitForTimeout(900);

  // in flight, a few frames out
  await page.evaluate(([x, y, z]) => window.__sage!.castOrbAt(x, y, z), target);
  await frames(page, 9);
  await freeze(page, true);
  await shoot(page, `${name}-flight-follow`);
  // from her left and well back, so the whole streak crosses the frame
  await page.evaluate(() => {
    const { position, heading } = window.__sage!.state();
    const [x, y, z] = position as [number, number, number];
    const mid = [x + Math.sin(heading) * 6, y + 1.5, z + Math.cos(heading) * 6] as [number, number, number];
    window.__sage!.cameraPose([mid[0] + Math.sin(heading + Math.PI / 2) * 9, y + 2.2, mid[2] + Math.cos(heading + Math.PI / 2) * 9], mid);
  });
  await frames(page, 3);
  await shoot(page, `${name}-flight-side`);
  await page.evaluate(() => window.__sage!.cameraFollow());
  await freeze(page, false);
  await page.waitForTimeout(900);

  // the landing, two frames in, then a moment later as it fades
  const before = await page.evaluate(() => JSON.stringify(window.__sage!.lastOrbHit()));
  await page.evaluate(([x, y, z]) => window.__sage!.castOrbAt(x, y, z), target);
  await page.waitForFunction((b) => JSON.stringify(window.__sage!.lastOrbHit()) !== b, before, { timeout: 4000, polling: 'raf' }).catch(() => {});
  await frames(page, 2);
  await freeze(page, true);
  const hit = await page.evaluate(() => window.__sage!.lastOrbHit());
  console.log(`${name}: landed on ${JSON.stringify(hit)}`);
  await shoot(page, `${name}-impact-follow`);
  if (hit) {
    await page.evaluate((p) => {
      const { position } = window.__sage!.state();
      const [x, y, z] = position as [number, number, number];
      const dx = x - p.x;
      const dz = z - p.z;
      const len = Math.hypot(dx, dz) || 1;
      // four metres back toward her and a little to one side
      window.__sage!.cameraPose([p.x + (dx / len) * 4 - (dz / len) * 1.5, Math.max(p.y, y) + 1.4, p.z + (dz / len) * 4 + (dx / len) * 1.5], [p.x, p.y + 0.2, p.z]);
    }, hit.point);
    await frames(page, 3);
    await shoot(page, `${name}-impact-close`);
    await freeze(page, false);
    await frames(page, 7);
    await freeze(page, true);
    await shoot(page, `${name}-impact-close-later`);
  }
  await page.evaluate(() => window.__sage!.cameraFollow());
  await freeze(page, false);
}

try {
  if (wanted('day')) {
    const page = await session.newPage();
    await openGame(page, { scene: 'forest', spot: 'meadow', tod: 'golden', look: 'restored', powers: 'all' });
    await page.evaluate(() => window.__sage!.setOutfit('fairy'));
    await page.evaluate(([x, z]) => window.__sage!.place(x, z + 6, 0), [SITES.meadow.x, SITES.meadow.z] as const);
    await page.waitForTimeout(2500);
    await allSides(page, 'idle');
    await lens(page, Math.PI / 2 - 0.5, 1.1, 1.15, 1.02);
    await shoot(page, 'idle-hand-close');
    await lens(page, 0.9, 1.0, 1.75, 1.6);
    await shoot(page, 'idle-head-close');

    await page.evaluate(() => window.__sage!.walk(3, { moveY: 1 }));
    await page.waitForTimeout(900);
    await freeze(page, true);
    await allSides(page, 'walk');
    await freeze(page, false);
    await page.waitForTimeout(400);

    await page.evaluate(() => window.__sage!.walk(3, { moveY: 1, run: true }));
    await page.waitForTimeout(900);
    await freeze(page, true);
    await allSides(page, 'run');
    await freeze(page, false);
    await page.waitForTimeout(250);
    await freeze(page, true);
    await allSides(page, 'run-later');
    await freeze(page, false);
    await page.waitForTimeout(2600);

    await page.evaluate(() => window.__sage!.walk(0.5, { moveY: 1, jump: true }));
    await page.waitForTimeout(330);
    await freeze(page, true);
    await allSides(page, 'jump');
    await freeze(page, false);
    await page.waitForTimeout(1500);

    await page.evaluate(([x, z]) => window.__sage!.place(x, z + 6, 0), [SITES.meadow.x, SITES.meadow.z] as const);
    await page.waitForTimeout(500);
    await page.evaluate(() => window.__sage!.levitation(true, 4));
    await page.evaluate(() => window.__sage!.walk(4, { jump: true, jumpHeld: true }));
    await page.waitForTimeout(2600);
    await freeze(page, true);
    console.log(`floating: ${(await page.evaluate(() => window.__sage!.state())).movement}`);
    await allSides(page, 'float', 3.6);
    await freeze(page, false);
    await page.waitForTimeout(3500);

    await page.evaluate(([x, z]) => window.__sage!.place(x, z + 6, 0), [SITES.meadow.x, SITES.meadow.z] as const);
    await page.waitForTimeout(600);
    await boltStills(page, 'day', await ahead(page, 18, 0.1));
    const stats = await page.evaluate(() => window.__sage!.stats());
    console.log(`day: draw calls ${stats.drawCalls}, triangles ${stats.triangles}`);
  }

  if (wanted('night')) {
    const page = await session.newPage();
    await openGame(page, { scene: 'forest', spot: 'meadow', tod: 'night', look: 'restored', powers: 'all' });
    const clue = CLUES[1]!;
    const next = CLUES[2]!;
    await page.evaluate(() => {
      window.__sage!.setOutfit('fairy');
      window.__sage!.api.setLantern(true);
      window.__sage!.api.setFireflies(true);
    });
    // on the trail sixteen metres short of his third sign, which lies in a dark stretch, facing it
    const along = Math.hypot(next.x - clue.x, next.z - clue.z);
    const stand = { x: next.x - ((next.x - clue.x) / along) * 16, z: next.z - ((next.z - clue.z) / along) * 16 };
    await page.evaluate(([x, z, yaw]) => window.__sage!.place(x, z, yaw), [stand.x, stand.z, Math.atan2(next.x - stand.x, -(next.z - stand.z))] as const);
    await page.waitForTimeout(2500);
    await allSides(page, 'night-idle');
    await page.evaluate(() => window.__sage!.cameraFollow());
    await page.waitForTimeout(600);
    await shoot(page, 'night-follow');
    await boltStills(page, 'night', [next.x, (await page.evaluate(([x, z]) => window.__sage!.groundAt(x, z), [next.x, next.z] as const)) + 0.1, next.z]);
  }

  if (wanted('carry')) {
    // the right hand still carries: a word-stone in it, the staff in the left, standing and walking
    const page = await session.newPage();
    await openGame(page, { scene: 'forest', spot: 'meadow', tod: 'golden', look: 'restored', powers: 'all' });
    await page.evaluate(() => window.__sage!.setOutfit('fairy'));
    const at = { x: SITES.meadow.x, z: SITES.meadow.z + 6 };
    await page.evaluate(([x, z]) => window.__sage!.place(x, z, 0), [at.x, at.z] as const);
    await page.waitForTimeout(1500);
    await page.evaluate(([x, z]) => {
      const spots = [0, 1, 2, 3, 4].map((i) => ({ x: x + 1 + i * 0.8, z: z - 2 }));
      window.__sage!.api.setWordStones({ stones: spots.map((spot) => ({ ...spot, word: 'home' })), places: spots.map((spot) => ({ x: spot.x, z: spot.z - 3 })), stand: { x, z } });
      window.__sage!.api.liftWordStone(0);
    }, [at.x, at.z] as const);
    await page.waitForTimeout(1500);
    for (const side of ['front', 'quarter', 'right'] as const) {
      await lens(page, SIDES[side], 3.1);
      await shoot(page, `carry-idle-${side}`);
    }
    await page.evaluate(() => window.__sage!.walk(3, { moveY: 1 }));
    await page.waitForTimeout(900);
    await freeze(page, true);
    for (const side of ['front', 'right'] as const) {
      await lens(page, SIDES[side], 3.1);
      await shoot(page, `carry-walk-${side}`);
    }
    await freeze(page, false);
  }

  if (wanted('reduced')) {
    // with reduced motion the flash and the burst fade where they are: no sparks, no ring
    const page = await session.newPage();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openGame(page, { scene: 'forest', spot: 'meadow', tod: 'golden', look: 'restored', powers: 'all' });
    await page.evaluate(() => window.__sage!.setOutfit('fairy'));
    await page.evaluate(([x, z]) => window.__sage!.place(x, z + 6, 0), [SITES.meadow.x, SITES.meadow.z] as const);
    await page.waitForTimeout(2000);
    await boltStills(page, 'reduced', await ahead(page, 18, 0.1));
  }

  if (wanted('ember')) {
    // before the forest changes her nothing is different: no staff, and the slow orb from her hand
    const page = await session.newPage();
    await openGame(page, { scene: 'forest', spot: 'meadow', tod: 'golden', look: 'restored', powers: 'all' });
    await page.evaluate(([x, z]) => window.__sage!.place(x, z + 6, 0), [SITES.meadow.x, SITES.meadow.z] as const);
    await page.waitForTimeout(2000);
    await lens(page, SIDES.quarter, 3.1);
    await shoot(page, 'ember-idle-quarter');
    await page.evaluate(() => window.__sage!.cameraFollow());
    await page.waitForTimeout(600);
    const target = await ahead(page, 9, 0.1);
    await page.evaluate(([x, y, z]) => window.__sage!.castOrbAt(x, y, z), target);
    await page.waitForTimeout(450);
    await freeze(page, true);
    await shoot(page, 'ember-flight-follow');
    await freeze(page, false);
    await page.waitForFunction(() => window.__sage!.lastOrbHit() !== null, undefined, { timeout: 4000 });
    await shoot(page, 'ember-landed-follow');
    console.log(`ember: landed on ${JSON.stringify(await page.evaluate(() => window.__sage!.lastOrbHit()))}`);
  }
} finally {
  console.log(session.console.slice(0, 12).join('\n') || 'no console errors');
  await session.browser.close();
}
