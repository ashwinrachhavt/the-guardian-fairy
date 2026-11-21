/**
 * Stills and checks of the three keepsakes (game/keepsakes.ts): a bark boat set on the running creek, the lantern lit
 * with Granny's lighter at nightfall, and a memory light by the keeper's trail taken in her hand. Needs a running
 * server; writes to artifacts/missions/keepsakes/.
 *
 *   BASE_URL=http://localhost:3131 pnpm tsx scripts/keepsakes.ts
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { KEEPSAKES } from '../content/keepsakes';
import { creekX } from '../engine/world/valley/layout';
import { BOAT_BANK, MEMORY_LIGHT_SPOTS } from '../game/keepsakes';
import { initialState, SAVE_VERSION } from '../game/story/state';
import { launch, openGame, ROOT } from './lib/browser';

const dir = join(ROOT, 'artifacts', 'missions', 'keepsakes');
mkdirSync(dir, { recursive: true });
const tier = process.env.TIER ?? 'high';
const { browser, newPage, console: log } = await launch();
const healedRiver = { ...initialState('forest'), saveVersion: SAVE_VERSION, riverBeat: 'transformed', verseMended: true, stonesPlaced: [0, 1, 2, 3, 4] };
const facing = (from: { x: number; z: number }, to: { x: number; z: number }) => Math.atan2(to.x - from.x, -(to.z - from.z));

async function open(save: Record<string, unknown> & { chapter: string }) {
  const page = await newPage();
  await page.addInitScript((s) => window.localStorage.setItem('sage.story', s), JSON.stringify(save));
  await openGame(page, { story: '1', ai: 'off', hud: '1', tier });
  await page.waitForFunction((chapter) => window.__story?.().chapter === chapter, save.chapter, { timeout: 30_000 });
  await page.waitForTimeout(2500);
  return page;
}

try {
  // the boat: the creek runs from the grove chapter on
  let page = await open({ ...healedRiver, chapter: 'grove' });
  const still = (name: string) => page.screenshot({ path: join(dir, `${name}.png`) });
  const bank = { x: BOAT_BANK.x + 0.7, z: BOAT_BANK.z - 0.4 };
  await page.evaluate(([x, z, yaw]) => window.__sage!.place(x, z, yaw), [bank.x, bank.z, facing(bank, { x: creekX(BOAT_BANK.z + 6), z: BOAT_BANK.z + 6 })] as const);
  await page.getByText(KEEPSAKES.boat.prompt).waitFor({ timeout: 8000 });
  await page.keyboard.press('e');
  await page.getByText(KEEPSAKES.boat.lines[0], { exact: false }).waitFor({ timeout: 5000 });
  await page.waitForTimeout(1800);
  await still('boat-1-set');
  await page.getByText(KEEPSAKES.boat.lines[3], { exact: false }).waitFor({ timeout: 20_000 });
  await still('boat-2-it-remembers');
  console.log('the boat is set and all four lines are said');

  // nightfall: the lantern waits for the lighter
  page = await open({ ...healedRiver, chapter: 'keeper', outfit: 'fairy', pagesFound: [0, 1, 2, 3, 4], voices: { holding: { deer: 'deer', frog: 'frog', raven: 'raven', hummingbird: 'hummingbird' }, carried: null, misses: 0 }, powers: { listen: true, orb: true, levitate: true } });
  await page.getByText(KEEPSAKES.lighter.prompt).waitFor({ timeout: 8000 });
  await still('lighter-1-unlit');
  await page.keyboard.press('e');
  await page.getByText(KEEPSAKES.lighter.line, { exact: false }).waitFor({ timeout: 6000 });
  await page.waitForTimeout(1500);
  await still('lighter-2-lit');
  console.log('the lantern is lit with the lighter and Granny’s line is said');

  // a memory light by the trail
  const light = MEMORY_LIGHT_SPOTS[0]!;
  const from = { x: light.x + 3.5, z: light.z + 3.5 };
  await page.evaluate(([x, z, yaw]) => window.__sage!.place(x, z, yaw), [from.x, from.z, facing(from, light)] as const);
  await page.waitForTimeout(2000);
  await still('light-1-by-the-trail');
  const near = { x: light.x + 1.2, z: light.z + 1.2 };
  await page.evaluate(([x, z, yaw]) => window.__sage!.place(x, z, yaw), [near.x, near.z, facing(near, light)] as const);
  await page.getByText(KEEPSAKES.fireflies.prompt).waitFor({ timeout: 8000 });
  await page.keyboard.press('e');
  await page.waitForTimeout(700);
  await still('light-2-coming');
  await page.getByText(KEEPSAKES.fireflies.lines[0], { exact: false }).waitFor({ timeout: 6000 });
  await still('light-3-the-moment');
  console.log('a memory light comes to her hand and shows its moment');
  if (log.length) console.log(log.slice(0, 10).join('\n'));
} finally {
  await browser.close();
}
console.log(`keepsake stills in ${dir}`);
