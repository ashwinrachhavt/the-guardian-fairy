/** Stills of one jump, every 0.1 s, to check the take-off, fall and landing poses (DESIGN_SYSTEM §5). */
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { launch, openGame, ROOT } from './lib/browser';

const dir = join(ROOT, 'artifacts', 'jump');
mkdirSync(dir, { recursive: true });
const { browser, newPage } = await launch();
const page = await newPage();
try {
  await openGame(page, { spot: 'trailhead', tod: 'morning', hud: '1', ...(process.env.OUTFIT ? { look: 'restored' } : {}) });
  // OUTFIT=fairy checks the guardian's layers through the jump
  if (process.env.OUTFIT === 'fairy') await page.evaluate(() => window.__sage!.setOutfit('fairy'));
  const [x, y, z] = await page.evaluate(() => window.__sage!.state().position);
  // side view: the camera holds still beside her
  await page.evaluate(([px, py, pz]) => window.__sage!.cameraPose([px! + 4, py! + 1.4, pz! + 0.6], [px!, py! + 1.0, pz!]), [x, y, z]);
  await page.waitForTimeout(800);
  await page.evaluate(() => window.__sage!.walk(0.05, { jump: true }));
  for (let i = 0; i < 10; i++) {
    await page.screenshot({ path: join(dir, `jump-${String(i).padStart(2, '0')}.png`), clip: { x: 560, y: 140, width: 800, height: 800 } });
    await page.waitForTimeout(100);
  }
  console.log(`jump frames in ${dir}`);
} finally {
  await browser.close();
}
