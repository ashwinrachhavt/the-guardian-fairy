/** The four meadow animals, side and three-quarter views: `BASE_URL=... pnpm tsx scripts/animal-shots.ts` → artifacts/animals/. */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { MEADOW_ANIMALS, SITES } from '../engine/world/valley/layout';
import { launch, openGame, ROOT } from './lib/browser';

const dir = join(ROOT, 'artifacts', 'animals');
mkdirSync(dir, { recursive: true });
const session = await launch();
const page = await session.newPage();
await openGame(page, { spot: 'meadow', look: 'restored', tod: 'golden' });
await page.waitForTimeout(2500);
const focus = { deer: 0.7, frog: 0.15, raven: 0.55, hummingbird: 1.3 } as const;
// metres from the animal: a wide look, then a close one
const reach = { deer: 2.8, frog: 0.9, raven: 1.7, hummingbird: 1.6 } as const;
const views = { side: [Math.PI / 2, 1], three: [Math.PI / 4, 1], close: [Math.PI / 5, 0.6] } as const;
for (const id of Object.keys(MEADOW_ANIMALS) as (keyof typeof MEADOW_ANIMALS)[]) {
  const s = MEADOW_ANIMALS[id];
  for (const [name, [ang, dist]] of Object.entries(views)) {
    await page.evaluate(
      ([x, z, h, a, d, mx, mz]) => {
        const sage = window.__sage!;
        sage.place(x, z, 0);
        const gy = sage.state().position[1]!;
        const yaw = Math.atan2(mx - x, mz - z);
        const cx = x + Math.sin(yaw + a) * d;
        const cz = z + Math.cos(yaw + a) * d;
        sage.place(x - 9, z - 9, 0);
        sage.cameraPose([cx, gy + h + 0.3, cz], [x, gy + h, z]);
      },
      [s.x, s.z, focus[id], ang, dist * reach[id], SITES.meadow.x, SITES.meadow.z] as const,
    );
    await page.waitForTimeout(900);
    await page.screenshot({ path: join(dir, `${id}-${name}.png`) });
  }
}
console.log(session.console.slice(0, 6).join('\n') || 'no console errors');
await session.browser.close();
