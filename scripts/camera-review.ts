/**
 * Stills of the camera and framing moments the critic flagged (2026-11-21): foliage at the lens and through her head,
 * the free-roam entry, Granny at dawn, the transformation, the level openings, and the release in the den.
 * Usage: BASE_URL=... pnpm tsx scripts/camera-review.ts <label> [item ...]; stills go to artifacts/camera/<item>/<label>*.png.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from 'playwright-core';
import { launch, openGame, BASE_URL, ROOT } from './lib/browser';
import { wanderingSave } from './lib/wanderSave';
import { CLUES, creekX, DEN, MEADOW_ANIMALS, SITES, SPOTS } from '../engine/world/valley/layout';
import { DEN_ZONE } from '../game/keeperTrail';
import { mistFrontFor } from '../game/Director';
import { initialState } from '../game/story/state';

const label = process.argv[2] ?? 'after';
const ITEMS = ['1-foliage', '2-wander', '3-granny', '4-transform', '5-openings', '6-release', '7-glance'] as const;
const wanted = process.argv.slice(3);
const items = ITEMS.filter((i) => !wanted.length || wanted.some((w) => i.startsWith(w)));
const { browser, newPage, console: log } = await launch();
let page: Page = await newPage();
const shot = async (item: string, suffix = '') => {
  const dir = join(ROOT, 'artifacts', 'camera', item);
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: join(dir, `${label}${suffix}.png`) });
};
const wait = (seconds: number) => page.waitForTimeout(seconds * 1000);
const bare = async (query: Record<string, string>) => {
  page = await newPage();
  await openGame(page, { tier: 'high', ...query });
};
const RIVER_Z = SITES.riverBend.z;
const GRANNY_SPOT = { x: SPOTS.falls!.x + 1.5, z: SPOTS.falls!.z - 6 };
const mist = (chapter: 'river' | 'grove' | 'meadow' | 'keeper') => mistFrontFor({ ...initialState('forest'), chapter });

try {
  for (const item of items) {
    console.log(item);
    if (item === '1-foliage') {
      await bare({ spot: 'river-bend', look: 'illusion', tod: 'morning' });
      // a thicket at her back: the camera's arm ends inside it
      const bush = (await page.evaluate(() => window.__sage!.plantsNear(window.__sage!.state().position[0]!, window.__sage!.state().position[2]!, 40))).find((p) => p.kind === 'rhodo')!;
      await page.evaluate(([bx, bz, r]) => {
        const sage = window.__sage!;
        const [x, , z] = sage.state().position as [number, number, number];
        const dx = x - bx!;
        const dz = z - bz!;
        const d = Math.hypot(dx, dz);
        sage.place(bx! + (dx / d) * (r! + 0.9), bz! + (dz / d) * (r! + 0.9), Math.atan2(dx, -dz));
      }, [bush.x, bush.z, bush.scale]);
      await wait(2);
      await shot(item, '-thicket');
      // the lens inside the thicket, looking at her past it
      await page.evaluate(([bx, bz, r]) => {
        const sage = window.__sage!;
        const [x, y, z] = sage.state().position as [number, number, number];
        const dx = x - bx!;
        const dz = z - bz!;
        const d = Math.hypot(dx, dz);
        const g = sage.groundAt(bx! + (dx / d) * r! * 0.6, bz! + (dz / d) * r! * 0.6);
        sage.cameraPose([bx! + (dx / d) * r! * 0.6, g + 1.6, bz! + (dz / d) * r! * 0.6], [x, y + 1.2, z]);
      }, [bush.x, bush.z, bush.scale]);
      await wait(1);
      await shot(item, '-lens-in-thicket');
      await page.evaluate(() => window.__sage!.cameraFollow());
      // the biggest hemlocks by the grove: she walks past each 2.4 m out, so its low boughs cross the line to her head
      const hemlocks = (await page.evaluate(([x, z]) => window.__sage!.plantsNear(x!, z!, 70), [SITES.glassGrove.x, SITES.glassGrove.z])).filter((p) => p.kind === 'hemlock').sort((a, b) => b.scale - a.scale);
      for (const [i, h] of hemlocks.slice(0, 2).entries()) {
        for (const [j, a] of [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].entries()) {
          await page.evaluate(([hx, hz, ang]) => {
            const sage = window.__sage!;
            // camera yaw: forward (sin y, -cos y); walk tangentially round the trunk
            sage.place(hx! + Math.cos(ang!) * 2.4, hz! + Math.sin(ang!) * 2.4, ang!);
          }, [h.x, h.z, a]);
          await wait(1.4);
          await shot(item, `-hemlock${i}-${j}`);
        }
      }
    }
    if (item === '2-wander') {
      page = await newPage();
      const url = `${BASE_URL}/?debug=1&hud=0&test=1&story=1&ai=off&tier=high`;
      await page.goto(url);
      await page.evaluate((s) => window.localStorage.setItem('sage.story', JSON.stringify(s)), wanderingSave());
      await page.goto(url);
      await page.waitForFunction(() => (window.__sage?.stats().frames ?? 0) > 60 && (window.__sage?.finds().length ?? 0) === 40, undefined, { timeout: 120_000 });
      await wait(2.5);
      await shot(item);
    }
    if (item === '3-granny') {
      for (const [i, stand] of [SPOTS.falls!, { x: SPOTS.falls!.x - 2, z: SPOTS.falls!.z - 6, yaw: Math.PI }].entries()) {
        await bare({ spot: 'falls', look: 'restored', tod: 'dawn' });
        await page.evaluate(([x, z, yaw, gx, gz]) => {
          const sage = window.__sage!;
          sage.setOutfit('fairy');
          sage.api.showKeeper(true);
          sage.api.keeperPose('open');
          sage.api.setHoardLit(false);
          sage.place(x!, z!, yaw!);
          sage.api.grannyAppear({ x: gx!, z: gz! }, 600);
        }, [stand.x, stand.z, stand.yaw, GRANNY_SPOT.x, GRANNY_SPOT.z]);
        await wait(7);
        console.log('  granny', i, JSON.stringify(await page.evaluate(() => ({ cam: window.__sage!.cameraState(), at: window.__sage!.state().position, box: window.__sage!.letterboxed() }))));
        await shot(item, `-${i}`);
      }
    }
    if (item === '4-transform') {
      await bare({ spot: 'meadow', look: 'restored', tod: 'golden' });
      const deer = MEADOW_ANIMALS.deer;
      await page.evaluate(([x, z]) => window.__sage!.place(x! + 3, z! + 3, 0), [deer.x, deer.z]);
      await wait(1);
      await page.evaluate(() => void window.__sage!.api.transform(11));
      for (const [i, at] of [2.5, 5.5, 8.5].entries()) {
        await wait(i === 0 ? at : 3);
        await shot(item, `-${i}`);
      }
    }
    if (item === '5-openings') {
      const openings = [
        { name: 'grove', at: { x: creekX(RIVER_Z + 4) + 3.6, z: RIVER_Z + 4 }, toward: SITES.glassGrove, mistFrom: mist('river'), mistTo: mist('grove'), tod: 'morning' },
        { name: 'meadow', at: { x: SITES.glassGrove.x - 2, z: SITES.glassGrove.z - 6 }, toward: SITES.meadow, mistFrom: mist('grove'), mistTo: mist('meadow'), tod: 'golden' },
        { name: 'keeper', at: { x: MEADOW_ANIMALS.deer.x + 3, z: MEADOW_ANIMALS.deer.z + 3 }, toward: CLUES[0]!, mistFrom: mist('meadow'), mistTo: null, tod: 'dusk' },
      ];
      for (const o of openings) {
        await bare({ spot: 'trailhead', look: 'restored', tod: o.tod });
        await page.evaluate(([x, z, tx, tz, from]) => {
          const sage = window.__sage!;
          sage.place(x!, z!, Math.atan2(tx! - x!, -(tz! - z!)));
          sage.api.setMistFront(from, 0);
        }, [o.at.x, o.at.z, o.toward.x, o.toward.z, o.mistFrom] as const);
        await wait(1);
        await page.evaluate(([tx, tz, to]) => void window.__sage!.api.openWay({ x: tx!, z: tz! }, to, 6), [o.toward.x, o.toward.z, o.mistTo] as const);
        for (const [i, gap] of [1.3, 1.6, 1.6].entries()) {
          await wait(gap);
          await shot(item, `-${o.name}${i}`);
        }
      }
    }
    if (item === '6-release') {
      await bare({ spot: 'falls', look: 'restored', tod: 'night' });
      await page.evaluate(([x, z]) => {
        const sage = window.__sage!;
        sage.setOutfit('fairy');
        sage.setWorld({ hollow: 0.6 });
        sage.api.showKeeper(true);
        sage.api.keeperPose('open');
        sage.api.setHoardLit(true);
        sage.place(x!, z!, 0.5);
      }, [DEN_ZONE.x, DEN_ZONE.z]);
      await wait(1.5);
      // as the Director's releaseHoard does; before the fix it framed the release with a generic regard()
      await page.evaluate(([dx, dz, regard]) => {
        const api = window.__sage!.api;
        void Promise.all([api.releaseMemories(9), api.changeWorld({ hollow: 0, heal: { valley: 600 } }, 10), api.blendLight('dawn', 12), regard ? api.regard({ x: dx!, z: dz! + 6, height: 5 }, 11) : null]);
      }, [DEN.x, DEN.z, label === 'before'] as const);
      for (const [i, gap] of [2, 3, 3].entries()) {
        await wait(gap);
        await shot(item, `-${i}`);
      }
    }
    if (item === '7-glance') {
      await bare({ spot: 'meadow', look: 'restored', tod: 'golden' });
      for (const animal of ['raven', 'frog'] as const) {
        const a = MEADOW_ANIMALS[animal];
        // where the playthrough stands to send an orb: three steps off, facing it
        const from = { x: a.x + (a.x < SITES.meadow.x ? 3 : -3), z: a.z + (a.z < SITES.meadow.z ? 3 : -3) };
        await page.evaluate(([x, z, ax, az]) => window.__sage!.place(x!, z!, Math.atan2(ax! - x!, -(az! - z!))), [from.x, from.z, a.x, a.z]);
        await wait(1.2);
        await page.evaluate((n) => window.__sage!.api.animalReact(n, 'confused'), animal);
        await wait(0.75);
        await shot(item, `-${animal}`);
        await wait(1.5);
      }
    }
  }
  const errors = log.filter((l) => l.startsWith('[pageerror]'));
  if (errors.length) console.log(errors.join('\n'));
} finally {
  await browser.close();
}
console.log(`stills in artifacts/camera/ (${label})`);
