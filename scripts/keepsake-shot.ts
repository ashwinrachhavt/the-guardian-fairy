/** Captures the keepsake page on screen and as print: `BASE_URL=... pnpm tsx scripts/keepsake-shot.ts`. */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { BASE_URL, launch, ROOT } from './lib/browser';

const dir = join(ROOT, 'artifacts', 'keepsake');
mkdirSync(dir, { recursive: true });
const story = {
  saveVersion: 3,
  chapter: 'end',
  bookInHand: null,
  booksShelved: [0, 1, 2],
  closing: ['sign', 'readingLamp', 'lights'],
  riverBeat: 'transformed',
  outfit: 'fairy',
  pagesFound: [0, 1, 2, 3, 4],
  voices: null,
  clues: 7,
  keeperBeat: 'releasing',
  blessed: true,
  memories: [
    { site: 'river', sense: 'sound', text: 'The creek behind the house. We would sit with our feet in the cold water and she would hum.', reply: 'The water has begun to hum it back to you.', at: '2026-11-24T14:00:00.000Z' },
    { site: 'den', sense: null, text: 'She read to me even after she forgot my name.', reply: 'He listens, and holds out his open hands.', at: '2026-11-24T15:30:00.000Z' },
  ],
};
const session = await launch();
const page = await session.newPage();
await page.addInitScript((s) => window.localStorage.setItem('sage.story', JSON.stringify(s)), story);
await page.goto(`${BASE_URL}/`, { waitUntil: 'load' });
await page.getByRole('button', { name: 'Your memories' }).click({ timeout: 60_000 });
await page.getByRole('button', { name: 'Open the keepsake page' }).click();
await page.getByRole('dialog', { name: 'What you kept' }).waitFor();
await page.waitForTimeout(800);
await page.screenshot({ path: join(dir, 'screen.png') });
await page.emulateMedia({ media: 'print' });
await page.screenshot({ path: join(dir, 'print.png') });
await page.pdf({ path: join(dir, 'keepsake.pdf'), preferCSSPageSize: true, printBackground: true });
console.log(session.console.slice(0, 8).join('\n') || 'no console errors');
await session.browser.close();
