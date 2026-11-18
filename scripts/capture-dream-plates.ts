/**
 * Capture canonical moonlit valley frames for Chapter 2: The Dream.
 *
 * Run in the Guardian Fairy repository with a running game server:
 *   pnpm dev
 *   pnpm exec tsx scripts/capture-dream-plates.ts
 *
 * These are actual game-engine frames, not generated environments.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, openGame, ROOT } from './lib/browser';

const plates = [
  { id: 'dream-trailhead-night', spot: 'trailhead', tod: 'night' },
  { id: 'dream-river-bend-night-hollow', spot: 'river-bend', tod: 'night', look: 'hollow' },
  { id: 'dream-glass-grove-night-hollow', spot: 'glass-grove', tod: 'night', look: 'hollow' },
] as const;

const output = join(ROOT, 'artifacts', 'dream-plates');
mkdirSync(output, { recursive: true });

const { browser, newPage, console: browserLog } = await launch();
const report: Record<string, unknown>[] = [];
let failed = false;

try {
  for (const plate of plates) {
    const page = await newPage();
    await page.setViewportSize({ width: 1280, height: 720 });
    const query: Record<string, string> = {
      spot: plate.spot,
      tod: plate.tod,
      freeze: '1',
    };
    if ('look' in plate) query.look = plate.look;

    try {
      await openGame(page, query, 40);
      await page.waitForTimeout(750);
      const png = join(output, `${plate.id}.png`);
      await page.screenshot({ path: png, timeout: 60_000 });
      const stats = await page.evaluate(() => window.__sage?.stats());
      report.push({ plate: plate.id, png, query, stats, success: true });
      console.log(`Captured ${plate.id}: ${png}`);
    } catch (error) {
      failed = true;
      report.push({ plate: plate.id, query, success: false, error: String(error) });
      console.error(`Failed ${plate.id}: ${String(error)}`);
    }
  }
} finally {
  await browser.close();
}

writeFileSync(
  join(output, 'manifest.json'),
  JSON.stringify({ source: 'the-guardian-fairy Three.js game', plates: report, browserLog }, null, 2),
);
console.log(`Review all plates in ${output}`);
if (failed) process.exitCode = 1;
