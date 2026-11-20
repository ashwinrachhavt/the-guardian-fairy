/**
 * Stills and timings of the arrival (DECISIONS E18): the small joys in the beautiful forest, frames across the reveal
 * at the water's edge, and one frame from each of the three level openings. Needs a running server; writes to
 * artifacts/arrival/.
 *
 *   BASE_URL=http://localhost:3110 pnpm tsx scripts/arrival.ts            (everything)
 *   BASE_URL=http://localhost:3110 pnpm tsx scripts/arrival.ts joys|reveal|river|grove|meadow|carry
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from 'playwright-core';
import { OBJECTIVES } from '../content/objectives';
import { GROVE_RIDDLES } from '../content/trials';
import { joySearch, joyStand, WATERS_EDGE } from '../game/arrival';
import { initialState, type ArrivalJoy, type StoryState } from '../game/story/state';
import { creekX, MEADOW_ANIMALS, NOTE_PAGE_SPOTS, SITES, TRAIL } from '../engine/world/valley/layout';
import { CART_STAND, ORIGIN, RETURNS } from '../engine/interiors/layout';
import { RIVER_VERSE } from '../content/trials';
import { BASE_URL, launch, ROOT } from './lib/browser';

const dir = join(ROOT, 'artifacts', 'arrival');
mkdirSync(dir, { recursive: true });
const only = process.argv[2];
const { browser, newPage, console: log } = await launch();
const still = (page: Page, name: string) => page.screenshot({ path: join(dir, `${name}.png`) });
const cinematic = (page: Page, on: boolean) => page.waitForFunction((want) => (document.querySelector('[class*=barOn]') !== null) === want, on, { timeout: 40_000 });
const position = (page: Page) => page.evaluate(() => window.__sage!.state().position as number[]);

/** open the game on a save (or a new story at the trailhead) and wait until she can be moved */
async function open(save: StoryState | null): Promise<Page> {
  const page = await newPage();
  // the save is in place before the game reads it
  if (save) await page.addInitScript((s) => window.localStorage.setItem('sage.story', s), JSON.stringify(save));
  await page.goto(`${BASE_URL}/?debug=1&test=1&story=1&ai=off&tier=high${save ? '' : '&new=1&start=forest'}`);
  await page.waitForFunction(() => (window.__sage?.stats().frames ?? 0) > 60 && !!window.__story, undefined, { timeout: 90_000 });
  await page.waitForTimeout(1500);
  return page;
}

/** walk there on foot, as a player holding W would; resolves on arrival or when the story takes her controls */
async function walkTo(page: Page, x: number, z: number, reach = 0.6) {
  void page.evaluate(([px, pz]) => void window.__sage!.walkTo(px, pz), [x, z] as const);
  for (let i = 0; i < 240; i++) {
    await page.waitForTimeout(250);
    const [px, , pz] = await position(page);
    if (Math.hypot(px! - x, pz! - z) < reach) return;
  }
  throw new Error(`she did not reach ${x.toFixed(1)}, ${z.toFixed(1)}`);
}

const joyPlace = async (page: Page, joy: ArrivalJoy) => {
  const search = joySearch(joy);
  const plant = await page.evaluate(([kind, spot, reach]) => window.__sage!.plantNear(kind, spot, reach), [search.plant, search.spot, search.reach] as const);
  if (!plant) throw new Error(`no ${search.plant} near the ${joy} spot on this tier`);
  return { plant, stand: joyStand(joy, plant) };
};
const pathMetres = (points: { x: number; z: number }[]) => points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - points[i]!.x, p.z - points[i]!.z), 0);
const trail = (i: number) => ({ x: TRAIL[i]![0], z: TRAIL[i]![1] });

