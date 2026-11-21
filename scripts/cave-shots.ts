/**
 * Stills of the keeper's cave behind the falls, by night with the keeper home and by day: from the trail, from the
 * pool's edge, through the mouth, and from inside looking out. `BASE_URL=... pnpm tsx scripts/cave-shots.ts` →
 * artifacts/cave/. TIER=low for the low tier.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DEN, DEN_CAVE, DEN_LEDGE, PLUNGE_POOL } from '../engine/world/valley/layout';
import { launch, openGame, ROOT } from './lib/browser';

const dir = join(ROOT, 'artifacts', 'cave');
mkdirSync(dir, { recursive: true });
const session = await launch();
/** [name, where Sage stands (x from the den, z), lens (x from the den, metres above her feet, z), what it looks at (x, metres above the pool's bank, z)] */
const views = [
  ['1-from-the-trail', [-6, PLUNGE_POOL.z + 12], [-5, 2.2, PLUNGE_POOL.z + 17], [0, 4.5, DEN_CAVE.lipZ]],
  ['2-at-the-pool', [-4.5, PLUNGE_POOL.z + 3], [-5.5, 1.8, PLUNGE_POOL.z + 7.5], [0, 4.5, DEN_CAVE.lipZ - 2]],
  ['3-from-the-east-bank', [7, PLUNGE_POOL.z + 2], [10, 2.4, PLUNGE_POOL.z + 6], [0, 5, DEN_CAVE.lipZ - 1]],
  ['4-through-the-mouth', [3.8, DEN_LEDGE.z + DEN_LEDGE.halfZ - 1.2], [4.4, 1.6, DEN_CAVE.lipZ + 1.5], [-0.5, 4.3, DEN.z]],
  ['5-inside-looking-out', [1.5, DEN.z + 1.5], [0.5, 1.7, DEN.z - 2.5], [1, 4.2, DEN_CAVE.lipZ + 4]],
] as const;
try {
  for (const tod of (process.env.TOD ?? 'night,golden').split(',')) {
    const page = await session.newPage();
    await openGame(page, { spot: 'falls', look: 'restored', tod, tier: process.env.TIER ?? 'high', hud: '1' });
    await page.waitForTimeout(2500);
    await page.evaluate(() => window.__sage!.keeperPose('turned'));
    for (const [name, stand, lens, look] of views) {
      await page.evaluate(
        ([sx, sz, lx, ly, lz, tx, ty, tz, dx]) => {
          const sage = window.__sage!;
          sage.place(dx + sx, sz, 0);
          const y = sage.state().position[1]!;
          const bank = sage.state().position[1]!;
          sage.cameraPose([dx + lx, y + ly, lz], [dx + tx, Math.min(bank, y) + ty - (y > bank ? 0 : 0), tz]);
        },
        [stand[0], stand[1], lens[0], lens[1], lens[2], look[0], look[1], look[2], DEN.x] as const,
      );
      await page.waitForTimeout(2600);
      const at = await page.evaluate(() => window.__sage!.state().position);
      await page.screenshot({ path: join(dir, `${tod}-${name}.png`) });
      console.log(`${tod} ${name}: Sage at ${at.map((v: number) => v.toFixed(1)).join(', ')}`);
    }
  }
  console.log(session.console.slice(0, 8).join('\n') || 'no console errors');
} finally {
  await session.browser.close();
}
