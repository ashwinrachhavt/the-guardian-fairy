/** The keeper by day and close, front and side, for judging his figure and pose: `BASE_URL=... pnpm tsx scripts/keeper-look.ts [pose]` → artifacts/keeper/look-*.png. */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DEN } from '../engine/world/valley/layout';
import { launch, openGame, ROOT } from './lib/browser';

const dir = join(ROOT, 'artifacts', 'keeper');
mkdirSync(dir, { recursive: true });
const pose = (process.argv[2] ?? 'turned') as 'hunched' | 'turned' | 'open';
const tune = JSON.parse(process.env.TUNE ?? '{}') as Record<string, [number, number, number]>;
const session = await launch();
const page = await session.newPage();
await openGame(page, { spot: 'falls', look: 'restored', tod: process.env.TOD ?? 'golden' });
await page.waitForTimeout(2500);
const views = { front: [0.5, 1.5, 3.3], side: [3.4, 1.4, 0.4], back: [-1.4, 1.7, -3.0] } as const;
for (const [view, at] of Object.entries(views)) {
  await page.evaluate(
    ([x, z, p, t, ax, ay, az]) => {
      const sage = window.__sage!;
      sage.keeperPose(p as 'hunched' | 'turned' | 'open');
      sage.keeperTune(t as Record<string, [number, number, number]>);
      sage.place((x as number) + 3.5, (z as number) + 4.5, 0.5);
      const y = sage.state().position[1]!;
      sage.cameraPose([(x as number) + (ax as number), y + (ay as number), (z as number) + (az as number)], [x as number, y + 1.2, z as number]);
    },
    [DEN.x, DEN.z, pose, tune, ...at] as const,
  );
  await page.waitForTimeout(3000);
  await page.screenshot({ path: join(dir, `look-${pose}-${view}.png`) });
}
console.log(session.console.slice(0, 6).join('\n') || 'no console errors');
await session.browser.close();
