/**
 * Stills of where the river's five word-stones lie (DECISIONS E17): an overview of the bank from above the trail,
 * and each stone from the nearest point of the trail at eye height, so it can be seen that every one is on open bank
 * and in sight of the path. Prints how far the engine had to move each stone off its spot. Writes to
 * artifacts/river-layout/ (TIER=low writes to artifacts/river-layout/low/).
 *
 *   BASE_URL=http://localhost:3126 pnpm tsx scripts/river-layout.ts
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { RIVER_VERSE } from '../content/trials';
import { WATERS_EDGE } from '../game/arrival';
import { WORD_STONE_SPOTS } from '../game/riverStones';
import { creekX, SITES, TRAIL } from '../engine/world/valley/layout';
import { launch, openGame, ROOT } from './lib/browser';

const dir = join(ROOT, 'artifacts', 'river-layout', process.env.TIER === 'low' ? 'low' : '');
mkdirSync(dir, { recursive: true });
const { browser, newPage, console: log } = await launch();
const page = await newPage();
const still = (name: string) => page.screenshot({ path: join(dir, `${name}.png`) });
const facing = (from: { x: number; z: number }, to: { x: number; z: number }) => Math.atan2(to.x - from.x, -(to.z - from.z));
/** the nearest point on the trail's polyline */
function nearestOnTrail(p: { x: number; z: number }) {
  let best = { x: TRAIL[0]![0], z: TRAIL[0]![1], d: Infinity };
  for (let i = 0; i < TRAIL.length - 1; i++) {
    const [ax, az] = TRAIL[i]!;
    const [bx, bz] = TRAIL[i + 1]!;
    const k = Math.max(0, Math.min(1, ((p.x - ax) * (bx - ax) + (p.z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
    const x = ax + (bx - ax) * k;
    const z = az + (bz - az) * k;
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < best.d) best = { x, z, d };
  }
  return best;
}
try {
  await openGame(page, { story: '1', new: '1', start: 'forest', ai: 'off', hud: '0', tier: process.env.TIER ?? 'high' });
  await page.waitForFunction(() => window.__sage?.shotActive() === false && !!window.__story, undefined, { timeout: 40_000 });
  const bend = { x: creekX(SITES.riverBend.z), z: SITES.riverBend.z };
  await page.evaluate(([x, z, yaw]) => window.__sage!.place(x, z, yaw), [WATERS_EDGE.x, WATERS_EDGE.z, facing(WATERS_EDGE, bend)] as const);
  await page.waitForFunction(() => window.__story?.().riverBeat === 'hollowRevealed', undefined, { timeout: 20_000 });
  await page.waitForTimeout(7000);
  const laid = (await page.evaluate(() => window.__sage!.wordStones()))!;
  for (const [i, s] of laid.stones.entries()) {
    const spot = WORD_STONE_SPOTS[i]!;
    const trail = nearestOnTrail(s);
    console.log(`stone ${i} "${RIVER_VERSE.answers[i]}": at (${s.x.toFixed(1)}, ${s.z.toFixed(1)}), moved ${Math.hypot(s.x - spot.x, s.z - spot.z).toFixed(2)} m off its spot, ${trail.d.toFixed(1)} m from the trail, ${Math.hypot(s.x - laid.stand.x, s.z - laid.stand.z).toFixed(1)} m from where she sets it down`);
  }
  // stand Sage out of the way, at the stepping stones
  await page.evaluate(([x, z, yaw]) => window.__sage!.place(x, z, yaw), [laid.stand.x, laid.stand.z, facing(laid.stand, bend)] as const);
  await page.waitForTimeout(800);
  // 1. the whole bank from above the trail, looking down across it to the creek
  const mid = { x: laid.stones.reduce((a, s) => a + s.x, 0) / 5, z: laid.stones.reduce((a, s) => a + s.z, 0) / 5 };
  const ground = await page.evaluate(([x, z]) => window.__sage!.groundAt(x, z), [mid.x, mid.z] as const);
  await page.evaluate(([x, z, y]) => window.__sage!.cameraPose([x + 13, y + 11, z + 2], [x - 1, y, z]), [mid.x, mid.z, ground] as const);
  await page.waitForTimeout(600);
  await still('0-bank-overview');
  // 2. each stone as she sees it walking the trail: eye height on the nearest point of the trail
  for (const [i, s] of laid.stones.entries()) {
    const t = nearestOnTrail(s);
    const ty = await page.evaluate(([x, z]) => window.__sage!.groundAt(x, z), [t.x, t.z] as const);
    const sy = await page.evaluate(([x, z]) => window.__sage!.groundAt(x, z), [s.x, s.z] as const);
    await page.evaluate(([cx, cz, cy, sx, sz, y]) => window.__sage!.cameraPose([cx, cy + 1.7, cz], [sx, y + 0.1, sz]), [t.x, t.z, ty, s.x, s.z, sy] as const);
    await page.waitForTimeout(500);
    await still(`${i + 1}-from-trail-${RIVER_VERSE.answers[i]}`);
  }
  console.log(`stills in ${dir}`);
} finally {
  if (log.length) console.log(log.slice(0, 6).join('\n'));
  await browser.close();
}
