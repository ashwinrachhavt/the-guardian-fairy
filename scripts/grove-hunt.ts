/**
 * Stills of the second trial's hunt: each of the five things where it is hidden across the valley, from 7 m off on the
 * side she comes from and again close, with Sage beside it for scale. Prints how far each lies from its tree. Then a
 * tree says its riddle and, asked again, where to look. Needs a running server; writes to artifacts/missions/hunt/.
 *
 *   BASE_URL=http://localhost:3141 pnpm tsx scripts/grove-hunt.ts
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { GROVE_RIDDLES } from '../content/trials';
import { NOTE_PAGE_SPOTS, SITES } from '../engine/world/valley/layout';
import { GROVE_ANSWERS } from '../game/groveObjects';
import { initialState, SAVE_VERSION } from '../game/story/state';
import { launch, openGame, ROOT } from './lib/browser';
import { towardTrail } from './lib/hunt';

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
    const tree = NOTE_PAGE_SPOTS[GROVE_ANSWERS.indexOf(thing.kind)]!;
    console.log(`${thing.kind}: at ${thing.x.toFixed(1)}, ${thing.z.toFixed(1)}, ${Math.hypot(thing.x - tree.x, thing.z - tree.z).toFixed(0)} m from its tree`);
    const [ux, uz] = towardTrail(thing);
    for (const [name, metres, height] of [['far', 7, 2.4], ['near', 2.6, 1.3]] as const) {
      await page.evaluate(
        ([x, z, ux, uz, metres, height]) => {
          const sage = window.__sage!;
          // she stands a step to one side of it, facing it; the camera looks past her from the trail's side
          sage.place(x - uz * 1.5 + ux * 0.4, z + ux * 1.5 + uz * 0.4, Math.atan2(uz, -ux));
          const y = sage.groundAt(x, z);
          sage.cameraPose([x + ux * metres, y + height, z + uz * metres], [x, y + 0.2, z]);
        },
        [thing.x, thing.z, ux, uz, metres, height] as const,
      );
      await page.waitForTimeout(1800);
      await page.screenshot({ path: join(dir, `${thing.kind}-${name}.png`) });
    }
  }
  // a tree says its riddle as she walks up, and where to look when she asks it again
  const riddlePage = await newPage();
  await riddlePage.addInitScript((s) => window.localStorage.setItem('sage.story', s), JSON.stringify(save));
  await openGame(riddlePage, { story: '1', ai: 'off', hud: '1', tier: process.env.TIER ?? 'high' });
  await riddlePage.waitForFunction(() => window.__story?.().chapter === 'grove' && window.__sage!.groveObjects().lying.length === 5, undefined, { timeout: 30_000 });
  for (const [i, tree] of NOTE_PAGE_SPOTS.entries()) {
    const toMiddle = Math.hypot(grove.x - tree.x, grove.z - tree.z);
    const beside = { x: tree.x + ((grove.x - tree.x) / toMiddle) * 1.6, z: tree.z + ((grove.z - tree.z) / toMiddle) * 1.6 };
    await riddlePage.evaluate(([x, z, yaw]) => window.__sage!.place(x, z, yaw), [beside.x, beside.z, Math.atan2(tree.x - beside.x, -(tree.z - beside.z))] as const);
    await riddlePage.getByText(GROVE_RIDDLES[i]!.ask, { exact: false }).waitFor({ timeout: 8000 });
    await riddlePage.keyboard.press('e');
    await riddlePage.getByText(GROVE_RIDDLES[i]!.where, { exact: false }).waitFor({ timeout: 8000 });
    await riddlePage.screenshot({ path: join(dir, `tree-${i}-says-where.png`) });
  }
  console.log('asked again, each tree says where to look');
  if (log.length) console.log(log.slice(0, 10).join('\n'));
} finally {
  await browser.close();
}
console.log(`hunt stills in ${dir}`);
