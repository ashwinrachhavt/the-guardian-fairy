/**
 * Before/after stills for the characters-and-controls pass (critic 2026-11-21): the orb reticle and aim assist, the
 * Listen look, the guidance at the den ledge, the deer and the other meadow animals, the keeper, and the fairy dress
 * at night. `BASE_URL=... pnpm tsx scripts/characters-shots.ts before|after [item...]` → artifacts/characters/<n>-<name>/.
 * Each scene is a story save, so the Director sets the world as in play. Silent: the harness browser is muted.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from 'playwright-core';
import { CLUES, DEN, DEN_LEDGE, MEADOW_ANIMALS, NOTE_PAGE_SPOTS, SITES } from '../engine/world/valley/layout';
import { initialVoices } from '../game/puzzle/voices';
import { initialState, type StoryState } from '../game/story/state';
import { BASE_URL, launch, ROOT } from './lib/browser';

const when = process.argv[2] === 'after' ? 'after' : 'before';
const only = process.argv.slice(3);
const river = { site: 'river' as const, sense: 'sound' as const, text: 'The creek behind the house, loud after rain.', reply: 'We remember.', at: '2026-11-19T00:00:00Z' };
const afterRiver: StoryState = { ...initialState('forest'), riverBeat: 'transformed', verseMended: true, stonesPlaced: [0, 1, 2, 3, 4], chapter: 'grove', memories: [river], powers: { listen: true, orb: false, levitate: false } };
const meadow: StoryState = { ...afterRiver, chapter: 'meadow', pagesFound: [0, 1, 2, 3, 4], voices: initialVoices(), powers: { listen: true, orb: true, levitate: false } };
const trail = (clues: number): StoryState => ({ ...afterRiver, chapter: 'keeper', pagesFound: [0, 1, 2, 3, 4], voices: null, outfit: 'fairy', clues, powers: { listen: true, orb: true, levitate: true } });
const roam: StoryState = { ...trail(7), chapter: 'end', keeperBeat: 'releasing', blessed: true, wander: { unlocked: true, wandering: true, mushrooms: [], stones: [] } };

const { browser, newPage, console: log } = await launch();
const facing = (from: { x: number; z: number }, to: { x: number; z: number }) => Math.atan2(to.x - from.x, -(to.z - from.z));

async function open(story: StoryState, extra = ''): Promise<Page> {
  const page = await newPage();
  const url = `${BASE_URL}/?debug=1&test=1&story=1&ai=off${extra}`;
  await page.goto(url);
  await page.evaluate((s) => window.localStorage.setItem('sage.story', JSON.stringify(s)), story);
  await page.goto(url);
  await page.waitForFunction(() => (window.__sage?.stats().frames ?? 0) > 90 && !!window.__story, undefined, { timeout: 90_000 });
  await page.waitForTimeout(1500);
  return page;
}

async function shot(page: Page, item: string, name: string) {
  const dir = join(ROOT, 'artifacts', 'characters', item, when);
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: join(dir, `${name}.png`) });
}

const place = (page: Page, at: { x: number; z: number }, look: { x: number; z: number }) =>
  page.evaluate(([x, z, yaw]) => window.__sage!.place(x, z, yaw), [at.x, at.z, facing(at, look)] as const);

const want = (item: string) => only.length === 0 || only.some((o) => item.startsWith(o));

try {
  if (want('1-orb') || want('4-deer')) {
    const page = await open(meadow, '&hud=1');
    const deer = MEADOW_ANIMALS.deer;
    if (want('1-orb')) {
      // the deer a little off the middle of the view, as a player would roughly aim
      const stand = { x: deer.x + 7.5, z: deer.z + 4 };
      await place(page, stand, { x: deer.x + 1.6, z: deer.z - 1.2 });
      await page.waitForTimeout(1800);
      await shot(page, '1-orb', 'aim-near-deer');
      const cast = await page.evaluate(() => window.__sage!.castOrb());
      await page.waitForTimeout(240);
      await shot(page, '1-orb', 'orb-in-flight');
      await page.waitForTimeout(1500);
      console.log('orb cast', cast, 'landed on', JSON.stringify(await page.evaluate(() => window.__sage!.lastOrbHit())));
      // nothing near the middle of the view: the orb flies straight
      await place(page, { x: SITES.meadow.x, z: SITES.meadow.z + 2 }, { x: SITES.meadow.x + 30, z: SITES.meadow.z + 20 });
      await page.waitForTimeout(1500);
      await shot(page, '1-orb', 'aim-open-ground');
    }
    if (want('4-deer')) {
      await page.evaluate(() => window.__sage!.setTimeOfDay('golden'));
      for (const [id, focus, reach] of [['deer', 0.8, 3.6], ['frog', 0.15, 0.9], ['raven', 0.5, 1.6], ['hummingbird', 1.2, 1.4]] as const) {
        const s = MEADOW_ANIMALS[id];
        await page.evaluate(
          ([x, z, h, d, mx, mz, id]) => {
            const sage = window.__sage!;
            // Sage stands beside the deer for scale; the others are shown on their own
            if (id === 'deer') sage.place(x + 1.3, z + 0.4, 0);
            else sage.place(x - 9, z - 9, 0);
            const gy = sage.groundAt(x, z);
            const yaw = Math.atan2(mx - x, mz - z) + Math.PI / 3;
            sage.cameraPose([x + Math.sin(yaw) * d, gy + h + 0.35, z + Math.cos(yaw) * d], [x + (id === 'deer' ? 0.6 : 0), gy + h, z]);
          },
          [s.x, s.z, focus, reach, SITES.meadow.x, SITES.meadow.z, id] as const,
        );
        await page.waitForTimeout(1100);
        await shot(page, '4-deer', id);
      }
      await page.evaluate(() => window.__sage!.cameraFollow());
      // the deer as she comes across it in play
      await place(page, { x: deer.x + 4.5, z: deer.z + 3 }, { x: deer.x + 0.3, z: deer.z - 1 });
      await page.waitForTimeout(1800);
      await shot(page, '4-deer', 'deer-in-play');
    }
  }

  if (want('2-listen')) {
    const page = await open(afterRiver, '&hud=0');
    const trace = (await page.evaluate(() => window.__sage!.traces())).find((t) => t.id === 'grove-feather')!;
    const angle = Math.atan2(NOTE_PAGE_SPOTS[2]!.z - SITES.glassGrove.z, NOTE_PAGE_SPOTS[2]!.x - SITES.glassGrove.x) + 0.9;
    const stand = { x: trace.x + Math.cos(angle) * 4.2, z: trace.z + Math.sin(angle) * 4.2 };
    await place(page, stand, { x: trace.x - Math.sin(angle) * 1.3, z: trace.z + Math.cos(angle) * 1.3 });
    await page.waitForTimeout(1800);
    await shot(page, '2-listen', 'grove-off');
    await page.evaluate(() => window.__sage!.listen(true));
    await page.waitForTimeout(1500);
    await shot(page, '2-listen', 'grove-on');
    await page.evaluate(() => window.__sage!.listen(false));
    const m = await open(meadow, '&hud=0');
    const frog = MEADOW_ANIMALS.frog;
    const a = Math.atan2(frog.z - SITES.meadow.z, frog.x - SITES.meadow.x) + Math.PI + 0.5;
    await place(m, { x: frog.x + Math.cos(a) * 4.6, z: frog.z + Math.sin(a) * 4.6 }, frog);
    await m.waitForTimeout(1500);
    await shot(m, '2-listen', 'meadow-off');
    await m.evaluate(() => window.__sage!.listen(true));
    await m.waitForTimeout(1500);
    await shot(m, '2-listen', 'meadow-on');
  }

  if (want('3-ledge') || want('6-fairy')) {
    // the last sign lies in the dark stretch near the falls
    const page = await open(trail(5), '&hud=1');
    const dark = CLUES[5]!;
    if (want('6-fairy')) {
      await place(page, { x: CLUES[3]!.x, z: CLUES[3]!.z }, CLUES[4]!);
      await page.waitForTimeout(2000);
      await shot(page, '6-fairy', 'night-trail');
      const y = await page.evaluate(([x, z]) => window.__sage!.groundAt(x, z), [CLUES[3]!.x, CLUES[3]!.z] as const);
      const yaw = facing(CLUES[3]!, CLUES[4]!);
      await page.evaluate(
        ([x, y, z, yaw]) => window.__sage!.cameraPose([x + Math.sin(yaw) * 2.4, y + 1.3, z - Math.cos(yaw) * 2.4], [x, y + 1.0, z]),
        [CLUES[3]!.x, y, CLUES[3]!.z, yaw] as const,
      );
      await page.waitForTimeout(1200);
      await shot(page, '6-fairy', 'night-front');
      await page.evaluate(() => window.__sage!.cameraFollow());
    }
    if (want('3-ledge')) {
      await place(page, { x: dark.x + 2, z: dark.z + 2 }, DEN);
      await page.waitForTimeout(1500);
      await shot(page, '3-ledge', 'in-dark-stretch');
      // walk out of the dark stretch to the foot of the ledge
      const foot = { x: DEN_LEDGE.x + 1, z: DEN_LEDGE.z + DEN_LEDGE.halfZ + 1.6 };
      await page.evaluate(([x, z]) => Promise.race([window.__sage!.walkTo(x, z), new Promise((r) => setTimeout(r, 8000))]), [foot.x, foot.z] as const);
      await place(page, foot, DEN);
      await page.waitForTimeout(1500);
      await shot(page, '3-ledge', 'ledge-foot');
      console.log('line at the ledge foot:', await page.evaluate(() => document.querySelector('[role=status]')?.textContent ?? '(none)'));
    }
  }

  if (want('5-keeper')) {
    const page = await open(trail(7), '&hud=0');
    await page.evaluate(() => window.__sage!.keeperPose('turned'));
    const top = await page.evaluate(() => window.__sage!.ledgeTop());
    await page.evaluate(
      ([x, z, y]) => {
        const sage = window.__sage!;
        sage.place(x + 3.2, z + 5.4, 0.5);
        sage.cameraPose([x + 2.6, y + 1.5, z + 6.6], [x, y + 1.15, z]);
      },
      [DEN.x, DEN.z, top] as const,
    );
    await page.waitForTimeout(3000);
    await shot(page, '5-keeper', 'den-night');
    // from well off to his side, where a card would turn edge-on
    await page.evaluate(([x, z, y]) => window.__sage!.cameraPose([x + 7, y + 1.6, z + 1], [x, y + 1.3, z]), [DEN.x, DEN.z, top] as const);
    await page.waitForTimeout(1500);
    await shot(page, '5-keeper', 'den-side');
    await page.evaluate(() => window.__sage!.cameraFollow());
    await place(page, { x: DEN_LEDGE.x + 2, z: DEN_LEDGE.z + DEN_LEDGE.halfZ + 6 }, DEN);
    await page.waitForTimeout(1800);
    await shot(page, '5-keeper', 'from-below-night');
    const r = await open(roam, '&hud=0&tod=golden');
    await place(r, { x: DEN_LEDGE.x + 2, z: DEN_LEDGE.z + DEN_LEDGE.halfZ + 9 }, DEN);
    await r.waitForTimeout(2000);
    await shot(r, '5-keeper', 'free-roam-day');
  }
} finally {
  if (log.length) console.log(log.slice(0, 20).join('\n'));
  await browser.close();
}
