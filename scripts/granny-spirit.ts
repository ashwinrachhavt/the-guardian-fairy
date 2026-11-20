/**
 * Captures Granny's spirit at dawn from the game's own camera, with Sage where the chickadee leads her:
 * `BASE_URL=... pnpm tsx scripts/granny-spirit.ts [prefix]`. Writes `<prefix>-gathering.png` (mid-gather) and
 * `<prefix>.png` (the settled pose) into artifacts/granny/.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { SPOTS } from '../engine/world/valley/layout';
import { launch, openGame, ROOT } from './lib/browser';

const prefix = process.argv[2] ?? 'after';
const dir = join(ROOT, 'artifacts', 'granny');
mkdirSync(dir, { recursive: true });
const spot = { x: SPOTS.falls!.x + 1.5, z: SPOTS.falls!.z - 6 };
const session = await launch();
try {
  const page = await session.newPage();
  await openGame(page, { spot: 'falls', look: 'restored', tod: 'dawn', tier: 'high' });
  await page.evaluate(([x, z]) => {
    const sage = window.__sage!;
    sage.setOutfit('fairy');
    sage.place(x!, z!, Math.PI * 0.7);
    sage.api.grannyAppear({ x: x!, z: z! }, 600);
  }, [spot.x, spot.z]);
  // she gathers over ~4.5 s and the lens settles in 5 s
  await page.waitForTimeout(2200);
  await page.screenshot({ path: join(dir, `${prefix}-gathering.png`) });
  await page.waitForTimeout(6000);
  await page.screenshot({ path: join(dir, `${prefix}.png`) });
  console.log(session.console.slice(0, 8).join('\n') || 'no console errors');
  console.log(`shots in ${dir}`);
} finally {
  await session.browser.close();
}
