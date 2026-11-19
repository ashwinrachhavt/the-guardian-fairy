/**
 * Stills of the first trial in the world (DECISIONS E17): a word-stone on the bank, Sage carrying one, its stepping
 * stone glowing, the verse as a word lands, and all five set. Needs a running server; writes to artifacts/river-stones/.
 *
 *   BASE_URL=http://localhost:3110 pnpm tsx scripts/river-stones.ts
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { OBJECTIVES } from '../content/objectives';
import { RIVER_VERSE } from '../content/trials';
import { creekX, SITES } from '../engine/world/valley/layout';
import { launch, openGame, ROOT } from './lib/browser';

// TIER=low writes beside the default stills, in artifacts/river-stones/low/
const dir = join(ROOT, 'artifacts', 'river-stones', process.env.TIER ?? '');
mkdirSync(dir, { recursive: true });
const { browser, newPage, console: log } = await launch();
const page = await newPage();
const still = (name: string) => page.screenshot({ path: join(dir, `${name}.png`) });
const stand = (x: number, z: number, yaw: number) => page.evaluate(([px, pz, py]) => window.__sage!.place(px, pz, py), [x, z, yaw] as const);
/** the camera yaw that looks from one point toward another (camera forward is (sin yaw, 0, −cos yaw)) */
const facing = (from: { x: number; z: number }, to: { x: number; z: number }) => Math.atan2(to.x - from.x, -(to.z - from.z));
try {
  await openGame(page, { story: '1', new: '1', start: 'forest', ai: 'off', hud: '1', tier: process.env.TIER ?? 'high' });
  await page.waitForFunction(() => window.__sage?.shotActive() === false && !!window.__story, undefined, { timeout: 40_000 });
  const bend = { x: creekX(SITES.riverBend.z), z: SITES.riverBend.z };
  await stand(bend.x + 12, bend.z + 4, -1.2);
  await page.waitForFunction(() => window.__story?.().riverBeat === 'hollowRevealed', undefined, { timeout: 20_000 });
  await page.waitForTimeout(6000);
  await still('0-bend-from-the-trail');
  const { stones: lying, stand: STEPPING_STAND, places } = (await page.evaluate(() => window.__sage!.wordStones()))!;
  const round = (p: { x: number; z: number }) => [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10];
  console.log('stones lie at', JSON.stringify(lying.map(round)), 'line', JSON.stringify(places.map(round)), 'stand', JSON.stringify(round(STEPPING_STAND)), 'bend', JSON.stringify(round(bend)));

  // 1: a stone on the bank, from three metres off and then close enough for the prompt
  const first = lying[3]!;
  const off = { x: first.x + 2.6, z: first.z + 2.2 };
  // turned a little past it, so the stone is beside her in the frame and not behind her
  await stand(off.x, off.z, facing(off, first) - 0.45);
  await page.waitForTimeout(1500);
  await still('1a-stone-on-the-bank');
  const near = { x: first.x + 1.1, z: first.z + 0.9 };
  await stand(near.x, near.z, facing(near, first) - 0.6);
  await page.getByText(OBJECTIVES.liftStone(RIVER_VERSE.answers[3])).waitFor({ timeout: 8000 });
  await page.waitForTimeout(800);
  await still('1b-stone-prompt');

  // 2: carrying it, walking toward the bend
  await page.keyboard.press('e');
  await page.waitForFunction(() => window.__story?.().stoneInHand === 3, undefined, { timeout: 5000 });
  void page.evaluate(([x, z]) => void window.__sage!.walkTo(x, z), [STEPPING_STAND.x, STEPPING_STAND.z] as const);
  await page.waitForTimeout(1400);
  await still('2-carrying');

  // 3: at the bend, its stepping stone glowing
  await stand(STEPPING_STAND.x + 0.8, STEPPING_STAND.z + 0.3, facing({ x: STEPPING_STAND.x + 0.8, z: STEPPING_STAND.z + 0.3 }, places[2]!));
  await page.getByText(OBJECTIVES.setStone(RIVER_VERSE.answers[3])).waitFor({ timeout: 8000 });
  await page.waitForTimeout(1200);
  await still('3-glowing-place');
  await page.keyboard.press('e');
  await page.waitForTimeout(1600);
  await still('3b-word-set-verse');

  // a reload with one stone set and another in her hands: the set one stays set, the carried one is back on the bank
  await stand(lying[0]!.x + 0.9, lying[0]!.z + 0.6, -1.2);
  await page.getByText(OBJECTIVES.liftStone(RIVER_VERSE.answers[0])).waitFor({ timeout: 8000 });
  await page.keyboard.press('e');
  await page.waitForFunction(() => window.__story?.().stoneInHand === 0, undefined, { timeout: 5000 });
  await openGame(page, { story: '1', start: 'forest', ai: 'off', hud: '1', tier: process.env.TIER ?? 'high' });
  await page.waitForFunction(() => window.__story?.().stonesPlaced.join() === '3' && window.__sage!.wordStones() !== null, undefined, { timeout: 20_000 });
  await stand(STEPPING_STAND.x + 0.8, STEPPING_STAND.z + 0.3, facing({ x: STEPPING_STAND.x + 0.8, z: STEPPING_STAND.z + 0.3 }, places[2]!));
  await page.waitForTimeout(1500);
  await still('3c-after-reload');

  // 4: the rest, then all five set
  for (const stone of [0, 1, 2, 4]) {
    const at = lying[stone]!;
    await stand(at.x + 0.9, at.z + 0.6, -1.2);
    await page.getByText(OBJECTIVES.liftStone(RIVER_VERSE.answers[stone]!)).waitFor({ timeout: 8000 });
    await page.keyboard.press('e');
    await page.waitForFunction((n) => window.__story?.().stoneInHand === n, stone, { timeout: 5000 });
    await stand(STEPPING_STAND.x + 0.8, STEPPING_STAND.z + 0.3, facing({ x: STEPPING_STAND.x + 0.8, z: STEPPING_STAND.z + 0.3 }, places[2]!));
    await page.getByText(OBJECTIVES.setStone(RIVER_VERSE.answers[stone]!)).waitFor({ timeout: 8000 });
    await page.keyboard.press('e');
    await page.waitForFunction((n) => window.__story?.().stonesPlaced.includes(n), stone, { timeout: 5000 });
    if (stone !== 4) await page.waitForTimeout(1400);
  }
  await page.waitForTimeout(3600);
  await still('4a-all-five-authored-look');
  await page.waitForFunction(() => window.__story?.().verseMended === true, undefined, { timeout: 20_000 });
  await page.waitForTimeout(7500);
  await still('4b-all-five-set');
  // the same moment from the side of the line, low over the bank (a held camera, not one the player gets)
  const mid = places[2]!;
  const y = (await page.evaluate(() => window.__sage!.state().position[1]!)) as number;
  await page.evaluate(([px, py, pz, tx, tz]) => window.__sage!.cameraPose([px, py + 1.3, pz], [tx, py - 0.6, tz]), [mid.x + 2.5, y, mid.z + 4.5, mid.x, mid.z] as const);
  await page.waitForTimeout(800);
  await still('4c-all-five-held-camera');
  console.log(`river stones in ${dir}`);
} finally {
  if (log.length) console.log(log.slice(0, 8).join('\n'));
  await browser.close();
}
