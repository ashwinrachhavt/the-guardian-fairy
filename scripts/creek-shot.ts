/** The river bend from a low bank camera, still then running: `BASE_URL=... pnpm tsx scripts/creek-shot.ts [tag]` → artifacts/creek/. */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { creekX } from '../engine/world/valley/layout';
import { launch, openGame, ROOT } from './lib/browser';

const dir = join(ROOT, 'artifacts', 'creek');
mkdirSync(dir, { recursive: true });
const tag = process.argv[2] ?? 'shot';
const session = await launch();
const page = await session.newPage();
const looks = [
  ['hollow', 'overcast'],
  ['restored', 'golden'],
] as const;
for (const [look, tod] of looks) {
  await openGame(page, { spot: 'river-bend', look, tod });
  await page.waitForTimeout(2500);
  for (const [name, dx, dz, tx, tz] of [['low', 5.5, 8, 0, 0], ['bank', 4.5, 3, -1, -8]] as const) {
    const cx = creekX(110);
    await page.evaluate(
      ([x, z, ax, az]) => {
        const sage = window.__sage!;
        sage.place(x!, z!, 0.5);
        const y = sage.state().position[1]!;
        // park Sage behind the camera so she is not in the shot
        sage.place(x! + 6, z! + 14, 0.5);
        sage.cameraPose([x!, y + 0.9, z!], [ax!, y - 0.3, az!]);
      },
      [cx + dx, 110 + dz, cx + tx, 110 + tz],
    );
    await page.waitForTimeout(2500);
    await page.screenshot({ path: join(dir, `${look}-${name}-${tag}.png`) });
  }
}
console.log(session.console.slice(0, 6).join('\n') || 'no console errors');
await session.browser.close();
