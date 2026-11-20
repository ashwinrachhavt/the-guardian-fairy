/**
 * Stills of floating as the player sees it: from the follow camera standing, rising, hovering and gliding, plus a
 * close side view of her pose in the hover. Frames go to artifacts/levitate-v2/<LABEL>/ (default: after) and the
 * follow camera's distance from her is printed for each, so the pull-back can be read off.
 *
 *   BASE_URL=http://localhost:3126 LABEL=after pnpm tsx scripts/levitate-follow.ts
 */
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import type { Page } from 'playwright-core';
import { launch, openGame, ROOT } from './lib/browser';

const dir = join(ROOT, 'artifacts', 'levitate-v2', process.env.LABEL ?? 'after');
mkdirSync(dir, { recursive: true });
const { browser, newPage } = await launch();

const shoot = (page: Page, name: string) => page.screenshot({ path: join(dir, `${name}.png`), clip: { x: 260, y: 40, width: 1400, height: 1000 } });
const arm = (page: Page) =>
  page.evaluate(() => {
    const s = window.__sage!.state();
    const [px, py, pz] = s.position;
    const [cx, cy, cz] = s.camera;
    return { distance: Math.hypot(cx! - px!, cy! - py! - 1.45, cz! - pz!), above: cy! - py!, movement: s.movement };
  });

try {
  const page = await newPage();
  await openGame(page, { scene: 'forest', spot: 'trailhead', tod: 'morning', hud: '0', look: 'restored' });
  await page.evaluate(() => window.__sage!.levitation(true, 4));
  await page.evaluate(() => window.__sage!.teleport('trailhead'));
  await page.evaluate(() => window.__sage!.cameraFollow());
  await page.waitForTimeout(1500);
  const report = async (name: string) => {
    await shoot(page, name);
    const a = await arm(page);
    console.log(`${name}: ${a.movement}, camera ${a.distance.toFixed(2)} m from her pivot, ${a.above.toFixed(2)} m above her feet`);
  };
  await report('0-standing');
  await page.evaluate(() => window.__sage!.walk(30, { jump: true, jumpHeld: true }));
  await page.waitForTimeout(900);
  await report('1-rising');
  await page.waitForTimeout(2600);
  for (let i = 0; i < 4; i++) {
    await report(`2-hover-${i}`);
    await page.waitForTimeout(650);
  }
  await page.waitForTimeout(2600);
  // a close side view of the hover, for the shape of her body
  await page.evaluate(() => {
    const [px, py, pz] = window.__sage!.state().position;
    window.__sage!.cameraPose([px! + 3.4, py! + 1.1, pz! + 0.6], [px!, py! + 0.85, pz!]);
  });
  await page.waitForTimeout(300);
  await shoot(page, '3-hover-side');
  await page.evaluate(() => {
    const [px, py, pz] = window.__sage!.state().position;
    window.__sage!.cameraPose([px! + 0.4, py! + 1.3, pz! - 3.4], [px!, py! + 0.85, pz!]);
  });
  await page.waitForTimeout(300);
  await shoot(page, '3-hover-front');
  await page.evaluate(() => window.__sage!.cameraFollow());
  await page.waitForTimeout(400);
  // let go and drift forward: the glide, from the follow camera
  await page.evaluate(() => window.__sage!.walk(8, { moveY: 1 }));
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(600);
    await report(`4-glide-${i}`);
  }
  await page.waitForTimeout(2500);
  await report('5-landed');
  console.log(`frames in ${dir}`);
} finally {
  await browser.close();
}