/** the arrival on foot, stopping for both joys: stills, and the time from the first step to the reveal */
async function joys() {
  const page = await open(null);
  await still(page, '0-trailhead');
  const [sx, , sz] = await position(page);
  const bloom = await joyPlace(page, 'bloom');
  const canopy = await joyPlace(page, 'canopy');
  const started = Date.now();
  await walkTo(page, bloom.stand.x, bloom.stand.z);
  await page.getByText(OBJECTIVES.pickBloom).waitFor({ timeout: 8000 });
  await page.waitForTimeout(600);
  await still(page, '1a-bloom-prompt');
  await page.keyboard.press('e');
  await page.waitForFunction(() => window.__story?.().joys.includes('bloom'), undefined, { timeout: 5000 });
  await page.waitForTimeout(900);
  await still(page, '1b-bloom-picked');
  const paused = 2700;

  // on the way to the tree: the chickadee ahead of her
  void page.evaluate(([px, pz]) => void window.__sage!.walkTo(px, pz), [canopy.stand.x, canopy.stand.z] as const);
  await page.waitForTimeout(3200);
  await still(page, '2-chickadee-ahead');
  await walkTo(page, canopy.stand.x, canopy.stand.z);
  await page.getByText(OBJECTIVES.lookUp).waitFor({ timeout: 8000 });
  await page.waitForTimeout(500);
  await still(page, '3a-canopy-prompt');
  await page.keyboard.press('e');
  await cinematic(page, true);
  await page.waitForTimeout(2400);
  await still(page, '3b-canopy-look');
  await cinematic(page, false);

  await walkTo(page, trail(2).x, trail(2).z, 1);
  // from in front and to her left, close, to see the bloom in her hair
  const [bx, by, bz] = await position(page);
  const heading = await page.evaluate(() => window.__sage!.state().heading);
  const f = [Math.sin(heading), Math.cos(heading)] as const;
  await page.evaluate(([p, t]) => window.__sage!.cameraPose(p as [number, number, number], t as [number, number, number]), [[bx! + f[0] * 1.1 + f[1] * 0.9, by! + 1.62, bz! + f[1] * 1.1 - f[0] * 0.9], [bx!, by! + 1.55, bz!]] as const);
  await page.waitForTimeout(700);
  await still(page, '1c-bloom-in-her-hair');
  await page.evaluate(() => window.__sage!.cameraFollow());
  void page.evaluate(([px, pz]) => void window.__sage!.walkTo(px, pz), [WATERS_EDGE.x, WATERS_EDGE.z] as const);
  await page.waitForFunction(() => window.__story?.().riverBeat === 'hollowRevealed', undefined, { timeout: 60_000 });
  const seconds = (Date.now() - started - paused) / 1000;
  const metres = pathMetres([{ x: sx!, z: sz! }, bloom.stand, canopy.stand, trail(2), WATERS_EDGE]);
  console.log(`with both joys: ${seconds.toFixed(0)} s from the first step to the reveal (${metres.toFixed(0)} m; the stills held her about ${(paused / 1000 + 4).toFixed(0)} s of that), after the 9 s arrival shot`);
}

/** frames across the reveal, with no joys on the way */
async function reveal() {
  const page = await open(null);
  const [sx, , sz] = await position(page);
  const started = Date.now();
  await walkTo(page, trail(1).x, trail(1).z, 2.5);
  await walkTo(page, trail(2).x, trail(2).z, 2.5);
  void page.evaluate(([px, pz]) => void window.__sage!.walkTo(px, pz), [WATERS_EDGE.x, WATERS_EDGE.z] as const);
  await page.waitForFunction(() => window.__sage!.state().position[2]! < 120.5, undefined, { timeout: 60_000 });
  await still(page, '4a-before-the-water');
  await page.waitForFunction(() => window.__story?.().riverBeat === 'hollowRevealed', undefined, { timeout: 60_000 });
  const seconds = (Date.now() - started) / 1000;
  const metres = pathMetres([{ x: sx!, z: sz! }, trail(1), trail(2), WATERS_EDGE]);
  console.log(`straight down the trail: ${seconds.toFixed(0)} s from the first step to the reveal (about ${metres.toFixed(0)} m), after the 9 s arrival shot`);
  const t0 = Date.now();
  for (const [at, name] of [[900, '4b-reveal-water-stilling'], [2600, '4c-reveal-colour-closing'], [4300, '4d-reveal-nearly-grey'], [6000, '4e-reveal-hollow'], [8600, '4f-trial-asked']] as const) {
    await page.waitForTimeout(Math.max(0, at - (Date.now() - t0)));
    await still(page, name);
  }
}

const past = (over: Partial<StoryState>): StoryState => ({ ...initialState('forest'), riverBeat: 'transformed', verseMended: true, stonesPlaced: [0, 1, 2, 3, 4], ...over });

/**
 * Frames from inside an opening. It begins `afterMs` after the story reaches `reached` (the look before it can end in
 * the same frame the opening starts, so the letterbox alone does not say when).
 */
async function openingStill(page: Page, name: string, reached: Partial<StoryState>, afterMs: number) {
  await page.waitForFunction((want) => { const s = window.__story?.() as Record<string, unknown> | undefined; return !!s && Object.entries(want).every(([k, v]) => s[k] === v); }, reached, { timeout: 60_000 });
  await page.waitForTimeout(afterMs + 2000);
  await still(page, `${name}-a`);
  await page.waitForTimeout(1700);
  await still(page, `${name}-b`);
  await page.waitForFunction(() => window.__sage!.letterboxed() === false, undefined, { timeout: 20_000 });
  await page.waitForTimeout(700);
  await still(page, `${name}-c-control-back`);
}

/** the river heals and the grove opens */
async function river() {
  const page = await open({ ...initialState('forest'), riverBeat: 'hollowRevealed', verseMended: true, stonesPlaced: [0, 1, 2, 3, 4] });
  await page.evaluate(([x, z]) => window.__sage!.place(x, z, -1.57), [creekX(SITES.riverBend.z) + 3.4, SITES.riverBend.z] as const);
  await page.getByText('Kneel by the water').waitFor({ timeout: 8000 });
  await page.keyboard.press('e');
  await page.getByRole('button', { name: 'Let Sage remember for me' }).click({ timeout: 8000 });
  await openingStill(page, '5-grove-opens', { chapter: 'grove' }, 1500);
}

