/** Captures Granny's spirit at dawn from the game's own camera: `BASE_URL=... pnpm tsx scripts/granny-spirit.ts`. */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch, openGame, ROOT } from './lib/browser';

const dir = join(ROOT, 'artifacts', 'granny-spirit');
mkdirSync(dir, { recursive: true });
const session = await launch();
const page = await session.newPage();
await openGame(page, { spot: 'falls', look: 'restored', tod: 'dawn' });
await page.evaluate(() => {
  const sage = window.__sage!;
  sage.setOutfit('fairy');
  const [x, , z] = sage.state().position as [number, number, number];
  sage.grannyAppear({ x: x + 1.5, z: z - 6 }, 600);
});
for (const [name, seconds] of [['gathering', 1.5], ['whole', 8.5]] as const) {
  await page.waitForTimeout(seconds * 1000);
  await page.screenshot({ path: join(dir, `${name}.png`) });
  if (name === 'whole') await page.screenshot({ path: join(dir, 'detail.png'), clip: { x: 560, y: 160, width: 800, height: 700 } });
}
console.log(session.console.slice(0, 8).join('\n') || 'no console errors');
console.log(`shots in ${dir}`);
await session.browser.close();
