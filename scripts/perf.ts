/**
 * Frame-time measurement per spot and tier while walking (CODING_GUIDELINES §5 budgets).
 * Headless frame rates are not the user's frame rates; use HEADED=1 for numbers you report.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, openGame, outDir } from './lib/browser';

const BUDGET_P95_MS = { low: 33.4, medium: 25, high: 16.8 } as const;
const tiers = (process.argv.find((a) => a.startsWith('--tiers='))?.slice(8).split(',') ?? ['high', 'low']) as (keyof typeof BUDGET_P95_MS)[];
const spots = ['trailhead', 'river-bend', 'glass-grove'];

const dir = outDir('perf');
const { browser, newPage } = await launch();
const rows: Record<string, unknown>[] = [];
let failed = false;
try {
  for (const tier of tiers) {
    for (const spot of spots) {
      const page = await newPage();
      await openGame(page, { spot, tier }, 60);
      await page.evaluate(() => window.__sage?.walk(6, { moveY: 1, moveX: 0.3, run: true }));
      await page.waitForTimeout(6000);
      const s = await page.evaluate(() => window.__sage?.stats());
      if (!s) throw new Error('no stats');
      const ok = s.frameMsP95 <= BUDGET_P95_MS[tier];
      failed ||= !ok;
      rows.push({ ...s, tier, spot, budgetP95: BUDGET_P95_MS[tier], ok });
      console.log(`${tier} ${spot}: ${s.backend} ${s.fps.toFixed(0)} fps p95 ${s.frameMsP95.toFixed(1)} ms ${s.drawCalls} draws ${Math.round(s.triangles / 1000)}k tris ${ok ? 'OK' : 'OVER BUDGET'}`);
    }
  }
} finally {
  await browser.close();
}
writeFileSync(join(dir, 'perf.json'), JSON.stringify(rows, null, 2));
console.log(`perf in ${dir}`);
process.exitCode = failed ? 1 : 0;
