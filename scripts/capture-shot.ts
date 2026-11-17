/**
 * Records an in-engine shot (SHOT_BIBLE Level 1) and checks its handoff: saves the video, the first and last film
 * frames and the first live frame, and reports how far the camera moved across the handoff.
 * Usage: pnpm capture-shot R3
 */
import { renameSync, readdirSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { BASE_URL, ROOT } from './lib/browser';

const id = process.argv[2];
if (!id) throw new Error('usage: capture-shot <id>');
const dir = join(ROOT, 'artifacts', 'cinematic-reviews', id);
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--ignore-gpu-blocklist'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir, size: { width: 1280, height: 720 } } });
const page = await context.newPage();
await page.goto(`${BASE_URL}/?debug=1&test=1&hud=0&shot=${id}`);
await page.waitForFunction(() => window.__sage?.shotActive() === true, undefined, { timeout: 90_000 });
await page.screenshot({ path: join(dir, 'first.png') });
const camera = () => page.evaluate(() => window.__sage!.cameraState());
let last = await camera();
while (await page.evaluate(() => window.__sage!.shotActive())) {
  last = await camera();
  await page.waitForTimeout(16);
}
const live = await camera();
await page.screenshot({ path: join(dir, 'first-live.png') });
await page.waitForTimeout(1500);
const settled = await camera();
await context.close();
await browser.close();
const video = readdirSync(dir).find((f) => f.endsWith('.webm') && f !== `${id}.webm`);
if (video) renameSync(join(dir, video), join(dir, `${id}.webm`));
const dist = (a: number[], b: number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);
const jump = dist(last.position, live.position);
const drift = dist(live.position, settled.position);
console.log(`${id}: camera moved ${jump.toFixed(3)} m across the handoff, then ${drift.toFixed(3)} m while settling`);
console.log(`review files in ${dir}`);
process.exitCode = jump > 0.15 || drift > 0.25 ? 1 : 0;
