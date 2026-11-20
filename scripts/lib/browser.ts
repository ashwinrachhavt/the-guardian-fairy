/**
 * Launches Playwright's bundled Chromium for the harness scripts: GPU on, never throttled, pointer lock stubbed.
 * Headless by default; HEADED=1 opens a window; UNCAPPED=1 lifts the display's frame-rate cap. BASE_URL points at a
 * running server (default: pnpm dev).
 */
import { chromium, type Browser, type Page } from 'playwright-core';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const ROOT = join(import.meta.dirname, '..', '..');
export const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3100';
export const VIEWPORT = { width: 1920, height: 1080 };

export type Session = { browser: Browser; console: string[]; newPage(): Promise<Page> };

/** the newest headless Chromium already in Playwright's cache, so nothing is downloaded; PW_CHROMIUM overrides */
function bundledChromium(): string | undefined {
  if (process.env.PW_CHROMIUM) return process.env.PW_CHROMIUM;
  const cache = join(homedir(), 'Library', 'Caches', 'ms-playwright');
  if (!existsSync(cache)) return undefined;
  const shells = readdirSync(cache).filter((d) => d.startsWith('chromium_headless_shell-')).sort().reverse();
  for (const dir of shells) {
    const bin = join(cache, dir, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell');
    if (existsSync(bin)) return bin;
  }
  return undefined;
}

export async function launch(): Promise<Session> {
  const browser = await chromium.launch({
    // Playwright's own Chromium by default, so test runs never drive the author's Chrome; BROWSER=chrome opts back in
    ...(process.env.BROWSER === 'chrome' ? { channel: 'chrome' } : { executablePath: bundledChromium() }),
    headless: process.env.HEADED !== '1',
    args: [
      '--enable-unsafe-webgpu',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
      '--mute-audio',
      // UNCAPPED=1: frames as fast as the GPU allows, so frame time measures the frame and not the display's refresh
      ...(process.env.UNCAPPED === '1' ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : []),
    ],
  });
  const lines: string[] = [];
  let current: Page | null = null;
  // a fresh page per capture: each game holds a GPU device, and headless Chrome runs out after a few navigations
  const newPage = async () => {
    await current?.close();
    // DPR=2: a Retina screen's pixel count (the high tier renders at up to 2x)
    const page = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: Number(process.env.DPR ?? 1) });
    page.on('console', (m) => {
      if (m.type() === 'error' || m.type() === 'warning') lines.push(`[${m.type()}] ${m.text()}`);
    });
    page.on('pageerror', (e) => lines.push(`[pageerror] ${e.message}`));
    await page.addInitScript(() => {
      Element.prototype.requestPointerLock = function () {
        return Promise.resolve();
      } as typeof Element.prototype.requestPointerLock;
    });
    return (current = page);
  };
  return { browser, console: lines, newPage };
}

/** open the game with test params and wait until it has rendered `frames` frames */
export async function openGame(page: Page, query: Record<string, string>, frames = 90) {
  const q = new URLSearchParams({ debug: '1', test: '1', hud: '0', ...query });
  await page.goto(`${BASE_URL}/?${q}`, { waitUntil: 'load' });
  try {
    await page.waitForFunction((n) => (window.__sage?.stats().frames ?? 0) >= n, frames, { timeout: 60_000 });
  } catch (err) {
    const state = await page.evaluate(() => ({
      text: document.body.innerText.slice(0, 200),
      sage: typeof window.__sage,
      stats: window.__sage?.stats(),
      visibility: document.visibilityState,
      webgpu: 'gpu' in navigator,
    }));
    throw new Error(`game did not render ${frames} frames: ${JSON.stringify(state)}`, { cause: err });
  }
}

export function outDir(kind: 'shots' | 'perf'): string {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const dir = join(ROOT, 'artifacts', kind, stamp);
  mkdirSync(dir, { recursive: true });
  return dir;
}
