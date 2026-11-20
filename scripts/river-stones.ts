/**
 * Stills of the first trial in the world (DECISIONS E17): a word-stone on the bank, Sage carrying one with its word on
 * it, a word held out of the verse's order and refused, the right stone glowing after two refusals, the verse as a word
 * lands, and all five set in order. Needs a running server; writes to artifacts/missions/river/.
 *
 *   BASE_URL=http://localhost:3123 pnpm tsx scripts/river-stones.ts
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { OBJECTIVES } from '../content/objectives';
import { RIVER_VERSE } from '../content/trials';
import { WATERS_EDGE } from '../game/arrival';
import { creekX, SITES } from '../engine/world/valley/layout';
import { launch, openGame, ROOT } from './lib/browser';

// TIER=low writes beside the default stills, in artifacts/missions/river/low/
const dir = join(ROOT, 'artifacts', 'missions', 'river', process.env.TIER ?? '');
mkdirSync(dir, { recursive: true });
const { browser, newPage, console: log } = await launch();
const page = await newPage();
const still = (name: string) => page.screenshot({ path: join(dir, `${name}.png`) });
const stand = (x: number, z: number, yaw: number) => page.evaluate(([px, pz, py]) => window.__sage!.place(px, pz, py), [x, z, yaw] as const);
/** the camera yaw that looks from one point toward another (camera forward is (sin yaw, 0, −cos yaw)) */
const facing = (from: { x: number; z: number }, to: { x: number; z: number }) => Math.atan2(to.x - from.x, -(to.z - from.z));
const word = (stone: number) => RIVER_VERSE.answers[stone]!;
try {
  await openGame(page, { story: '1', new: '1', start: 'forest', ai: 'off', hud: '1', tier: process.env.TIER ?? 'high' });
  await page.waitForFunction(() => window.__sage?.shotActive() === false && !!window.__story, undefined, { timeout: 40_000 });
  const bend = { x: creekX(SITES.riverBend.z), z: SITES.riverBend.z };
  // the Hollowing is revealed where she reaches the water
  await stand(WATERS_EDGE.x, WATERS_EDGE.z, facing(WATERS_EDGE, bend));
  await page.waitForFunction(() => window.__story?.().riverBeat === 'hollowRevealed', undefined, { timeout: 20_000 });
  await page.waitForTimeout(7000);
  const { stones: lying, stand: STAND, places } = (await page.evaluate(() => window.__sage!.wordStones()))!;
  const atStand = { x: STAND.x + 0.8, z: STAND.z + 0.3 };
  const toStand = () => stand(atStand.x, atStand.z, facing(atStand, places[2]!));
  const lift = async (stone: number) => {
    const at = lying[stone]!;
    await stand(at.x + 0.9, at.z + 0.6, facing({ x: at.x + 0.9, z: at.z + 0.6 }, at));
    await page.getByText(OBJECTIVES.liftStone(word(stone))).waitFor({ timeout: 8000 });
    await page.keyboard.press('e');
    await page.waitForFunction((n) => window.__story?.().stoneInHand === n, stone, { timeout: 5000 });
  };

  // 1: a stone on the bank, then lifted: its word rides on it in her palm
  const later = 3;
  const off = { x: lying[later]!.x + 2.6, z: lying[later]!.z + 2.2 };
  await stand(off.x, off.z, facing(off, lying[later]!) - 0.45);
  await page.waitForTimeout(1500);
  await still('1a-stone-on-the-bank');
  await lift(later);
  await toStand();
  await page.waitForTimeout(1500);
  await still('1b-word-on-the-held-stone');

  // 2: a later word held out over the stepping stones: refused, it stays in her hand
  await page.getByText(OBJECTIVES.setStone(word(later))).waitFor({ timeout: 8000 });
  await page.keyboard.press('e');
  await page.waitForTimeout(500);
  await still('2a-refused-stone');
  const kept = await page.evaluate(() => window.__story!());
  if (kept.stoneInHand !== later || kept.stonesPlaced.length) throw new Error(`a word out of order was taken: ${JSON.stringify(kept.stonesPlaced)}`);
  // a second refusal (another wrong word) lights the stone the river wants
  await lift(1);
  await toStand();
  await page.getByText(OBJECTIVES.setStone(word(1))).waitFor({ timeout: 8000 });
  await page.keyboard.press('e');
  await page.getByText(OBJECTIVES.stoneGlows).waitFor({ timeout: 5000 });
  // from the water side, where nothing grows between the camera and the bank
  // a held camera high over the bank, above the thickets around the glowing stone
  await stand(lying[0]!.x + 1.5, lying[0]!.z + 1.5, facing({ x: lying[0]!.x + 1.5, z: lying[0]!.z + 1.5 }, lying[0]!));
  await page.waitForTimeout(600);
  const ground = (await page.evaluate(() => window.__sage!.state().position[1]!)) as number;
  const eye: [number, number, number] = [lying[0]!.x - 1.5, ground + 7, lying[0]!.z + 2.5];
  const look: [number, number, number] = [lying[0]!.x, ground + 0.3, lying[0]!.z];
  await page.evaluate(([f, t]) => window.__sage!.cameraPose(f, t), [eye, look] as [typeof eye, typeof look]);
  await page.waitForTimeout(1500);
  await still('2b-right-stone-glows');
  await page.evaluate(() => window.__sage!.cameraFollow());

  // 3: in order, every word; the verse as one lands
  for (const stone of [0, 1, 2, 3, 4]) {
    await lift(stone);
    await toStand();
    await page.getByText(OBJECTIVES.setStone(word(stone))).waitFor({ timeout: 8000 });
    await page.keyboard.press('e');
    await page.waitForFunction((n) => window.__story?.().stonesPlaced.includes(n), stone, { timeout: 5000 });
    if (stone === 1) {
      await page.waitForTimeout(1400);
      await still('3a-word-set-verse');
    }
    if (stone !== 4) await page.waitForTimeout(1400);
  }
  const order = await page.evaluate(() => window.__story!().stonesPlaced.join());
  if (order !== '0,1,2,3,4') throw new Error(`stones set out of order: ${order}`);
  await page.waitForTimeout(3600);
  await still('3b-full-verse-authored-look');
  await page.waitForFunction(() => window.__story?.().verseMended === true, undefined, { timeout: 20_000 });
  await page.waitForTimeout(2500);
  await still('3c-full-verse-placed');
  console.log(`river stones in ${dir}`);
} finally {
  if (log.length) console.log(log.slice(0, 8).join('\n'));
  await browser.close();
}
