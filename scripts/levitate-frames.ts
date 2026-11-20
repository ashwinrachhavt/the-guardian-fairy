/**
 * Stills of the movement states (DECISIONS E15, E22): a plain jump onto a rock, unchanged; then, with the levitation
 * power, the rise to the ceiling, the hover and the glide down. Last, a scripted check that levitating cannot cross
 * the mist wall. Frames go to artifacts/levitate/; the run fails if any check does.
 */
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import type { Page } from 'playwright-core';
import { launch, openGame, ROOT } from './lib/browser';

const dir = join(ROOT, 'artifacts', 'levitate');
mkdirSync(dir, { recursive: true });
const { browser, newPage } = await launch();

const state = (page: Page) => page.evaluate(() => window.__sage!.state());
const shoot = (page: Page, name: string) => page.screenshot({ path: join(dir, `${name}.png`), clip: { x: 360, y: 40, width: 1200, height: 1000 } });
const sideCamera = (page: Page, back: number, up: number, aimUp: number) =>
  page.evaluate(([b, u, a]) => {
    const [px, py, pz] = window.__sage!.state().position;
    window.__sage!.cameraPose([px! + b!, py! + u!, pz! + 1], [px!, py! + a!, pz!]);
  }, [back, up, aimUp]);
const failures: string[] = [];
const check = (ok: boolean, what: string) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failures.push(what);
};

