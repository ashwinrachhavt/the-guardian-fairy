/**
 * Fixed-camera screenshots for visual review (CODING_GUIDELINES §6). Each shot is a spot × time of day × backend.
 * Usage: pnpm shots [--webgl] [--only=spawn,trees]
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, openGame, outDir } from './lib/browser';

type Shot = { spot: string; tod: string; look?: string };

const SHOTS: Shot[] = [
  { spot: 'trailhead', tod: 'morning' },
  { spot: 'river-bend', tod: 'morning' },
  { spot: 'glass-grove', tod: 'overcast' },
  { spot: 'meadow', tod: 'golden' },
  { spot: 'falls', tod: 'golden' },
  { spot: 'trailhead', tod: 'night' },
  { spot: 'river-bend', tod: 'overcast', look: 'hollow' },
  { spot: 'glass-grove', tod: 'overcast', look: 'hollow' },
];

const args = process.argv.slice(2);
const only = args.find((a) => a.startsWith('--only='))?.slice(7).split(',');
const backends = args.includes('--webgl') ? ['webgl'] : args.includes('--both') ? ['webgpu', 'webgl'] : ['webgpu'];

const dir = outDir('shots');
const { browser, newPage, console: log } = await launch();
const report: Record<string, unknown>[] = [];
try {
  for (const backend of backends) {
    for (const shot of SHOTS.filter((s) => !only || only.includes(s.spot))) {
      const page = await newPage();
      await openGame(page, { spot: shot.spot, tod: shot.tod, freeze: '1', ...(shot.look ? { look: shot.look } : {}), ...(backend === 'webgl' ? { webgl: '1' } : {}) });
      const name = `${shot.spot}-${shot.tod}${shot.look ? `-${shot.look}` : ''}-${backend}`;
      await page.screenshot({ path: join(dir, `${name}.png`) });
      const stats = await page.evaluate(() => window.__sage?.stats());
      report.push({ name, ...stats });
      console.log(`${name}: ${stats?.backend} ${stats?.drawCalls} draws ${Math.round((stats?.triangles ?? 0) / 1000)}k tris`);
    }
  }
} finally {
  await browser.close();
}
writeFileSync(join(dir, 'report.json'), JSON.stringify({ report, console: log }, null, 2));
if (log.length) console.log(`console:\n${log.join('\n')}`);
console.log(`shots in ${dir}`);
