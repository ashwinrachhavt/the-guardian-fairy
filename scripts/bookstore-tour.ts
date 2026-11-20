/**
 * Records the bookstore ritual as a player would see it (DECISIONS E12): Sage walks (never teleports) from station to
 * station, presses E, and the HUD stays on. Writes a video and key stills to artifacts/bookstore/<stamp>/.
 * Needs `pnpm dev` running. HEADED=1 to watch.
 */
import { mkdirSync, readdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { CART_STAND, CLOSING_SPOTS, DONATION_BOX, ORIGIN, RETURNS, WINDOWS, ROOM } from '../engine/interiors/layout';
import { CLOSING_PROMPTS } from '../content/bookstore';
import { CLOSING_TASKS, type ClosingTask } from '../game/story/state';
import { BASE_URL, ROOT } from './lib/browser';

type Point = { x: number; z: number };
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const dir = join(ROOT, 'artifacts', 'bookstore', stamp);
mkdirSync(dir, { recursive: true });
const size = { width: 1280, height: 720 };

const browser = await chromium.launch({
  channel: 'chrome',
  headless: process.env.HEADED !== '1',
  args: ['--enable-unsafe-webgpu', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--mute-audio'],
});
const context = await browser.newContext({ viewport: size, recordVideo: { dir, size } });
await context.addInitScript(() => {
  Element.prototype.requestPointerLock = function () {
    return Promise.resolve();
  } as typeof Element.prototype.requestPointerLock;
});
const page = await context.newPage();
const still = (name: string) => page.screenshot({ path: join(dir, `${name}.png`) });
const world = (p: Point): [number, number] => [ORIGIN.x + p.x, ORIGIN.z + p.z];
/** walk a route of room-local points, one leg at a time */
const walk = async (...route: Point[]) => {
  for (const p of route) await page.evaluate(([x, z]) => window.__sage!.walkTo(x, z), world(p));
};
const press = async (prompt: string) => {
  await page.getByText(prompt).waitFor({ timeout: 8000 });
  await page.waitForTimeout(500);
  await page.keyboard.press('e');
};
/** a held, framed look at the room, then back to the follow camera */
const look = async (name: string, from: [number, number, number], at: [number, number, number]) => {
  const pose: [[number, number, number], [number, number, number]] = [[ORIGIN.x + from[0], from[1], ORIGIN.z + from[2]], [ORIGIN.x + at[0], at[1], ORIGIN.z + at[2]]];
  await page.evaluate(([f, t]) => window.__sage!.cameraPose(f, t), pose);
  await page.waitForTimeout(1600);
  await still(name);
  await page.evaluate(() => window.__sage!.cameraFollow());
};

// the east side of the room, around the staff-pick table: the way to Persuasion and the reading lamp
const EAST = [{ x: 1.6, z: 2.0 }, { x: 3.3, z: 2.0 }, { x: 3.3, z: -0.3 }];
const ROUTES: Record<ClosingTask, Point[]> = {
  sign: [{ x: -0.2, z: 1.4 }, CLOSING_SPOTS.sign.stand],
  readingLamp: [{ x: 3.3, z: 3.0 }, { x: 3.3, z: -0.3 }, CLOSING_SPOTS.readingLamp.stand],
  lights: [{ x: 3.3, z: -0.3 }, { x: 3.3, z: 2.4 }, CLOSING_SPOTS.lights.stand],
};
const TO_SHELF: Point[][] = [[RETURNS[0].stand], [...EAST, RETURNS[1].stand], [RETURNS[2].stand]];
const FROM_SHELF: Point[][] = [[CART_STAND], [...[...EAST].reverse(), CART_STAND], [{ x: -0.2, z: 1.4 }]];

try {
  await page.goto(`${BASE_URL}/?${new URLSearchParams({ debug: '1', test: '1', story: '1', new: '1' })}`);
  await page.waitForFunction(() => (window.__sage?.stats().frames ?? 0) > 90 && !!window.__story, undefined, { timeout: 90_000 });
  await page.waitForTimeout(1500);
  const sun = WINDOWS[1]!;
  await look('01-golden-hour', [-3.6, 1.8, 1.5], [ROOM.halfX, 1.0, sun.z - 1.0]);
  await page.waitForTimeout(1500);

  for (const [i, r] of RETURNS.entries()) {
    await walk(CART_STAND);
    if (i === 0) await still('02-returns-cart');
    await press(`Pick up ${r.title}`);
    await page.waitForTimeout(600);
    await walk(...TO_SHELF[i]!);
    if (i === 0) await still('03-glowing-gap');
    await press(`Shelve ${r.title}`);
    await page.waitForTimeout(2500);
    if (i === 0) await still('04-shelved-thought');
    if (i < RETURNS.length - 1) await walk(...FROM_SHELF[i]!);
    else await walk(...FROM_SHELF[2]!);
  }
  for (const task of CLOSING_TASKS) {
    await walk(...ROUTES[task]);
    await press(CLOSING_PROMPTS[task]);
    await page.waitForTimeout(task === 'lights' ? 7000 : 1500);
    if (task === 'sign') await still('05-sign-closed');
  }
  await look('06-blue-hour', [-3.6, 1.8, 1.5], [ROOM.halfX, 1.0, sun.z - 1.0]);
  // her back to the door wall, walking away from it: the arm behind her has almost no room
  await walk({ x: -2, z: 5.6 });
  await page.waitForTimeout(1200);
  await walk({ x: -2, z: 5.1 });
  await still('06b-back-to-the-wall');
  // arrive from the window side, so the follow camera starts out facing away from the box
  await walk({ x: 2.4, z: 3.0 }, { x: DONATION_BOX.x + 0.95, z: DONATION_BOX.z + 0.2 });
  await page.waitForTimeout(2500);
  await still('07a-donation-box-from-the-east');
  await page.getByText('Look in the donation box').waitFor({ timeout: 8000 });
  await walk({ x: 0.6, z: 4.9 }, { x: DONATION_BOX.x + 0.3, z: DONATION_BOX.z + 1.0 }, { x: DONATION_BOX.x, z: DONATION_BOX.z + 0.45 });
  await page.getByText('Look in the donation box').waitFor({ timeout: 8000 });
  await page.waitForTimeout(800);
  await still('07-donation-box');
  await look('08-grannys-book', [DONATION_BOX.x + 0.8, 1.3, DONATION_BOX.z - 0.6], [DONATION_BOX.x, 0.55, DONATION_BOX.z]);
  await page.waitForTimeout(800);
  await page.keyboard.press('e');
  await page.waitForTimeout(4000);
  console.log(`bookstore tour recorded in ${dir}`);
} finally {
  await context.close();
  await browser.close();
  const video = readdirSync(dir).find((f) => f.endsWith('.webm'));
  if (video) renameSync(join(dir, video), join(dir, 'bookstore-ritual.webm'));
}
