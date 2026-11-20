/**
 * Visual proof for the powers (SCOPE_PLAN §3): Listen off and on in the grove, the meadow and on the keeper's trail,
 * and an ember orb in flight and landing on a glass tree. Each scene is a story save, so the Director places the
 * traces exactly as in play. PNGs go to artifacts/powers/. Silent: the harness browser is muted.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from 'playwright-core';
import { CLUES, MEADOW_ANIMALS, NOTE_PAGE_SPOTS, SITES } from '../engine/world/valley/layout';
import { initialVoices } from '../game/puzzle/voices';
import { initialState, type StoryState } from '../game/story/state';
import { BASE_URL, launch, ROOT } from './lib/browser';

const dir = join(ROOT, 'artifacts', 'powers');
mkdirSync(dir, { recursive: true });
const river = { site: 'river' as const, sense: 'sound' as const, text: 'The creek behind the house, loud after rain.', reply: 'We remember.', at: '2026-11-19T00:00:00Z' };
const afterRiver: StoryState = { ...initialState('forest'), riverBeat: 'transformed', verseMended: true, stonesPlaced: [0, 1, 2, 3, 4], chapter: 'grove', memories: [river], powers: { listen: true, orb: false, levitate: false } };
const SCENES: Record<string, StoryState> = {
  grove: afterRiver,
  meadow: { ...afterRiver, chapter: 'meadow', pagesFound: [0, 1, 2, 3, 4], voices: initialVoices(), powers: { listen: true, orb: true, levitate: false } },
  trail: { ...afterRiver, chapter: 'keeper', pagesFound: [0, 1, 2, 3, 4], voices: null, outfit: 'fairy', clues: 1, powers: { listen: true, orb: true, levitate: true } },
};

const { browser, newPage, console: log } = await launch();
/** camera yaw that faces a point: the camera's forward is (sin y, 0, −cos y) */
const facing = (from: { x: number; z: number }, to: { x: number; z: number }) => Math.atan2(to.x - from.x, -(to.z - from.z));

async function open(scene: keyof typeof SCENES, extra = ''): Promise<Page> {
  const page = await newPage();
  await page.goto(`${BASE_URL}/?debug=1&test=1&story=1&hud=0&ai=off${extra}`);
  await page.evaluate((s) => window.localStorage.setItem('sage.story', JSON.stringify(s)), SCENES[scene]);
  await page.goto(`${BASE_URL}/?debug=1&test=1&story=1&hud=0&ai=off${extra}`);
  await page.waitForFunction(() => (window.__sage?.stats().frames ?? 0) > 90 && !!window.__story, undefined, { timeout: 90_000 });
  await page.waitForTimeout(1500);
  return page;
}

/** stand a few metres from a trace and look just past it, so she does not hide it */
function besideTrace(trace: { x: number; z: number }, angle: number, metres = 4.2) {
  const stand = { x: trace.x + Math.cos(angle) * metres, z: trace.z + Math.sin(angle) * metres };
  const side = { x: -Math.sin(angle) * 1.3, z: Math.cos(angle) * 1.3 };
  return { stand, look: { x: trace.x + side.x, z: trace.z + side.z } };
}

async function listenPair(page: Page, name: string, stand: { x: number; z: number }, look: { x: number; z: number }) {
  await page.evaluate(([x, z, yaw]) => window.__sage!.place(x, z, yaw), [stand.x, stand.z, facing(stand, look)] as const);
  await page.waitForTimeout(1800);
  await page.screenshot({ path: join(dir, `${name}-listen-off.png`) });
  await page.evaluate(() => window.__sage!.listen(true));
  await page.waitForTimeout(1600);
  const traces = await page.evaluate(() => window.__sage!.traces());
  await page.screenshot({ path: join(dir, `${name}-listen-on.png`) });
  await page.evaluate(() => window.__sage!.listen(false));
  console.log(`${name}: ${traces.filter((t) => t.revealed).map((t) => t.id).join(', ') || 'nothing'} revealed of ${traces.length}`);
}

try {
  // the grove, before the transformation: a short, wavering reach
  let page = await open('grove');
  const groveTrace = (await page.evaluate(() => window.__sage!.traces())).find((t) => t.id === 'grove-feather')!;
  const grove = besideTrace(groveTrace, Math.atan2(NOTE_PAGE_SPOTS[2]!.z - SITES.glassGrove.z, NOTE_PAGE_SPOTS[2]!.x - SITES.glassGrove.x) + 0.9);
  await listenPair(page, 'grove', grove.stand, grove.look);

  // the meadow: wisps by the animals that still lack their voice
  page = await open('meadow');
  const meadow = besideTrace(MEADOW_ANIMALS.frog, Math.atan2(MEADOW_ANIMALS.frog.z - SITES.meadow.z, MEADOW_ANIMALS.frog.x - SITES.meadow.x) + Math.PI + 0.5, 4.6);
  await listenPair(page, 'meadow', meadow.stand, meadow.look);

  // the keeper's trail at night, after the transformation: the wide, steady reach
  page = await open('trail');
  const clue = CLUES[1]!;
  const next = CLUES[2]!;
  // back along the trail from the second sign, looking up it past the third
  const along = { x: next.x - clue.x, z: next.z - clue.z };
  const stand = { x: clue.x - along.x * 0.3, z: clue.z - along.z * 0.3 };
  await listenPair(page, 'trail', stand, { x: next.x + along.z * 0.25, z: next.z - along.x * 0.25 });

  // an ember orb at a glass tree
  page = await open('grove', '&powers=all');
  const tree = await page.evaluate((c) => window.__sage!.plantNear('poplar', c, 18), { x: SITES.glassGrove.x, z: SITES.glassGrove.z });
  if (!tree) throw new Error('no poplar in the grove');
  const away = { x: tree.x + 6.5, z: tree.z + 4 };
  await page.evaluate(([x, z, yaw]) => window.__sage!.place(x, z, yaw), [away.x, away.z, facing(away, tree)] as const);
  await page.waitForTimeout(1500);
  if (!(await page.evaluate(() => window.__sage!.castOrb()))) throw new Error('the orb would not cast');
  await page.waitForTimeout(260);
  await page.screenshot({ path: join(dir, 'orb-in-flight.png') });
  await page.waitForFunction(() => window.__sage!.lastOrbHit() !== null, undefined, { timeout: 4000 });
  await page.screenshot({ path: join(dir, 'orb-hit.png') });
  await page.waitForTimeout(700);
  await page.screenshot({ path: join(dir, 'orb-hit-after.png') });
  console.log('orb landed on', JSON.stringify(await page.evaluate(() => window.__sage!.lastOrbHit())));
  const stats = await page.evaluate(() => window.__sage!.stats());
  console.log(`draw calls ${stats.drawCalls}, triangles ${stats.triangles}`);
} finally {
  if (log.length) console.log(log.slice(0, 20).join('\n'));
  await browser.close();
}
