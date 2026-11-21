/**
 * What a frame costs on the author's screen: a 14-inch Retina panel (1512 x 982 points at 2x), story mode, standing
 * and walking at each spot. Prints the drawing buffer's size, the frame rate, the frame time and what is held in
 * memory, so a change to the renderer's load can be compared before and after. UNCAPPED=1 shows what one frame costs
 * the GPU; without it the frame rate is the display's (60 in headless Chromium, 120 on the author's ProMotion panel).
 */
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, openGame, outDir } from './lib/browser';

const spots = process.argv.find((a) => a.startsWith('--spots='))?.slice(8).split(',') ?? ['river-bend', 'glass-grove', 'meadow'];
const tier = process.argv.find((a) => a.startsWith('--tier='))?.slice(7) ?? 'high';
const knobs = process.argv.find((a) => a.startsWith('--knobs='))?.slice(8);
/** --still: no walk and a stopped world, so two settings give the same frame to compare */
const still = process.argv.includes('--still');
const RETINA_14 = { width: 1512, height: 982 };

/** resident memory of this Chromium's GPU process (MB): textures, buffers and render targets live there */
function gpuProcessMb(): number {
  const rows = execSync('ps -Ao rss,command').toString().split('\n').filter((l) => l.includes('ms-playwright') && l.includes('--type=gpu-process'));
  return Math.round(rows.reduce((kb, l) => Math.max(kb, Number(l.trim().split(/\s+/)[0])), 0) / 1024);
}

const dir = outDir('perf');
const { browser, newPage } = await launch();
const rows: Record<string, unknown>[] = [];
try {
  for (const spot of spots) {
    const page = await newPage();
    await page.setViewportSize(RETINA_14);
    await openGame(page, { spot, tier, ...(knobs ? { knobs } : {}), ...(still ? { freeze: '1' } : {}), ...(process.argv.includes('--webgl') ? { webgl: '1' } : {}) }, 60);
    if (!still) {
      await page.evaluate(() => window.__sage?.walk(5, { moveY: 1, moveX: 0.3, run: true }));
      await page.waitForTimeout(5500);
      await page.evaluate(() => window.__sage?.walk(4, { moveY: 0, moveX: 0, lookX: 0.026 }));
      await page.waitForTimeout(4200);
    } else await page.waitForTimeout(1500);
    const s = await page.evaluate(() => window.__sage?.stats());
    if (!s) throw new Error('no stats');
    const heapMb = await page.evaluate(() => Math.round(((performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0) / 1048576));
    // the picture as the screen shows it, for comparing the look between settings
    await page.screenshot({ path: join(dir, `${spot}${knobs ? `-${knobs.replace(/[^a-z0-9.]+/gi, '_')}` : ''}.png`) });
    const megapixels = s.pixels / 1e6;
    const row = { spot, tier, knobs, backend: s.backend, megapixels, fps: s.fps, frameMsP95: s.frameMsP95, megapixelsPerSecond: megapixels * s.fps, drawCalls: s.drawCalls, triangles: s.triangles, geometries: s.geometries, textures: s.textures, heapMb, gpuProcessMb: gpuProcessMb() };
    rows.push(row);
    console.log(`${tier}${knobs ? ` [${knobs}]` : ''} ${spot}: ${s.backend} ${megapixels.toFixed(2)} MP x ${s.fps.toFixed(0)} fps = ${(megapixels * s.fps).toFixed(0)} MP/s, p95 ${s.frameMsP95.toFixed(1)} ms, ${s.drawCalls} draws, ${Math.round(s.triangles / 1000)}k tris, ${s.geometries} geometries, ${s.textures} textures, heap ${heapMb} MB, gpu process ${row.gpuProcessMb} MB`);
  }
} finally {
  await browser.close();
}
writeFileSync(join(dir, 'load.json'), JSON.stringify(rows, null, 2));
console.log(`load in ${dir}`);
