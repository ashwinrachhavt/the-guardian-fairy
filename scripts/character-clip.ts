/**
 * Records a ~20 s review clip of Sage in play: idle, walk away, turn, run, stop, then an orbit in both outfits.
 * Output: artifacts/shots/<stamp>/sage-clip.webm
 */
import { renameSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { BASE_URL, outDir } from './lib/browser';

const dir = outDir('shots');
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--ignore-gpu-blocklist'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir, size: { width: 1280, height: 720 } } });
const page = await context.newPage();
await page.addInitScript(() => {
  Element.prototype.requestPointerLock = function () {
    return Promise.resolve();
  } as typeof Element.prototype.requestPointerLock;
});
await page.goto(`${BASE_URL}/?debug=1&test=1&hud=0&spot=spawn&tod=golden`);
await page.waitForFunction(() => (window.__sage?.stats().frames ?? 0) > 60, undefined, { timeout: 90_000 });
const act = async (seconds: number, intent: Record<string, number | boolean>) => {
  await page.evaluate(({ seconds, intent }) => window.__sage?.walk(seconds, intent), { seconds, intent });
  await page.waitForTimeout(seconds * 1000);
};
await page.waitForTimeout(2500);
await act(3, { moveY: 1 });
await act(1.5, { moveY: 1, moveX: 0.8 });
await act(3, { moveY: 1, run: true });
await page.waitForTimeout(1500);
await act(1.2, { moveY: -1 });
await page.waitForTimeout(1500);
const p = await page.evaluate(() => window.__sage?.state().position ?? [0, 0, 0]);
for (const outfit of ['forest', 'bookstore'] as const) {
  await page.evaluate((o) => window.__sage?.setOutfit(o), outfit);
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    await page.evaluate(({ p, a }) => window.__sage?.cameraPose([p[0]! + Math.sin(a) * 2.2, p[1]! + 1.5, p[2]! + Math.cos(a) * 2.2], [p[0]!, p[1]! + 1.1, p[2]!]), { p, a });
    await page.waitForTimeout(110);
  }
}
await context.close();
await browser.close();
const video = readdirSync(dir).find((f) => f.endsWith('.webm'));
if (video) renameSync(join(dir, video), join(dir, 'sage-clip.webm'));
console.log(`clip: ${join(dir, 'sage-clip.webm')}`);
