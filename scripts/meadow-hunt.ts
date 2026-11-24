/**
 * The third trial as a hunt: stills of each animal where it wandered, then the mission played the long way round. She
 * begins at the frog by the grove, so the last voice goes home far from the meadow: she is asked back, and the meadow
 * heals when she is there. Checks the line said for each voice, the marks on the map, and that the animals are home
 * for the healing. Needs a running server; writes to artifacts/missions/meadow/.
 *
 *   BASE_URL=http://localhost:3141 pnpm tsx scripts/meadow-hunt.ts
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { MEADOW_HUNT } from '../content/meadow';
import { OBJECTIVES } from '../content/objectives';
import { ANIMALS_WANDERED, SITES } from '../engine/world/valley/layout';
import { initialVoices } from '../game/puzzle/voices';
import { initialState, SAVE_VERSION } from '../game/story/state';
import { launch, openGame, ROOT } from './lib/browser';
import { standOff, type WanderedAnimal } from './lib/hunt';

const dir = join(ROOT, 'artifacts', 'missions', 'meadow');
mkdirSync(dir, { recursive: true });
const { browser, newPage, console: log } = await launch();
const save = { ...initialState('forest'), saveVersion: SAVE_VERSION, chapter: 'meadow', riverBeat: 'transformed', verseMended: true, stonesPlaced: [0, 1, 2, 3, 4], pagesFound: [0, 1, 2, 3, 4], voices: initialVoices(), powers: { listen: true, orb: true, levitate: false } };
const ANIMALS = Object.keys(ANIMALS_WANDERED) as WanderedAnimal[];
const focus = { deer: 0.8, frog: 0.15, raven: 0.3, hummingbird: 1.3 } as const;
const open = async () => {
  const page = await newPage();
  await page.addInitScript((s) => window.localStorage.setItem('sage.story', s), JSON.stringify(save));
  await openGame(page, { story: '1', ai: 'off', hud: '1', tier: process.env.TIER ?? 'high' });
  await page.waitForFunction(() => window.__story?.().chapter === 'meadow' && window.__story?.().voices !== null, undefined, { timeout: 30_000 });
  await page.waitForTimeout(1500);
  return page;
};
try {
  let page = await open();
  for (const animal of ANIMALS) {
    const at = ANIMALS_WANDERED[animal];
    const from = standOff(animal);
    const [ux, uz] = [(from.x - at.x) / Math.hypot(from.x - at.x, from.z - at.z), (from.z - at.z) / Math.hypot(from.x - at.x, from.z - at.z)];
    for (const [name, metres, height] of [['far', 9, 2.2], ['near', 3.2, 0.9]] as const) {
      await page.evaluate(
        ([x, z, sx, sz, ux, uz, metres, height, lift]) => {
          const sage = window.__sage!;
          sage.place(sx, sz, Math.atan2(x - sx, -(z - sz)));
          const y = sage.groundAt(x, z);
          // a little to one side of her, so she does not stand between the camera and the animal
          sage.cameraPose([x + ux * metres - uz * 2.2, y + lift + height, z + uz * metres + ux * 2.2], [x, y + lift, z]);
        },
        [at.x, at.z, from.x, from.z, ux, uz, metres, height, focus[animal]] as const,
      );
      await page.waitForTimeout(1600);
      await page.screenshot({ path: join(dir, `${animal}-${name}.png`) });
    }
    console.log(`${animal}: at ${at.x.toFixed(1)}, ${at.z.toFixed(1)}, ${Math.hypot(at.x - SITES.meadow.x, at.z - SITES.meadow.z).toFixed(0)} m from the meadow's middle`);
  }

  // the mission, begun at the frog
  page = await open();
  const story = () => page.evaluate(() => window.__story!());
  const check = (ok: boolean, what: string) => {
    if (!ok) throw new Error(what);
    console.log(`ok  ${what}`);
  };
  const sendTo = async (animal: WanderedAnimal) => {
    const s = ANIMALS_WANDERED[animal];
    const from = standOff(animal);
    await page.evaluate(([x, z]) => window.__sage!.place(x, z, 0), [from.x, from.z] as const);
    await page.waitForTimeout(700);
    const cast = await page.evaluate(([x, z]) => window.__sage!.castOrbToward(x, window.__sage!.groundAt(x, z) + 0.8, z), [s.x, s.z] as const);
    if (!cast) throw new Error(`no orb would go to the ${animal}`);
    await page.waitForFunction((a) => window.__sage!.lastOrbHit()?.id === a, animal, { timeout: 4000 }).catch(async () => {
      throw new Error(`the orb sent to the ${animal} landed on ${JSON.stringify(await page.evaluate(() => window.__sage!.lastOrbHit()))}`);
    });
    await page.waitForTimeout(2200);
  };
  await page.getByText(OBJECTIVES.listen).waitFor({ timeout: 8000 });
  const frog = ANIMALS_WANDERED.frog;
  const beside = standOff('frog');
  await page.evaluate(([x, z]) => window.__sage!.place(x, z, 0.8), [(frog.x + beside.x) / 2, (frog.z + beside.z) / 2] as const);
  await page.getByText(OBJECTIVES.catchVoice).waitFor({ timeout: 8000 });
  await page.keyboard.press('e');
  await page.getByText(MEADOW_HUNT.where.raven).waitFor({ timeout: 5000 });
  await page.getByText(OBJECTIVES.carrying('raven')).waitFor({ timeout: 5000 });
  await page.screenshot({ path: join(dir, 'caught-at-the-frog.png') });
  check((await story()).voices?.carried === 'raven', 'E at the frog by the grove catches the caw, and she is told where the raven went');

  await sendTo('deer');
  check((await story()).voices?.misses === 1 && (await story()).voices?.carried === 'raven', 'an orb to the deer in the meadow confuses it and the caw comes back to her');
  await page.screenshot({ path: join(dir, 'deer-confused.png') });

  await sendTo('raven');
  await page.getByText(MEADOW_HUNT.where.hummingbird).waitFor({ timeout: 5000 });
  await page.screenshot({ path: join(dir, 'raven-home.png') });
  check((await story()).voices?.holding.raven === 'raven', 'the raven at the river bend takes its voice, and she is told where the hummingbird went');

  await page.keyboard.press('m');
  await page.waitForTimeout(900);
  await page.screenshot({ path: join(dir, 'map-marks.png') });
  check((await page.locator('[aria-label="The frog"]').count()) === 1 && (await page.locator('[aria-label="The raven"]').count()) === 1 && (await page.locator('[aria-label="The hummingbird"]').count()) === 0, 'the map marks the frog and the raven she has been to, and not the hummingbird');
  await page.keyboard.press('m');
  await page.waitForTimeout(500);

  await sendTo('hummingbird');
  await page.getByText(MEADOW_HUNT.where.deer).waitFor({ timeout: 5000 });
  await sendTo('deer');
  await page.getByText(MEADOW_HUNT.where.frog).waitFor({ timeout: 5000 });
  check((await story()).voices?.carried === 'frog', 'the chain runs through the ford and the meadow and leaves her the frog’s voice');
  await sendTo('frog');
  await page.getByText(MEADOW_HUNT.home).waitFor({ timeout: 6000 });
  await page.getByText(OBJECTIVES.meadowHome).waitFor({ timeout: 6000 });
  await page.screenshot({ path: join(dir, 'called-home.png') });
  await page.waitForTimeout(2500);
  check((await story()).chapter === 'meadow', 'the last voice goes home at the grove: she is asked back to the meadow, and it has not healed without her');

  await page.evaluate(([x, z]) => window.__sage!.place(x + 9, z + 9, 0.6), [SITES.meadow.x, SITES.meadow.z] as const);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: join(dir, 'gathered-in-the-meadow.png') });
  await page.waitForFunction(() => window.__story?.().chapter === 'keeper', undefined, { timeout: 40_000 });
  check(true, 'back in the meadow the animals are gathered and the meadow heals');
  if (log.length) console.log(log.slice(0, 10).join('\n'));
} finally {
  await browser.close();
}
console.log(`meadow stills in ${dir}`);
