/**
 * Plays the valley the way a first-time player would with guidance on: no teleports. Sage walks to wherever the
 * waypoint points, presses E when a prompt appears, and answers each page the game opens. At the river she sets the
 * words wherever she is led (the river refuses words out of order and then lights the right one); in the grove she
 * hears each tree's riddle, thinks of its answer and fetches it from the floor. It reports how long each chapter took
 * on foot and stops with the place and the story state if she makes no progress.
 *
 *   BASE_URL=http://localhost:3123 pnpm tsx scripts/first-time.ts
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { MEADOW_ANIMALS, TRAIL } from '../engine/world/valley/layout';
import { GROVE_RIDDLES, RIVER_VERSE } from '../content/trials';
import { GROVE_ANSWERS, OBJECT_NAMES } from '../game/groveObjects';
import { initialState, SAVE_VERSION, type StoryState } from '../game/story/state';
import { BASE_URL, launch, ROOT } from './lib/browser';

const dir = join(ROOT, 'artifacts', 'first-time');
mkdirSync(dir, { recursive: true });
const { browser, newPage, console: log } = await launch();
const page = await newPage();
const story = () => page.evaluate(() => window.__story?.()) as Promise<StoryState | undefined>;
const here = () => page.evaluate(() => window.__sage!.state().position.map((v) => Math.round(v * 10) / 10) as number[]);
const visible = (text: string) => page.getByText(text, { exact: false }).first().isVisible().catch(() => false);
const started = Date.now();
const clock = () => `${((Date.now() - started) / 1000).toFixed(0)} s`;

/** how many times in a row something has held her on the way to the same place */
let held = 0;
/** the grove: the last riddle she heard (by page) */
let riddle: number | null = null;
/** what she has come to pick up, as its prompt names it (null: anything) */
let wanted: string | null = null;

/** walk toward a point for a while; true when she got within reach of it */
async function walkToward(x: number, z: number, seconds: number, reach = 1.6): Promise<boolean> {
  void page.evaluate(([px, pz]) => void window.__sage!.walkTo(px, pz), [x, z] as const);
  const until = Date.now() + seconds * 1000;
  let last = await here();
  let still = 0;
  while (Date.now() < until) {
    await page.waitForTimeout(500);
    const now = await here();
    if (Math.hypot(now[0]! - x, now[2]! - z) < reach) {
      held = 0;
      return true;
    }
    still = Math.hypot(now[0]! - last[0]!, now[2]! - last[2]!) < 0.15 ? still + 1 : 0;
    last = now;
    // held by a rock or a trunk: step aside as a person would, then carry on. A boulder takes more than a step:
    // she goes further round each time, tries the other side after two goes, and hops in case it can be climbed
    if (still >= 4) {
      // unless what stopped her is the thing she came for: the prompt is up, so she presses E
      if (await page.locator('kbd', { hasText: 'E' }).first().isVisible().catch(() => false)) return false;
      held++;
      const seconds = Math.min(1.2 + held * 0.7, 4.5);
      await page.evaluate(([side, t, hop]) => window.__sage!.walk(t, { moveX: side, moveY: 0.3, jump: hop === 1 }), [Math.floor((held - 1) / 2) % 2 ? -1 : 1, seconds, held % 2] as const);
      await page.waitForTimeout(seconds * 1000 + 100);
      void page.evaluate(([px, pz]) => void window.__sage!.walkTo(px, pz), [x, z] as const);
      still = 0;
    }
  }
  return false;
}

