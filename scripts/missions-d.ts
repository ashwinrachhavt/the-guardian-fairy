/**
 * Stills of the meadow and keeper missions with their powers (SCOPE_PLAN §4): Listen's threads in the meadow, a voice
 * riding an orb, a wrong animal's confusion, the keeper's tracks without and with Listen, an orb-lit dark stretch,
 * rising to the den's ledge, and the jars breaking. Each starts from a save at its chapter. PNGs go to
 * artifacts/missions-d/.
 *
 *   BASE_URL=http://localhost:3124 pnpm tsx scripts/missions-d.ts [meadow|keeper]
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from 'playwright-core';
import { CLUES, DEN, DEN_LEDGE, MEADOW_ANIMALS } from '../engine/world/valley/layout';
import { DARK_CLUES, DEN_ZONE } from '../game/keeperTrail';
import { initialVoices } from '../game/puzzle/voices';
import { initialState, SAVE_VERSION, type StoryState } from '../game/story/state';
import { BASE_URL, launch, ROOT } from './lib/browser';

const dir = join(ROOT, 'artifacts', 'missions-d');
mkdirSync(dir, { recursive: true });
const only = process.argv[2];
const { browser, newPage, console: log } = await launch();

const passed: StoryState = {
  ...initialState('forest'),
  saveVersion: SAVE_VERSION,
  riverBeat: 'transformed',
  verseMended: true,
  stonesPlaced: [0, 1, 2, 3, 4],
  pagesFound: [0, 1, 2, 3, 4],
  memories: [{ site: 'river', sense: null, text: 'The creek behind the house.', reply: 'The river keeps it.', at: new Date(0).toISOString() }],
};
const MEADOW: StoryState = { ...passed, chapter: 'meadow', voices: initialVoices(), powers: { listen: true, orb: true, levitate: false } };
const KEEPER: StoryState = {
  ...passed,
  chapter: 'keeper',
  outfit: 'fairy',
  voices: { holding: { deer: 'deer', frog: 'frog', raven: 'raven', hummingbird: 'hummingbird' }, carried: null, misses: 0 },
  powers: { listen: true, orb: true, levitate: true },
};

async function open(save: StoryState): Promise<Page> {
  const page = await newPage();
  await page.addInitScript((s) => window.localStorage.setItem('sage.story', s), JSON.stringify(save));
  await page.goto(`${BASE_URL}/?debug=1&test=1&story=1&ai=off`);
  await page.waitForFunction(() => (window.__sage?.stats().frames ?? 0) > 60 && !!window.__story, undefined, { timeout: 120_000 });
  await page.waitForTimeout(1500);
  return page;
}
const shot = (page: Page, name: string) => page.screenshot({ path: join(dir, `${name}.png`) });
const story = (page: Page) => page.evaluate(() => window.__story!());
const place = (page: Page, x: number, z: number, yaw: number) => page.evaluate(([px, pz, py]) => window.__sage!.place(px, pz, py), [x, z, yaw] as const);
/** camera yaw that looks from (x, z) toward (tx, tz): the camera sits behind her along −(sin yaw, −cos yaw) */
const facing = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, -(tz - z));

