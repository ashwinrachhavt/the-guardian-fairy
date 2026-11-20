/**
 * Stills of her words going to the river (PRODUCT_SPEC §5.4.4), one every 0.8 s from the moment she offers. She
 * reaches the water's edge, sets the five word-stones in the verse's order, then kneels and writes.
 * Needs a running server. Writes to artifacts/river-words/.
 *
 *   BASE_URL=http://localhost:3123 pnpm tsx scripts/river-words.ts
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { OBJECTIVES } from '../content/objectives';
import { RIVER_VERSE } from '../content/trials';
import { WATERS_EDGE } from '../game/arrival';
import { creekX, SITES } from '../engine/world/valley/layout';
import { launch, openGame, ROOT } from './lib/browser';

const dir = join(ROOT, 'artifacts', 'river-words');
mkdirSync(dir, { recursive: true });
const memory = process.env.MEMORY ?? 'Granny and I with our shoes off in the cold creek behind her house, laughing at nothing.';
const { browser, newPage } = await launch();
const page = await newPage();
const place = (x: number, z: number, yaw: number) => page.evaluate(([px, pz, py]) => window.__sage!.place(px, pz, py), [x, z, yaw] as const);
try {
  await openGame(page, { story: '1', new: '1', start: 'forest', ai: 'off', hud: '1' });
  await page.waitForFunction(() => window.__sage?.shotActive() === false && !!window.__story, undefined, { timeout: 40_000 });
  await place(WATERS_EDGE.x, WATERS_EDGE.z, -1.2);
  await page.waitForFunction(() => window.__story?.().riverBeat === 'hollowRevealed', undefined, { timeout: 20_000 });
  await page.waitForFunction(() => window.__sage?.letterboxed() === false && window.__sage!.wordStones() !== null, undefined, { timeout: 20_000 });
  const { stones, stand } = (await page.evaluate(() => window.__sage!.wordStones()))!;
  for (const [stone, word] of RIVER_VERSE.answers.entries()) {
    await place(stones[stone]!.x + 0.9, stones[stone]!.z + 0.6, -1.2);
    await page.getByText(OBJECTIVES.liftStone(word)).waitFor({ timeout: 8000 });
    await page.keyboard.press('e');
    await place(stand.x, stand.z, -1.57);
    await page.getByText(OBJECTIVES.setStone(word)).waitFor({ timeout: 8000 });
    await page.keyboard.press('e');
    await page.waitForFunction((n) => window.__story?.().stonesPlaced.includes(n), stone, { timeout: 5000 });
  }
  await page.waitForFunction(() => window.__story?.().verseMended === true && window.__sage?.letterboxed() === false, undefined, { timeout: 20_000 });
  const bankX = creekX(SITES.riverBend.z) + 3.4;
  await place(bankX, SITES.riverBend.z, -1.57);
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