try {
  const page = await newPage();
  await openGame(page, { scene: 'forest', spot: 'trailhead', tod: 'morning', hud: '0', look: 'restored' });

  // 1. a plain jump onto a rock: the nearest solid that stands too high to walk onto
  const rock = await page.evaluate(() => window.__sage!.solidsNear(40).find((s) => s.rise > 0.4 && s.rise < 0.85) ?? null);
  check(rock !== null, 'a rock to jump onto near the trailhead');
  if (rock) {
    const start = await state(page);
    const [sx, , sz] = start.position;
    // stand 1.3 m short of the rock, facing it
    const dx = rock.x - sx!;
    const dz = rock.z - sz!;
    const len = Math.hypot(dx, dz);
    const ux = dx / len;
    const uz = dz / len;
    const yaw = Math.atan2(ux, -uz);
    await page.evaluate(([x, z, y]) => window.__sage!.place(x!, z!, y!), [rock.x - ux * 1.3, rock.z - uz * 1.3, yaw]);
    await page.waitForTimeout(300);
    const before = (await state(page)).position[1]!;
    await page.evaluate(([x, z]) => {
      const [px, py, pz] = window.__sage!.state().position;
      // camera behind her and to one side, looking along the jump
      window.__sage!.cameraPose([px! - x! * 3.2 - z! * 2.4, py! + 1.9, pz! - z! * 3.2 + x! * 2.4], [px! + x! * 0.9, py! + 0.5, pz! + z! * 0.9]);
    }, [ux, uz]);
    await page.waitForTimeout(500);
    await page.evaluate(() => window.__sage!.walk(0.5, { moveY: 1, jump: true }));
    for (let i = 0; i < 10; i++) {
      await shoot(page, `1-jump-${String(i).padStart(2, '0')}`);
      await page.waitForTimeout(100);
    }
    await page.waitForTimeout(600);
    const after = await state(page);
    console.log(`  rock rise ${rock.rise.toFixed(2)} m; she rose ${(after.position[1]! - before).toFixed(2)} m, now ${after.movement}`);
    check(after.movement === 'grounded' && after.position[1]! - before > 0.3, 'the plain jump lands her on the rock');
  }

  // 2. without the power, holding Space is still a hop
  await page.evaluate(() => window.__sage!.teleport('trailhead'));
  await page.waitForTimeout(400);
  const ground0 = (await state(page)).position[1]!;
  await page.evaluate(() => window.__sage!.walk(1.5, { jump: true, jumpHeld: true }));
  let peak = ground0;
  for (let i = 0; i < 15; i++) {
    peak = Math.max(peak, (await state(page)).position[1]!);
    await page.waitForTimeout(80);
  }
  check(peak - ground0 < 1.1, `without the power, holding Space is a hop (peak ${(peak - ground0).toFixed(2)} m)`);
  await page.waitForTimeout(600);

  // 3. levitate: rise, hover, glide
  await page.evaluate(() => window.__sage!.levitation(true, 4));
  await page.evaluate(() => window.__sage!.teleport('trailhead'));
  await page.waitForTimeout(500);
  const base = (await state(page)).position[1]!;
  await sideCamera(page, 9, 2.6, 2.2);
  await page.waitForTimeout(400);
  // a hop, and Space stays down through the top of it
  await page.evaluate(() => window.__sage!.walk(30, { jump: true, jumpHeld: true }));
  let highest = 0;
  for (let i = 0; i < 12; i++) {
    const s = await state(page);
    highest = Math.max(highest, s.position[1]! - base);
    await shoot(page, `2-rise-${String(i).padStart(2, '0')}`);
    await page.waitForTimeout(300);
  }
  const hover = await state(page);
  console.log(`  hovering at ${(hover.position[1]! - base).toFixed(2)} m (${hover.movement})`);
  check(hover.movement === 'levitating' && hover.position[1]! - base > 3.5, 'holding Space lifts her near the 4 m ceiling');
  check(highest <= 4.05, `she never passes the ceiling (highest ${highest.toFixed(2)} m)`);
  await shoot(page, '3-hover');
  // let go and steer forward: a slow glide, with the camera following her as in play
  await page.evaluate(() => {
    window.__sage!.cameraFollow();
    window.__sage!.walk(8, { moveY: 1 });
  });
  let landedAfter = -1;
  const t0 = Date.now();
  for (let i = 0; i < 14; i++) {
    const s = await state(page);
    if (i === 3) check(s.movement === 'gliding', `letting go glides (${s.movement})`);
    const under = await page.evaluate(([x, z]) => window.__sage!.groundAt(x!, z!), [s.position[0]!, s.position[2]!]);
    console.log(`  glide ${i}: ${(s.position[1]! - under).toFixed(2)} m above the ground, ${s.movement}`);
    if (s.movement === 'grounded' && landedAfter < 0) landedAfter = (Date.now() - t0) / 1000;
    await shoot(page, `4-glide-${String(i).padStart(2, '0')}`);
    await page.waitForTimeout(350);
  }
  console.log(`  landed after about ${landedAfter.toFixed(1)} s of glide`);
  check(landedAfter > 2.5, 'the glide down is slow (more than 2.5 s from 4 m)');
  check((await state(page)).wisps > 20, 'petals and motes fall under her while she floats');

  // 4. the mist wall holds at any height
  await page.close();
  const story = await newPage();
  // a new story begun in the forest: chapter 1 puts the mist wall up the valley
  await openGame(story, { story: '1', start: 'forest', new: '1', ai: 'off', hud: '0' }, 150);
  await story.waitForFunction(() => window.__sage!.state().mistFront !== null, undefined, { timeout: 30_000 }).catch(() => undefined);
  const mist = (await state(story)).mistFront;
  check(mist !== null, `chapter 1 has a mist wall (${mist})`);
  if (mist !== null) {
    await story.evaluate(() => window.__sage!.levitation(true, 8));
    const [mx] = (await state(story)).position;
    await story.evaluate(([x, z]) => window.__sage!.place(x!, z!, 0), [mx!, mist + 6]);
    await story.waitForTimeout(400);
    await story.evaluate(() => window.__sage!.walk(30, { jump: true, jumpHeld: true, moveY: 1, run: true }));
    await story.waitForTimeout(5300);
    const end = await state(story);
    const groundThere = await story.evaluate(() => window.__sage!.groundAt(window.__sage!.state().position[0]!, window.__sage!.state().position[2]!));
    console.log(`  mist at z=${mist.toFixed(1)}; she stopped at z=${end.position[2]!.toFixed(1)}, ${(end.position[1]! - groundThere).toFixed(1)} m up, ${end.movement}`);
    check(end.movement === 'levitating' && end.position[1]! - groundThere > 3, 'she was high in the air, pushing at the mist');
    await shoot(story, '5-mist-wall');
    check(end.position[2]! >= mist + 1, 'levitating she cannot cross the mist wall');
  }
  console.log(`frames in ${dir}`);
} finally {
  await browser.close();
}
if (failures.length) {
  console.error(`${failures.length} check(s) failed`);
  process.exit(1);
}
