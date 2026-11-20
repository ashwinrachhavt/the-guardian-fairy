/**
 * The ground and water from the critic's angles (2026-11-21: ev05, ev06, ev07, ev28): the river bend from above and
 * from behind Sage with the stepping stones laid, the creek's banks low, the falls and its plunge pool, the glass grove's
 * floor and slope, and the trail at night. One browser, one page at a time.
 *
 *   BASE_URL=http://localhost:3131 pnpm tsx scripts/ground-shots.ts <before|after> [--tier=low] [--only=a,b]
 *   → artifacts/ground/<n>-<name>/<tag>.png
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from 'playwright-core';
import { creekX, SITES, TRAIL, VALLEY } from '../engine/world/valley/layout';
import { launch, openGame, ROOT } from './lib/browser';

type View = { name: string; spot: string; look: string; tod: string; eye: [number, number]; lift: number; target: [number, number]; targetLift: number; park: [number, number] };

const bendZ = SITES.riverBend.z;
const bendX = creekX(bendZ);
const grove = SITES.glassGrove;
const fallsX = creekX(VALLEY.fallsZ + 4);
const trailAt = (z: number): [number, number] => {
  const i = TRAIL.findIndex(([, tz], k) => k > 0 && tz <= z);
  const [ax, az] = TRAIL[i - 1]!;
  const [bx, bz] = TRAIL[i]!;
  return [ax + ((bx - ax) * (az - z)) / (az - bz), z];
};

const VIEWS: View[] = [
  { name: '3-creek-low-morning', spot: 'river-bend', look: 'illusion', tod: 'morning', eye: [bendX + 4.5, bendZ + 3], lift: 1.2, target: [bendX - 1, bendZ - 9], targetLift: -0.3, park: [7, 10] },
  { name: '3-creek-low-hollow', spot: 'river-bend', look: 'hollow', tod: 'overcast', eye: [bendX + 4.5, bendZ + 3], lift: 1.2, target: [bendX - 1, bendZ - 9], targetLift: -0.3, park: [7, 10] },
  { name: '4-creek-reach-golden', spot: 'glass-grove', look: 'restored', tod: 'golden', eye: [creekX(70) + 6, 70], lift: 2.2, target: [creekX(52), 52], targetLift: -0.5, park: [8, 8] },
  { name: '5-falls-golden', spot: 'falls', look: 'restored', tod: 'golden', eye: [fallsX + 3, VALLEY.fallsZ + 17], lift: 2, target: [creekX(VALLEY.fallsZ), VALLEY.fallsZ + 1], targetLift: 0.5, park: [6, 6] },
  { name: '5-falls-hollow', spot: 'falls', look: 'hollow', tod: 'overcast', eye: [fallsX + 3, VALLEY.fallsZ + 17], lift: 2, target: [creekX(VALLEY.fallsZ), VALLEY.fallsZ + 1], targetLift: 0.5, park: [6, 6] },
  { name: '6-grove-golden', spot: 'glass-grove', look: 'restored', tod: 'golden', eye: [grove.x - 6, grove.z + 10], lift: 1.7, target: [grove.x + 14, grove.z - 4], targetLift: 1.2, park: [-4, 8] },
  { name: '6-grove-hollow', spot: 'glass-grove', look: 'hollow', tod: 'overcast', eye: [grove.x - 6, grove.z + 10], lift: 1.7, target: [grove.x + 14, grove.z - 4], targetLift: 1.2, park: [-4, 8] },
  { name: '7-grove-floor', spot: 'glass-grove', look: 'restored', tod: 'golden', eye: [grove.x + 2, grove.z + 6], lift: 1.7, target: [grove.x + 6, grove.z - 2], targetLift: 0, park: [-4, 8] },
  { name: '8-night-trail', spot: 'meadow', look: 'restored', tod: 'night', eye: trailAt(-90), lift: 1.7, target: trailAt(-104), targetLift: 0.4, park: [3, 9] },
];

const args = process.argv.slice(2);
const tag = args.find((a) => !a.startsWith('--')) ?? 'shot';
const only = args.find((a) => a.startsWith('--only='))?.slice(7).split(',');
const tier = args.find((a) => a.startsWith('--tier='))?.slice(7);
const wanted = (name: string) => !only || only.some((o) => name.includes(o));
const extra: Record<string, string> = tier ? { tier } : {};
const still = (page: Page, name: string) => {
  const dir = join(ROOT, 'artifacts', 'ground', name);
  mkdirSync(dir, { recursive: true });
  console.log(name);
  return page.screenshot({ path: join(dir, `${tag}${tier ? `-${tier}` : ''}.png`) });
};

const session = await launch();
try {
  for (const view of VIEWS.filter((v) => wanted(v.name))) {
    const page = await session.newPage();
    await openGame(page, { spot: view.spot, look: view.look, tod: view.tod, ...extra });
    await page.waitForTimeout(2000);
    await page.evaluate(
      ([ex, ez, lift, tx, tz, targetLift, parkX, parkZ]) => {
        const sage = window.__sage!;
        sage.place(ex!, ez!, 0.5);
        const ground = sage.state().position[1]!;
        sage.place(ex! + parkX!, ez! + parkZ!, 0.5);
        sage.cameraPose([ex!, ground + lift!, ez!], [tx!, ground + targetLift!, tz!]);
      },
      [...view.eye, view.lift, ...view.target, view.targetLift, ...view.park],
    );
    await page.waitForTimeout(2500);
    await still(page, view.name);
  }
  if (wanted('stones') || wanted('1-') || wanted('2-')) {
    // the stepping stones exist only in the story: resume a save standing at the still water
    const page = await session.newPage();
    const save = { saveVersion: 5, chapter: 'river', bookInHand: null, booksShelved: [], closing: [], riverBeat: 'hollowRevealed', joys: [], stoneInHand: null, stonesPlaced: [], verseMended: false, outfit: 'forest', pagesFound: [], voices: null, clues: 0, keeperBeat: 'tracking', blessed: false, memories: [] };
    await page.addInitScript((json) => window.localStorage.setItem('sage.story', json), JSON.stringify(save));
    await openGame(page, { story: '1', start: 'forest', ai: 'off', ...extra });
    await page.waitForFunction(() => !!window.__story && window.__sage!.wordStones() !== null, undefined, { timeout: 40_000 });
    await page.waitForTimeout(6000);
    const laid = (await page.evaluate(() => window.__sage!.wordStones()))!;
    const mid = laid.places[2]!;
    const stand = laid.stand;
    for (const look of ['hollow', 'restored'] as const) {
      await page.evaluate((l) => window.__sage!.setLook(l), look);
      // ev05a: from high over the far bank; ev06: behind her on the bank, looking along the stones
      await page.evaluate(([sx, sz, tx, tz]) => {
        const sage = window.__sage!;
        sage.place(sx!, sz!, 0.5);
        const g = sage.state().position[1]!;
        sage.cameraPose([tx! + 9, g + 9, tz! + 12], [tx!, g - 0.5, tz!]);
      }, [stand.x + 0.6, stand.z + 0.3, mid.x, mid.z] as const);
      await page.waitForTimeout(2000);
      await still(page, `1-river-above-${look}`);
      await page.evaluate(([sx, sz, tx, tz]) => {
        const sage = window.__sage!;
        sage.place(sx!, sz!, 0.5);
        const g = sage.state().position[1]!;
        sage.cameraPose([sx! + 1.4, g + 1.7, sz! + 3.2], [tx!, g - 0.2, tz! - 1.5]);
      }, [stand.x + 0.6, stand.z + 0.3, mid.x, mid.z] as const);
      await page.waitForTimeout(2000);
      await still(page, `2-stones-behind-${look}`);
    }
  }
} finally {
  await session.browser.close();
}
console.log(session.console.slice(0, 6).join('\n') || 'no console errors');
