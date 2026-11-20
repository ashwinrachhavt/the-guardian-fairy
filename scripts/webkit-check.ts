/**
 * Safari stand-in: opens the forest at each critic spot in Playwright's WebKit and reports the backend, whether it
 * reached an interactive frame, and every console error. Needs the WebKit build once:
 * `pnpm exec playwright-core install webkit`. BASE_URL points at a running server.
 */
import { webkit } from 'playwright-core';
import { BASE_URL, VIEWPORT } from './lib/browser';

const spots = process.argv.find((a) => a.startsWith('--spots='))?.slice(8).split(',') ?? ['trailhead', 'river-bend', 'glass-grove', 'meadow', 'falls', 'den'];
const browser = await webkit.launch({ headless: process.env.HEADED !== '1' });
let failed = false;
try {
  for (const spot of spots) {
    const page = await browser.newPage({ viewport: VIEWPORT });
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
    // WebKit has no --mute-audio: every AudioContext plays into a silent gain instead (the author hears the Mac's output)
    await page.addInitScript(() => {
      const Base = window.AudioContext;
      window.AudioContext = class extends Base {
        constructor(options?: AudioContextOptions) {
          super(options);
          const silent = super.createGain();
          silent.gain.value = 0;
          silent.connect(super.destination);
          Object.defineProperty(this, 'destination', { value: silent });
        }
      } as typeof AudioContext;
    });
    const q = new URLSearchParams({ debug: '1', test: '1', hud: '0', spot, tier: 'high' });
    await page.goto(`${BASE_URL}/?${q}`, { waitUntil: 'load' });
    let stats: unknown = null;
    try {
      await page.waitForFunction(() => (window.__sage?.stats().frames ?? 0) >= 60, undefined, { timeout: 90_000 });
      await page.evaluate(() => window.__sage?.walk(3, { moveY: 1 }));
      await page.waitForTimeout(3500);
      stats = await page.evaluate(() => {
        const s = window.__sage?.stats();
        return s && { backend: s.backend, fps: Math.round(s.fps), p95: s.frameMsP95, draws: s.drawCalls, tris: s.triangles, frames: s.frames };
      });
    } catch {
      failed = true;
    }
    console.log(`${spot}: ${stats ? JSON.stringify(stats) : 'NO INTERACTIVE FRAME'}${errors.length ? `\n  errors:\n  ${errors.slice(0, 8).join('\n  ')}` : ''}`);
    failed ||= errors.length > 0;
    await page.close();
  }
} finally {
  await browser.close();
}
process.exitCode = failed ? 1 : 0;