try {
  if (!only || only === 'meadow') {
    const page = await open(MEADOW);
    const deer = MEADOW_ANIMALS.deer;
    const frog = MEADOW_ANIMALS.frog;
    const raven = MEADOW_ANIMALS.raven;
    // she stands by the deer, its wrong voice floating over it, and listens: a thread runs off toward the frog
    await place(page, deer.x + 1.6, deer.z + 2.2, facing(deer.x + 1.6, deer.z + 2.2, frog.x, frog.z));
    await page.waitForTimeout(1200);
    await shot(page, '1a-meadow-wisps');
    await page.evaluate(() => window.__sage!.listen(true));
    await page.waitForTimeout(1500);
    await shot(page, '1b-meadow-listen-threads');
    console.log('traces revealed:', (await page.evaluate(() => window.__sage!.traces())).filter((t) => t.revealed).map((t) => t.id).join(' '));
    await page.evaluate(() => window.__sage!.listen(false));
    await page.waitForTimeout(500);
    // E at the deer catches its wrong voice
    await page.getByText('Catch the wandering voice').waitFor({ timeout: 8000 });
    await page.keyboard.press('e');
    await page.waitForTimeout(800);
    console.log('carried after catch:', (await story(page)).voices?.carried);
    // E at the frog (its owner) by hand does nothing to the story
    await place(page, frog.x - 2, frog.z - 1.5, facing(frog.x - 2, frog.z - 1.5, frog.x, frog.z));
    await page.waitForTimeout(600);
    await page.keyboard.press('e');
    await page.waitForTimeout(700);
    console.log('carried after E at owner:', (await story(page)).voices?.carried);
    await shot(page, '2a-meadow-by-hand-refused');
    // the voice rides an orb to the raven (wrong): the raven is confused, the voice comes back
    const from = { x: raven.x - 2.2, z: raven.z + 3.4 };
    await place(page, from.x, from.z, facing(from.x, from.z, raven.x, raven.z));
    await page.waitForTimeout(900);
    await page.evaluate(([x, z]) => window.__sage!.castOrbToward(x, window.__sage!.groundAt(x, z) + 0.8, z), [raven.x, raven.z] as const);
    await page.waitForTimeout(180);
    await shot(page, '2b-meadow-wisp-riding-orb');
    await page.waitForTimeout(500);
    await shot(page, '2c-meadow-wrong-animal');
    console.log('after raven:', JSON.stringify((await story(page)).voices));
    // and then home to the frog
    const f2 = { x: frog.x + 1, z: frog.z - 6 };
    await place(page, f2.x, f2.z, facing(f2.x, f2.z, frog.x, frog.z));
    await page.waitForTimeout(800);
    await page.evaluate(([x, z]) => window.__sage!.castOrbToward(x, window.__sage!.groundAt(x, z) + 0.4, z), [frog.x, frog.z] as const);
    await page.waitForTimeout(900);
    await shot(page, '2d-meadow-frog-home');
    console.log('after frog:', JSON.stringify((await story(page)).voices));
  }

  if (!only || only === 'keeper') {
    const page = await open(KEEPER);
    await page.waitForTimeout(2500);
    const c = CLUES[0]!;
    const near = { x: c.x + 1.5, z: c.z + 3.5 };
    await place(page, near.x, near.z, facing(near.x, near.z, c.x, c.z));
    await page.waitForTimeout(1500);
    await shot(page, '3a-keeper-tracks-off');
    console.log('clues without Listen:', (await story(page)).clues);
    await page.evaluate(() => window.__sage!.listen(true));
    await page.waitForTimeout(1200);
    await shot(page, '3b-keeper-tracks-listen');
    await page.waitForFunction(() => window.__story!().clues === 1, undefined, { timeout: 5000 }).catch(() => {});
    console.log('clues with Listen:', (await story(page)).clues);
    await page.evaluate(() => window.__sage!.listen(false));
    // a dark stretch, before and after an orb
    const dark = CLUES[DARK_CLUES[0]!]!;
    // follow the trail, listening, as far as the dark sign
    for (let i = (await story(page)).clues; i < DARK_CLUES[0]!; i++) {
      const ci = CLUES[i]!;
      await place(page, ci.x + 1, ci.z + 1, 0);
      await page.evaluate(() => window.__sage!.listen(true));
      await page.waitForFunction((n) => window.__story!().clues > n, i, { timeout: 5000 });
    }
    const dn = { x: dark.x + 2, z: dark.z + 5 };
    await place(page, dn.x, dn.z, facing(dn.x, dn.z, dark.x, dark.z));
    await page.waitForTimeout(2000);
    await shot(page, '4a-keeper-dark-listening');
    console.log('dark sign revealed before light:', (await page.evaluate(() => window.__sage!.traces())).some((t) => t.id === `track-${2}` && t.revealed));
    await page.evaluate(([x, z]) => window.__sage!.castOrbToward(x, window.__sage!.groundAt(x, z), z), [dark.x, dark.z] as const);
    await page.waitForTimeout(1800);
    await shot(page, '4b-keeper-dark-orb-lit');
    await page.evaluate(() => window.__sage!.listen(false));
    await page.waitForTimeout(800);
    await shot(page, '4c-keeper-dark-orb-lit-no-listen');
    // rising to the ledge
    const front = { x: DEN_LEDGE.x - 1, z: DEN_LEDGE.z + DEN_LEDGE.halfZ + 2.5 };
    await place(page, front.x, front.z, facing(front.x, front.z, DEN.x, DEN.z));
    await page.waitForTimeout(1500);
    await shot(page, '5a-ledge-from-below');
    await page.evaluate(() => window.__sage!.walk(2.5, { moveY: 1 }));
    await page.waitForTimeout(2800);
    console.log('walking into the ledge, height', (await page.evaluate(() => window.__sage!.state().position[1]))!.toFixed(2), 'top', (await page.evaluate(() => window.__sage!.ledgeTop())).toFixed(2));
    await page.evaluate(() => window.__sage!.walk(0.4, { jump: true, jumpHeld: true }));
    await page.waitForTimeout(350);
    await page.evaluate(() => window.__sage!.walk(2.4, { jumpHeld: true }));
    await page.waitForTimeout(1300);
    await shot(page, '5b-levitating-to-ledge');
    await page.evaluate(() => window.__sage!.walk(2, { moveY: 1, jumpHeld: true }));
    await page.waitForTimeout(2200);
    await page.evaluate(() => window.__sage!.walk(1.5, { moveY: 1 }));
    await page.waitForTimeout(1800);
    await shot(page, '5c-on-the-ledge');
    console.log('on the ledge:', JSON.stringify(await page.evaluate(() => window.__sage!.state().position)), 'story', (await story(page)).keeperBeat);
    // the den: sit with him, write, then break jars
    await place(page, DEN_ZONE.x, DEN_ZONE.z, facing(DEN_ZONE.x, DEN_ZONE.z, DEN.x, DEN.z));
    await page.getByText('Sit with the keeper').waitFor({ timeout: 8000 });
    await page.keyboard.press('e');
    await page.getByLabel('Your memory').fill('My aunt, who forgot my name and still saved me a seat.');
    await page.getByRole('button', { name: 'Offer this memory' }).click();
    await page.waitForFunction(() => window.__story!().keeperBeat === 'releasing', undefined, { timeout: 10_000 });
    await page.waitForTimeout(9000);
    await shot(page, '6a-den-jars');
    const jars = await page.evaluate(() => window.__sage!.jars());
    const target = jars.sort((a, b) => b.z - a.z)[0]!;
    await page.evaluate(([x, y, z]) => window.__sage!.castOrbToward(x, y, z), [target.x, target.y, target.z] as const);
    await page.waitForTimeout(450);
    await shot(page, '6b-jar-breaking');
    console.log('jars left', (await page.evaluate(() => window.__sage!.jars())).length, 'of', jars.length);
  }
  const errors = log.filter((l) => l.startsWith('[pageerror]') || (l.startsWith('[error]') && !l.includes('404')));
  if (errors.length) console.log(errors.join('\n'));
  console.log(`stills in ${dir}`);
} finally {
  await browser.close();
}
