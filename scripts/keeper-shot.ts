/** The keeper at his den, in each pose, by night: `BASE_URL=... pnpm tsx scripts/keeper-shot.ts` → artifacts/keeper/. */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DEN } from '../engine/world/valley/layout';
import { launch, openGame, ROOT } from './lib/browser';

const dir = join(ROOT, 'artifacts', 'keeper');
mkdirSync(dir, { recursive: true });
const session = await launch();
const page = await session.newPage();
await openGame(page, { spot: 'falls', look: 'restored', tod: process.env.TOD ?? 'golden' });
await page.waitForTimeout(2500);
/** where the lens stands, as [x, metres above the cave's floor, z] from the den: his front, each side, and behind him */
const views = { front: [1.2, 1.5, 5.2], quarter: [4.4, 1.6, 3.4], side: [5.2, 1.5, 0.2], back: [2.4, 1.7, -3.2] } as const;
for (const pose of ['hunched', 'turned', 'open'] as const) {
  for (const [view, at] of Object.entries(views)) {
    if (pose !== 'turned' && view !== 'front') continue;
    await page.evaluate(
      ([x, z, p, ax, ay, az]) => {
        const sage = window.__sage!;
        sage.keeperPose(p as 'hunched' | 'turned' | 'open');
        // she stands out of the picture, on the cave's floor
        sage.place(x - 4.5, z + 3.5, 0.5);
        const y = sage.state().position[1]!;
        sage.cameraPose([x + (ax as number), y + (ay as number), z + (az as number)], [x, y + 1.3, z]);
      },
      [DEN.x, DEN.z, pose, ...at] as const,
    );
    await page.waitForTimeout(3200);
    await page.screenshot({ path: join(dir, `${pose}-${view}.png`) });
  }
}
console.log(session.console.slice(0, 6).join('\n') || 'no console errors');
await session.browser.close();