try {
  // FROM=grove starts from a save with the river healed, to play the grove on its own
  if (process.env.FROM === 'grove') {
    const save = { ...initialState('forest'), saveVersion: SAVE_VERSION, chapter: 'grove', riverBeat: 'transformed', verseMended: true, stonesPlaced: [0, 1, 2, 3, 4], powers: { listen: true, orb: false, levitate: false } };
    await page.addInitScript((s) => window.localStorage.setItem('sage.story', s), JSON.stringify(save));
  }
  await page.goto(`${BASE_URL}/?debug=1&test=1&story=1&ai=off&start=forest${process.env.FROM === 'grove' ? '' : '&new=1'}`);
  await page.waitForFunction(() => (window.__sage?.stats().frames ?? 0) > 60 && !!window.__story, undefined, { timeout: 90_000 });
  let chapter = '';
  let arrived = false;
  let chapterStart = Date.now();
  let idle = 0;
  let before = JSON.stringify(await story());
  for (let step = 0; step < 400; step++) {
    const s = await story();
    if (!s) throw new Error('no story');
    if (s.chapter !== chapter) {
      if (chapter) console.log(`ok  ${chapter} finished on foot in ${((Date.now() - chapterStart) / 1000).toFixed(0)} s`);
      chapter = s.chapter;
      chapterStart = Date.now();
      await page.screenshot({ path: join(dir, `${step.toString().padStart(3, '0')}-${chapter}.png`) });
    }
    if (s.chapter === 'end') break;
    if (s.chapter === 'river' && s.riverBeat !== 'arriving' && !arrived) {
      arrived = true;
      console.log(`ok  the arrival took ${((Date.now() - chapterStart) / 1000).toFixed(0)} s on foot behind the chickadee, with ${s.joys.length} of its small joys found (${s.joys.join(', ') || 'none'})`);
      await page.screenshot({ path: join(dir, `${step.toString().padStart(3, '0')}-reveal.png`) });
    }

    // no card is ever a trial: the trials are in the world
    if (await page.getByRole('dialog', { name: 'A riddle' }).isVisible().catch(() => false)) throw new Error('a riddle card is on screen');
    // the grove: she listens for a tree's riddle (said in the world) and keeps it in mind
    if (s.chapter === 'grove') {
      for (const [p, r] of GROVE_RIDDLES.entries()) if (!s.pagesFound.includes(p) && (await visible(r.ask))) riddle = p;
      if (riddle !== null && s.pagesFound.includes(riddle)) riddle = null;
    }

    // whatever page the game has opened comes first
    if (await visible('Let Sage remember for me')) await page.getByRole('button', { name: 'Let Sage remember for me' }).click({ timeout: 3000 }).catch(() => {});
    else if (await page.getByLabel('Your memory').isVisible().catch(() => false)) {
      await page.getByLabel('Your memory').fill('She read to me long after she forgot my name.');
      await page.getByRole('button', { name: 'Offer this memory' }).click({ timeout: 3000 }).catch(() => {});
    } else if (await page.getByRole('dialog', { name: "A page of Granny's note" }).isVisible().catch(() => false)) {
      // she reads the page before she puts it away
      await page.waitForTimeout(1200);
      await page.keyboard.press('Space');
      await page.waitForTimeout(600);
    }
    else if (await page.getByRole('dialog', { name: 'The ending' }).isVisible().catch(() => false)) {
      await page.waitForTimeout(1500);
      await page.keyboard.press('Space');
    } else if (await page.evaluate(() => window.__sage!.letterboxed())) await page.waitForTimeout(1000);
    else {
      // the meadow is the one place the waypoint does not solve for her: she follows the prompts and the voices
      let target = await page.evaluate(() => window.__sage!.waypoint());
      // the arrival: she follows the chickadee, which shows her the small things on the way down to the water
      if (s.chapter === 'river' && s.riverBeat === 'arriving') {
        const bird = await page.evaluate(() => window.__sage!.state().chickadee);
        if (bird) target = { x: bird[0]!, z: bird[2]! };
      }
      // the river: she reads the verse and fetches the word for the gap where it breaks off
      wanted = null;
      if (s.chapter === 'river' && s.riverBeat === 'hollowRevealed' && !s.verseMended) {
        const next = [0, 1, 2, 3, 4].find((i) => !s.stonesPlaced.includes(i));
        const laid = await page.evaluate(() => window.__sage!.wordStones());
        if (next !== undefined && laid) {
          wanted = `“${RIVER_VERSE.answers[next]}”`;
          if (s.stoneInHand !== next) target = laid.stones[next]!;
        }
      }
      // the grove: once she has heard a riddle and holds nothing, she goes for its answer; holding it, she follows the
      // waypoint back to the tree
      if (s.chapter === 'grove' && riddle !== null) {
        const things = await page.evaluate(() => window.__sage!.groveObjects());
        const answer = things.lying.find((o) => o.kind === GROVE_ANSWERS[riddle!]);
        wanted = OBJECT_NAMES[GROVE_ANSWERS[riddle]!];
        if (things.held !== GROVE_ANSWERS[riddle] && answer) target = answer;
      }
      if (s.chapter === 'meadow' && s.voices) {
        const carried = s.voices.carried;
        const unsettled = (Object.keys(MEADOW_ANIMALS) as (keyof typeof MEADOW_ANIMALS)[]).filter((a) => s.voices!.holding[a] !== a);
        const animal = carried ?? unsettled[0];
        if (animal) target = MEADOW_ANIMALS[animal as keyof typeof MEADOW_ANIMALS];
      }
      if (target) {
        // far from it she keeps to the trail, as a person would; close to it she walks straight there
        const [x, , z] = await here();
        const far = Math.hypot(target.x - x!, target.z - z!) > 16;
        const ahead = TRAIL.filter(([, tz]) => (target.z < z! ? tz < z! - 3 && tz > target.z - 4 : tz > z! + 3 && tz < target.z + 4)).sort((a, b) => Math.abs(a[1] - z!) - Math.abs(b[1] - z!))[0];
        if (far && ahead) await walkToward(ahead[0], ahead[1], 6);
        else await walkToward(target.x, target.z, 6, s.chapter === 'meadow' ? 2.6 : 1.6);
      }
      else await page.waitForTimeout(1500);
      if (await page.locator('kbd', { hasText: 'E' }).first().isVisible().catch(() => false)) {
        // she only picks up what she came for: walking past another thing on the way is not a reason to take it
        const prompt = (await page.locator('p:has(kbd)').first().textContent().catch(() => '')) ?? '';
        if (!prompt.includes('Pick up') || !wanted || prompt.includes(wanted)) {
          await page.keyboard.press('e');
          await page.waitForTimeout(1200);
        }
      }
    }

    if (process.env.VERBOSE) console.log(`${clock()} ${s.chapter} ${JSON.stringify(await here())} pages ${s.pagesFound.join()} stones ${s.stonesPlaced.join()} hand ${s.stoneInHand} riddle ${riddle} way ${JSON.stringify(await page.evaluate(() => window.__sage!.waypoint()))} held ${(await page.evaluate(() => window.__sage!.groveObjects())).held} prompt ${(await page.locator('p:has(kbd)').allTextContents()).join('|')}`);
    const after = JSON.stringify(await story()) + JSON.stringify((await here()).map(Math.round));
    idle = after === before ? idle + 1 : 0;
    before = after;
    if (idle >= 45) {
      await page.screenshot({ path: join(dir, 'stuck.png') });
      throw new Error(`stuck at ${clock()}: she is at ${JSON.stringify(await here())} and the story is ${JSON.stringify(await story())}`);
    }
  }
  const end = await story();
  if (end?.chapter !== 'end') throw new Error(`ran out of steps in ${end?.chapter} at ${clock()}: ${JSON.stringify(end)}`);
  console.log(`first-time walk finished in ${clock()}; screenshots in ${dir}`);
} finally {
  if (log.length) console.log(log.slice(0, 6).join('\n'));
  await browser.close();
}
