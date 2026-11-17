/**
 * Bakes EZ-Tree (MIT, github.com/dgreenheck/ez-tree) variants into GLBs in headless Chrome, plus a preview sheet.
 * Species and LOD specs live in tools/veg/tree-specs.ts.
 *
 *   pnpm tsx tools/veg/bake-trees.mts [--inspect] [--only=poplar]
 */
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { TREE_SPECS } from './tree-specs';

const ROOT = resolve(import.meta.dirname, '..', '..');
const OUT = join(ROOT, 'assets-src', 'trees');
const HOST = 'http://trees.local';
mkdirSync(OUT, { recursive: true });
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',');

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log(`[pageerror] ${e.message}`));
await page.route(`${HOST}/**`, async (route) => {
  const path = new URL(route.request().url()).pathname;
  if (path === '/') return route.fulfill({ contentType: 'text/html', body: `<script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/","@dgreenheck/ez-tree":"/ez/build/ez-tree.es.js"}}</script><script type="module" src="/page.js"></script>` });
  if (path === '/page.js') return route.fulfill({ contentType: 'text/javascript', body: readFileSync(join(import.meta.dirname, 'tree-page.js')) });
  const file = path.startsWith('/three/') ? join(ROOT, 'node_modules', path.slice(1)) : path.startsWith('/ez/') ? join(ROOT, 'node_modules/@dgreenheck/ez-tree', path.slice(4)) : '';
  if (!file || !existsSync(file)) return route.fulfill({ status: 404, body: '' });
  return route.fulfill({ contentType: 'text/javascript', body: readFileSync(file) });
});
await page.goto(`${HOST}/`);
await page.waitForFunction(() => (window as unknown as { treeReady?: boolean }).treeReady === true, undefined, { timeout: 60_000 });

if (process.argv.includes('--inspect')) {
  console.log(JSON.stringify(await page.evaluate(() => (window as unknown as { inspectPresets(): unknown }).inspectPresets()), null, 1));
} else {
  for (const spec of TREE_SPECS.filter((s) => !only || only.includes(s.species))) {
    for (const [lod, overrides] of spec.lods.entries()) {
      const name = `${spec.species}_${spec.variant}_lod${lod}`;
      const r = (await page.evaluate((args) => (window as unknown as { bakeTree(a: unknown): Promise<unknown> }).bakeTree(args), {
        preset: spec.preset,
        overrides: { ...spec.overrides, ...overrides, seed: spec.seed },
        height: spec.height,
      })) as { stats: { branches: number; leaves: number }; preview: string; glb: string };
      writeFileSync(join(OUT, `${name}.glb`), Buffer.from(r.glb, 'base64'));
      if (lod === 0) writeFileSync(join(OUT, `${name}.png`), Buffer.from(r.preview.split(',')[1]!, 'base64'));
      console.log(`${name}: ${Math.round(r.stats.branches / 1000)}k bark + ${Math.round(r.stats.leaves / 1000)}k leaf tris`);
    }
  }
}
await browser.close();
