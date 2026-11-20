/**
 * Stills of the world's own answer to an ember orb (SCOPE_PLAN §3, E21): the chickadee holding its perch while it guides,
 * a rhododendron throwing up a burst of petals, a healed tree letting leaves and petals go. A grove save with the
 * high tier (so the scatter matches `scatterValley(1)`). PNGs go to artifacts/orb-reactions/; the run fails if an
 * orb lands on the wrong thing or nothing answers.
 *
 *   BASE_URL=http://localhost:3126 pnpm tsx scripts/orb-reactions.ts
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from 'playwright-core';
import { scatterValley, SITES } from '../engine/world/valley/layout';
import { initialState, type StoryState } from '../game/story/state';
import { BASE_URL, launch, ROOT } from './lib/browser';

const dir = join(ROOT, 'artifacts', 'orb-reactions');
mkdirSync(dir, { recursive: true });
const river = { site: 'river' as const, sense: 'sound' as const, text: 'The creek behind the house.', reply: 'We remember.', at: '2026-11-19T00:00:00Z' };
const GROVE: StoryState = { ...initialState('forest'), riverBeat: 'transformed', verseMended: true, stonesPlaced: [0, 1, 2, 3, 4], chapter: 'grove', memories: [river], powers: { listen: true, orb: true, levitate: true } };
const plants = scatterValley(1);
const failures: string[] = [];
const check = (ok: boolean, what: string) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) failures.push(what);
};
/** what stands in the way of a camera: trunks, thickets, and the big-leaved understory */
const BLOCKERS = new Map<string, number>([['poplar', 0.9], ['birch', 0.9], ['hemlock', 1.4], ['rhodo', 1.9], ['sapling', 1.1], ['nettle', 0.9]]);
/** a camera spot `metres` from a thing at `height` above it with nothing in the way, trying round the compass */
function clearView(thing: { x: number; z: number }, metres: number, ignore: object | null): { x: number; z: number; angle: number } {
  let best = { x: thing.x + metres, z: thing.z, angle: 0, score: -Infinity };
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    const cam = { x: thing.x + Math.cos(angle) * metres, z: thing.z + Math.sin(angle) * metres };
    let score = Infinity;
    for (const p of plants) {
      const r = BLOCKERS.get(p.kind);
      if (r === undefined || p === ignore) continue;
      const dx = thing.x - cam.x;
      const dz = thing.z - cam.z;
      const k = Math.max(0, Math.min(1, ((p.x - cam.x) * dx + (p.z - cam.z) * dz) / (dx * dx + dz * dz)));
      score = Math.min(score, Math.hypot(cam.x + dx * k - p.x, cam.z + dz * k - p.z) - r * p.scale);
    }
    if (score > best.score) best = { ...cam, angle, score };
  }
  return best;
}
const facing = (from: { x: number; z: number }, to: { x: number; z: number }) => Math.atan2(to.x - from.x, -(to.z - from.z));

const { browser, newPage, console: log } = await launch();
const shoot = (page: Page, name: string) => page.screenshot({ path: join(dir, `${name}.png`) });
/** stand `metres` from a thing, facing it, with the camera behind and to one side of her */
async function standBy(page: Page, thing: { x: number; z: number }, metres: number, angle: number) {
  const stand = { x: thing.x + Math.cos(angle) * metres, z: thing.z + Math.sin(angle) * metres };
  await page.evaluate(([x, z, yaw]) => window.__sage!.place(x, z, yaw), [stand.x, stand.z, facing(stand, thing)] as const);
  await page.waitForTimeout(600);
  await page.evaluate(([sx, sz, tx, tz]) => {
    const y = window.__sage!.groundAt(sx, sz);
    const dx = tx - sx;
    const dz = tz - sz;
    const len = Math.hypot(dx, dz);
    // behind her, a little to her left, looking at the thing
    window.__sage!.cameraPose([sx - (dx / len) * 3.2 - (dz / len) * 1.8, y + 2.1, sz - (dz / len) * 3.2 + (dx / len) * 1.8], [tx, window.__sage!.groundAt(tx, tz) + 1.1, tz]);
  }, [stand.x, stand.z, thing.x, thing.z] as const);
  await page.waitForTimeout(500);
  return stand;
}
const hit = (page: Page) => page.evaluate(() => window.__sage!.lastOrbHit());