/** the last page is read, the grove heals and the meadow opens */
async function grove() {
  const page = await open(past({ chapter: 'grove', pagesFound: [0, 1, 2, 3] }));
  const last = NOTE_PAGE_SPOTS[4]!;
  await page.evaluate(([x, z]) => window.__sage!.place(x + 0.8, z + 0.8, 0.4), [last.x, last.z] as const);
  await page.getByText('Pick up the page').waitFor({ timeout: 8000 });
  await page.keyboard.press('e');
  await page.getByRole('dialog', { name: 'A riddle' }).waitFor({ timeout: 8000 });
  const ask = (await page.locator('[role=dialog] p').nth(1).textContent()) ?? '';
  await page.getByRole('button', { name: GROVE_RIDDLES.find((r) => r.ask === ask)!.answer, exact: true }).click();
  await page.getByRole('dialog', { name: "A page of Granny's note" }).waitFor({ timeout: 8000 });
  await page.waitForTimeout(4500);
  await page.keyboard.press('Space');
  await openingStill(page, '6-meadow-opens', { chapter: 'meadow' }, 0);
}

/** the last voice goes home, the forest changes her, and the rest of the valley opens */
async function meadow() {
  const page = await open(past({ chapter: 'meadow', pagesFound: [0, 1, 2, 3, 4], voices: { holding: { deer: 'deer', frog: 'frog', raven: 'raven', hummingbird: null }, carried: 'hummingbird', misses: 0 } }));
  const bird = MEADOW_ANIMALS.hummingbird;
  await page.evaluate(([x, z]) => window.__sage!.place(x + 1.2, z + 1.2, 0.6), [bird.x, bird.z] as const);
  await page.waitForTimeout(800);
  await page.keyboard.press('e');
  await openingStill(page, '7-valley-opens', { chapter: 'keeper', outfit: 'fairy' }, 1500);
}

/** the follow camera and a side view of whatever is in her hand, standing and then a few steps into a walk */
async function carryStills(page: Page, name: string) {
  const side = async () => {
    const [x, y, z] = await position(page);
    const heading = await page.evaluate(() => window.__sage!.state().heading);
    const f = [Math.sin(heading), Math.cos(heading)] as const;
    // from her right, a little ahead: forward is (sin h, cos h), her right is (−cos h, sin h)
    await page.evaluate(([p, t]) => window.__sage!.cameraPose(p as [number, number, number], t as [number, number, number]), [[x! - f[1] * 1.9 + f[0] * 0.8, y! + 1.25, z! + f[0] * 1.9 + f[1] * 0.8], [x!, y! + 1.05, z!]] as const);
    await page.waitForTimeout(400);
  };
  await page.waitForTimeout(900);
  await still(page, `${name}-follow`);
  await side();
  await still(page, `${name}-side`);
  await page.evaluate(() => window.__sage!.cameraFollow());
  await page.evaluate(() => window.__sage!.walk(1.6, { moveY: 1 }));
  await page.waitForTimeout(1100);
  await still(page, `${name}-walking`);
  await page.waitForTimeout(900);
}

/** what she carries, in her hand: a word-stone at the river and a returned book in the shop */
async function carry() {
  let page = await open({ ...initialState('forest'), riverBeat: 'hollowRevealed' });
  await page.waitForFunction(() => window.__sage!.wordStones() !== null, undefined, { timeout: 20_000 });
  const stone = (await page.evaluate(() => window.__sage!.wordStones()))!.stones[3]!;
  await page.evaluate(([x, z]) => window.__sage!.place(x + 0.9, z + 0.6, -1.2), [stone.x, stone.z] as const);
  await page.getByText(OBJECTIVES.liftStone(RIVER_VERSE.answers[3]!)).waitFor({ timeout: 8000 });
  await page.keyboard.press('e');
  await page.waitForFunction(() => window.__story?.().stoneInHand === 3, undefined, { timeout: 5000 });
  await carryStills(page, '8-carrying-stone');

  page = await open(initialState());
  await page.evaluate(([x, z]) => window.__sage!.place(x, z, 0), [ORIGIN.x + CART_STAND.x, ORIGIN.z + CART_STAND.z] as const);
  await page.getByText(`Pick up ${RETURNS[0]!.title}`).waitFor({ timeout: 8000 });
  await page.keyboard.press('e');
  await page.waitForFunction(() => window.__story?.().bookInHand === 0, undefined, { timeout: 5000 });
  await carryStills(page, '9-carrying-book');
}

try {
  const runs = { joys, reveal, river, grove, meadow, carry };
  for (const [name, run] of Object.entries(runs)) {
    if (only && only !== name) continue;
    await run();
    console.log(`ok  ${name}`);
  }
  console.log(`stills in ${dir}`);
} finally {
  if (log.length) console.log(log.slice(0, 8).join('\n'));
  await browser.close();
}
