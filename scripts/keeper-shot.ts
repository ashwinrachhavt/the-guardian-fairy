/** The keeper at his den, in each pose, by night: `BASE_URL=... pnpm tsx scripts/keeper-shot.ts` → artifacts/keeper/. */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DEN } from '../engine/world/valley/layout';
import { launch, openGame, ROOT } from './lib/browser';

const dir = join(ROOT, 'artifacts', 'keeper');
mkdirSync(dir, { recursive: true });
const session = await launch();
const page = await session.newPage();
await openGame(page, { spot: 'falls', look: 'hollow', tod: 'night' });
await page.waitForTimeout(2500);
for (const pose of ['hunched', 'turned', 'open'] as const) {
  await page.evaluate(
    ([x, z, p]) => {
      const sage = window.__sage!;
      sage.keeperPose(p as 'hunched' | 'turned' | 'open');
      sage.place(x + 3.2, z + 5.4, 0.5);
      const y = sage.state().position[1]!;
      sage.cameraPose([x + 2.6, y + 1.5, z + 6.6], [x, y + 1.15, z]);
    },
    [DEN.x, DEN.z, pose] as const,
  );
  await page.waitForTimeout(3200);
  await page.screenshot({ path: join(dir, `${pose}.png`) });
}
console.log(session.console.slice(0, 6).join('\n') || 'no console errors');
await session.browser.close();