try {
  const page = await newPage();
  const url = `${BASE_URL}/?debug=1&test=1&story=1&hud=0&ai=off&tier=high`;
  await page.goto(url);
  await page.evaluate((save) => window.localStorage.setItem('sage.story', JSON.stringify(save)), GROVE);
  await page.goto(url);
  await page.waitForFunction(() => (window.__sage?.stats().frames ?? 0) > 120 && !!window.__story, undefined, { timeout: 90_000 });
  await page.evaluate(() => window.__sage!.setTimeOfDay('golden'));
  const bend = { x: SITES.riverBend.x + 6, z: SITES.riverBend.z + 4 };

  // 1. a rhododendron near the bend: a burst of petals out of its top
  const rhodo = plants.filter((p) => p.kind === 'rhodo').sort((a, b) => Math.hypot(a.x - bend.x, a.z - bend.z) - Math.hypot(b.x - bend.x, b.z - bend.z))[0]!;
  await standBy(page, rhodo, 4.5, clearView(rhodo, 7.5, rhodo).angle);
  await shoot(page, '1-rhodo-0-before');
  const before = await page.evaluate(() => window.__sage!.orbScatter());
  const top = (await page.evaluate(([x, z]) => window.__sage!.groundAt(x, z), [rhodo.x, rhodo.z] as const)) + 1.1 * rhodo.scale;
  await page.evaluate(([x, y, z]) => window.__sage!.castOrbAt(x, y, z), [rhodo.x, top, rhodo.z] as const);
  for (const [i, ms] of [350, 300, 400, 600].entries()) {
    await page.waitForTimeout(ms);
    await shoot(page, `1-rhodo-${i + 1}`);
  }
  check((await hit(page))?.target === 'rhodo', `the orb lands on the thicket (${JSON.stringify(await hit(page))})`);
  check((await page.evaluate(() => window.__sage!.orbScatter())) > before, 'the thicket throws up petals');

  // 2. a healed canopy tree near the bend: leaves and petals let go from its crown
  const tree = plants
    .filter((p) => p.kind === 'poplar' || p.kind === 'birch' || p.kind === 'hemlock')
    .sort((a, b) => Math.hypot(a.x - bend.x, a.z - bend.z) - Math.hypot(b.x - bend.x, b.z - bend.z))[0]!;
  const stand = await standBy(page, tree, 4, clearView(tree, 7, tree).angle);
  const radius = 0.5 * tree.scale * (tree.girth ?? 1);
  const toward = { x: (stand.x - tree.x) / Math.hypot(stand.x - tree.x, stand.z - tree.z), z: (stand.z - tree.z) / Math.hypot(stand.x - tree.x, stand.z - tree.z) };
  const trunkY = (await page.evaluate(([x, z]) => window.__sage!.groundAt(x, z), [tree.x, tree.z] as const)) + 1.8;
  await page.waitForTimeout(700);
  const leavesBefore = await page.evaluate(() => window.__sage!.orbScatter());
  await page.evaluate(([x, y, z]) => window.__sage!.castOrbAt(x, y, z), [tree.x + toward.x * radius * 0.6, trunkY, tree.z + toward.z * radius * 0.6] as const);
  for (const [i, ms] of [400, 500, 700, 900].entries()) {
    await page.waitForTimeout(ms);
    await shoot(page, `2-tree-${i + 1}`);
  }
  check((await hit(page))?.target === 'tree', `the orb lands on a healed trunk (${JSON.stringify(await hit(page))})`);
  check((await page.evaluate(() => window.__sage!.orbScatter())) > leavesBefore, 'the tree lets leaves and petals go');

  // 3. the chickadee: it is guiding her to the grove's pages, so an orb landing near it does not send it off
  await page.evaluate(([x, z]) => window.__sage!.place(x, z, 0), [bend.x, bend.z] as const);
  let bird: number[] | null = null;
  for (let i = 0; i < 20 && !bird; i++) {
    await page.waitForTimeout(500);
    bird = await page.evaluate(() => window.__sage!.state().chickadee);
  }
  check(bird !== null, 'the chickadee is with her');
  if (bird) {
    await page.waitForTimeout(2500);
    bird = (await page.evaluate(() => window.__sage!.state().chickadee))!;
    const sage = (await page.evaluate(() => window.__sage!.state().position)) as number[];
    // camera off to the side of the line from her to the bird, wide enough to see it fly
    // close enough to see a small bird: it leaves the frame when it flies, and is back in it at the end
    const cam = clearView({ x: bird[0]!, z: bird[2]! }, 3.2, null);
    await page.evaluate(([cx, cz, bx, by, bz]) => window.__sage!.cameraPose([cx, by + 1.3, cz], [bx, by + 0.1, bz]), [cam.x, cam.z, bird[0]!, bird[1]!, bird[2]!] as const);
    await page.waitForTimeout(400);
    await shoot(page, '3-bird-0-before');
    const ground = await page.evaluate(([x, z]) => window.__sage!.groundAt(x, z), [bird[0]! + 1, bird[2]!] as const);
    await page.evaluate(([x, y, z]) => window.__sage!.castOrbAt(x, y, z), [bird[0]! + 1.2, ground - 0.05, bird[2]!] as const);
    const path: number[][] = [];
    for (const [i, ms] of [300, 300, 400, 600].entries()) {
      await page.waitForTimeout(ms);
      path.push((await page.evaluate(() => window.__sage!.state().chickadee))!);
      await shoot(page, `3-bird-${i + 1}`);
    }
    const fled = Math.max(...path.map((p) => Math.hypot(p[0]! - bird![0]!, p[2]! - bird![2]!)));
    check(fled < 1.5, `the guiding chickadee holds its perch (${fled.toFixed(1)} m)`);
    await page.waitForTimeout(4500);
    const back = (await page.evaluate(() => window.__sage!.state().chickadee))!;
    const near = Math.hypot(back[0]! - sage[0]!, back[2]! - sage[2]!);
    const cam2 = clearView({ x: back[0]!, z: back[2]! }, 3.2, null);
    await page.evaluate(([cx, cz, bx, by, bz]) => window.__sage!.cameraPose([cx, by + 1.3, cz], [bx, by + 0.1, bz]), [cam2.x, cam2.z, back[0]!, back[1]!, back[2]!] as const);
    await page.waitForTimeout(300);
    await shoot(page, '3-bird-5-back');
    check(near < 9, `and comes back to her (${near.toFixed(1)} m from her)`);
  }
  console.log(`frames in ${dir}`);
} finally {
  if (log.length) console.log(log.slice(0, 6).join('\n'));
  await browser.close();
}
if (failures.length) {
  console.error(`${failures.length} check(s) failed`);
  process.exit(1);
}
