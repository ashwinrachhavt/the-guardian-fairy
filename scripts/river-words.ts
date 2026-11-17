/**
 * Stills of her words going to the river (PRODUCT_SPEC §5.4.4), one every 0.8 s from the moment she offers.
 * Needs `pnpm dev`. Writes to artifacts/river-words/.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { creekX, SITES } from '../engine/world/valley/layout';
import { launch, openGame, ROOT } from './lib/browser';

const dir = join(ROOT, 'artifacts', 'river-words');
mkdirSync(dir, { recursive: true });
const memory = process.env.MEMORY ?? 'Granny and I with our shoes off in the cold creek behind her house, laughing at nothing.';
const { browser, newPage } = await launch();
const page = await newPage();
try {
  await openGame(page, { story: '1', new: '1', start: 'forest', ai: 'off', hud: '1' });
  await page.waitForFunction(() => window.__sage?.shotActive() === false && !!window.__story, undefined, { timeout: 40_000 });
  const bankX = creekX(SITES.riverBend.z) + 3.4;
  await page.evaluate(([x, z]) => window.__sage!.place(x + 9, z + 4, -1.2), [bankX, SITES.riverBend.z] as const);
  await page.waitForFunction(() => window.__story?.().riverBeat === 'hollowRevealed', undefined, { timeout: 20_000 });
  await page.waitForTimeout(5200);
  await page.evaluate(([x, z]) => window.__sage!.place(x, z, -1.57), [bankX, SITES.riverBend.z] as const);
  await page.getByText('Kneel by the water').waitFor({ timeout: 5000 });
  await page.keyboard.press('e');
  await page.getByLabel('Your memory').fill(memory);
  await page.getByRole('button', { name: 'Offer this memory' }).click();
  for (let i = 0; i < 14; i++) {
    await page.screenshot({ path: join(dir, `words-${String(i).padStart(2, '0')}.png`) });
    await page.waitForTimeout(800);
  }
  console.log(`river words in ${dir}`);
} finally {
  await browser.close();
}
