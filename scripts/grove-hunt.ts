/**
 * Stills of the second trial's hunt: each of the five things where it is hidden, from 5 m off on the grove's side, and
 * each again close. Prints how far each lies from the grove's middle. Needs a running server; writes to
 * artifacts/missions/hunt/.
 *
 *   BASE_URL=http://localhost:3131 pnpm tsx scripts/grove-hunt.ts
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { GROVE_RIDDLES } from '../content/trials';
import { NOTE_PAGE_SPOTS, SITES } from '../engine/world/valley/layout';
import { initialState, SAVE_VERSION } from '../game/story/state';
import { launch, openGame, ROOT } from './lib/browser';

const dir = join(ROOT, 'artifacts', 'missions', 'hunt');
mkdirSync(dir, { recursive: true });
const { browser, newPage, console: log } = await launch();
const page = await newPage();
const grove = SITES.glassGrove;
try {
  const save = { ...initialState('forest'), saveVersion: SAVE_VERSION, chapter: 'grove', riverBeat: 'transformed', verseMended: true, stonesPlaced: [0, 1, 2, 3, 4] };
  await page.addInitScript((s) => window.localStorage.setItem('sage.story', s), JSON.stringify(save));
  await openGame(page, { story: '1', ai: 'off', hud: '1', tier: process.env.TIER ?? 'high' });
  await page.waitForFunction(() => window.__story?.().chapter === 'grove' && window.__sage!.groveObjects().lying.length === 5, undefined, { timeout: 30_000 });
  const things = await page.evaluate(() => window.__sage!.groveObjects().lying);
  for (const thing of things) {
    const away = Math.hypot(thing.x - grove.x, thing.z - grove.z);
    console.log(`${thing.kind}: ${away.toFixed(0)} m from the grove's middle, at ${thing.x.toFixed(1)}, ${thing.z.toFixed(1)}`);
    // from the grove's side, looking out at it
    const [ux, uz] = [(grove.x - thing.x) / away, (grove.z - thing.z) / away];
    for (const [name, metres] of [['far', 5], ['near', 1.4]] as const) {
      const from = { x: thing.x + ux * metres, z: thing.z + uz * metres };
      await page.evaluate(([x, z, yaw]) => window.__sage!.place(x, z, yaw), [from.x, from.z, Math.atan2(thing.x - from.x, -(thing.z - from.z))] as const);
      await page.waitForTimeout(1800);
      await page.screenshot({ path: join(dir, `${thing.kind}-${name}.png`) });
    }
  }
  // a tree says its riddle as she walks up, and where to look when she asks it again
  const tree = NOTE_PAGE_SPOTS[0]!;
  const toMiddle = Math.hypot(grove.x - tree.x, grove.z - tree.z);
  const beside = { x: tree.x + ((grove.x - tree.x) / toMiddle) * 1.6, z: tree.z + ((grove.z - tree.z) / toMiddle) * 1.6 };
  await page.evaluate(([x, z, yaw]) => window.__sage!.place(x, z, yaw), [beside.x, beside.z, Math.atan2(tree.x - beside.x, -(tree.z - beside.z))] as const);
  await page.getByText(GROVE_RIDDLES[0]!.ask, { exact: false }).waitFor({ timeout: 8000 });
  await page.keyboard.press('e');
  await page.getByText(GROVE_RIDDLES[0]!.where, { exact: false }).waitFor({ timeout: 8000 });
  await page.screenshot({ path: join(dir, 'tree-says-where.png') });
  console.log('asked again, the tree says where to look');
  if (log.length) console.log(log.slice(0, 10).join('\n'));
} finally {
  await browser.close();
}
console.log(`hunt stills in ${dir}`);
