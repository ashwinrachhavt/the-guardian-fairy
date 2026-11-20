/**
 * Frame-time measurement per spot and tier while walking (CODING_GUIDELINES §5 budgets).
 * Headless frame rates are not the user's frame rates; use HEADED=1 for numbers you report. The frame rate is held at
 * the display's, so p95 sits at 16.7 ms whatever the headroom: UNCAPPED=1 lifts the cap to show what a frame costs
 * (it runs the GPU flat out, so keep those runs short).
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, openGame, outDir } from './lib/browser';
import { wanderingSave } from './lib/wanderSave';

const BUDGET_P95_MS = { low: 33.4, medium: 25, high: 16.8 } as const;
const tiers = (process.argv.find((a) => a.startsWith('--tiers='))?.slice(8).split(',') ?? ['high', 'low']) as (keyof typeof BUDGET_P95_MS)[];
/** CODING_GUIDELINES §5; the counts do not depend on how busy the machine is, the frame time does */
const BUDGET_DRAWS = { low: 200, medium: 300, high: 400 } as const;
const BUDGET_TRIANGLES = { low: 500_000, medium: 1_000_000, high: 1_500_000 } as const;
const spots = process.argv.find((a) => a.startsWith('--spots='))?.slice(8).split(',') ?? ['trailhead', 'river-bend', 'glass-grove', 'meadow', 'falls', 'den'];
/** --wander: measure free roam after the credits, with all forty finds laid out (DECISIONS E23) */
const wander = process.argv.includes('--wander');
/** --finished: the same save after the credits without free roam, to measure what free roam adds */
const finishedOnly = process.argv.includes('--finished');

const dir = outDir('perf');
const { browser, newPage } = await launch();
const rows: Record<string, unknown>[] = [];
let failed = false;
try {
  for (const tier of tiers) {
    for (const spot of spots) {
      const page = await newPage();
      if (wander || finishedOnly) await page.addInitScript((save) => window.localStorage.setItem('sage.story', save), JSON.stringify(finishedOnly ? { ...wanderingSave(), wander: { unlocked: true, wandering: false, mushrooms: [], stones: [] } } : wanderingSave()));
      await openGame(page, wander || finishedOnly ? { spot, tier, story: '1' } : { spot, tier }, 60);
      if (wander || finishedOnly) {
        if (wander) await page.waitForFunction(() => (window.__sage?.finds().length ?? 0) === 40, undefined, { timeout: 30_000 });
        else await page.waitForTimeout(3000);
        await page.evaluate((name) => window.__sage?.teleport(name), spot);
        await page.waitForTimeout(1500);
      }
      await page.evaluate(() => window.__sage?.walk(6, { moveY: 1, moveX: 0.3, run: true }));
      await page.waitForTimeout(6000);
      const s = await page.evaluate(() => window.__sage?.stats());
      if (!s) throw new Error('no stats');
      // the worst frame of the walk and of a slow look around where it ends, not only its last frame
      let { drawCalls, triangles } = s;
      await page.evaluate(() => window.__sage?.walk(4, { moveY: 0, moveX: 0, lookX: 0.026 }));
      // the breakdown kept is the worst frame's, so the number over budget can be explained
      let breakdown = await page.evaluate(() => window.__sage?.drawBreakdown());
      let worst = 0;
      for (let i = 0; i < 16; i++) {
        await page.waitForTimeout(250);
        const now = await page.evaluate(() => window.__sage?.stats());
        if (!now) continue;
        drawCalls = Math.max(drawCalls, now.drawCalls);
        triangles = Math.max(triangles, now.triangles);
        const rows = await page.evaluate(() => window.__sage?.drawBreakdown());
        const draws = rows?.reduce((n, r) => n + r.draws, 0) ?? 0;
        if (draws > worst) [worst, breakdown] = [draws, rows];
      }
      const over = [s.frameMsP95 > BUDGET_P95_MS[tier] && 'frame time', drawCalls > BUDGET_DRAWS[tier] && 'draw calls', triangles > BUDGET_TRIANGLES[tier] && 'triangles'].filter(Boolean);
      const ok = over.length === 0;
      failed ||= !ok;
      rows.push({ ...s, drawCalls, triangles, breakdown, tier, spot, budgetP95: BUDGET_P95_MS[tier], budgetDraws: BUDGET_DRAWS[tier], budgetTriangles: BUDGET_TRIANGLES[tier], ok });
      console.log(`${wander ? 'wander ' : finishedOnly ? 'finished ' : ''}${tier} ${spot}: ${s.backend} ${s.fps.toFixed(0)} fps p95 ${s.frameMsP95.toFixed(1)} ms ${drawCalls} draws ${Math.round(triangles / 1000)}k tris ${ok ? 'OK' : `OVER BUDGET (${over.join(', ')})`}`);
    }
  }
} finally {
  await browser.close();
}
writeFileSync(join(dir, 'perf.json'), JSON.stringify(rows, null, 2));
console.log(`perf in ${dir}`);
process.exitCode = failed ? 1 : 0;
