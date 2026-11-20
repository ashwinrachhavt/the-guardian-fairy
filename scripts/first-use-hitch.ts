/**
 * Measures the hitch the first time each power is used: the longer of the frame interval and the engine's CPU time
 * per frame (ms) for a while after the first
 * Listen, the first orb (cast and landing), a second orb, and the first levitation, against a steady baseline.
 * A shader compiled on first use shows as one long frame. Each run opens a fresh browser, so first use is cold.
 *
 *   BASE_URL=http://localhost:3126 RUNS=3 pnpm tsx scripts/first-use-hitch.ts
 */
import type { Page } from 'playwright-core';
import { NOTE_PAGE_SPOTS } from '../engine/world/valley/layout';
import { initialState, type StoryState } from '../game/story/state';
import { BASE_URL, launch } from './lib/browser';

/** the grove after the river, with Listen and the orb: the Director lays the grove's traces as in play */
const river = { site: 'river' as const, sense: 'sound' as const, text: 'The creek behind the house.', reply: 'We remember.', at: '2026-11-19T00:00:00Z' };
const GROVE: StoryState = { ...initialState('forest'), riverBeat: 'transformed', verseMended: true, stonesPlaced: [0, 1, 2, 3, 4], chapter: 'grove', memories: [river], powers: { listen: true, orb: true, levitate: true } };


/** start recording frame times in the page */
// a string, not a function: the bundler names inner functions with a helper the page does not have
const record = (page: Page) =>
  page.evaluate(`(() => {
    window.__frames = [];
    window.__recording = true;
    let last = performance.now();
    const tick = (now) => {
      // the engine's own frame ran just before this one in the same tick: its CPU time is what a compile stalls
      window.__frames.push(Math.max(now - last, window.__sage.stats().cpuMs));
      last = now;
      if (window.__recording) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  })()`);
const stop = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __frames: number[]; __recording: boolean };
    w.__recording = false;
    return w.__frames.slice(1);
  });
const summary = (frames: number[]) => {
  const sorted = [...frames].sort((a, b) => a - b);
  return { p50: sorted[Math.floor(sorted.length / 2)] ?? 0, max: sorted[sorted.length - 1] ?? 0 };
};
async function measure(page: Page, act: () => Promise<unknown>, seconds: number) {
  await record(page);
  await page.waitForTimeout(100);
  await act();
  await page.waitForTimeout(seconds * 1000);
  return summary(await stop(page));
}

const runs = Number(process.env.RUNS ?? 3);
const rows: Record<string, { p50: number; max: number }[]> = { baseline: [], firstListen: [], firstOrb: [], secondOrb: [], firstLevitate: [] };
for (let run = 0; run < runs; run++) {
  // a fresh browser each run: Chrome keeps compiled programs across pages, so a second page is never cold
  const { browser, newPage } = await launch();
  try {
    const page = await newPage();
    const url = `${BASE_URL}/?debug=1&test=1&story=1&hud=0&ai=off${process.env.WEBGL ? "&webgl=1" : ""}`;
    await page.goto(url);
    await page.evaluate((save) => window.localStorage.setItem('sage.story', JSON.stringify(save)), GROVE);
    await page.goto(url);
    await page.waitForFunction(() => (window.__sage?.stats().frames ?? 0) > 120 && !!window.__story, undefined, { timeout: 90_000 });
    // stand among the grove's traces, looking at a glass tree, so the first orb lands on one
    const tree = NOTE_PAGE_SPOTS[0]!;
    await page.evaluate(([x, z]) => window.__sage!.place(x + 4, z + 4, Math.atan2(-4, 4)), [tree.x, tree.z] as const);
    await page.waitForTimeout(2500);
    rows.baseline!.push(await measure(page, async () => undefined, 2));
    rows.firstListen!.push(await measure(page, () => page.evaluate(() => window.__sage!.listen(true)), 1.5));
    await page.evaluate(() => window.__sage!.listen(false));
    await page.waitForTimeout(1500);
    rows.firstOrb!.push(await measure(page, () => page.evaluate(() => window.__sage!.castOrb()), 2));
    if (run === 0) console.log(`traces ${(await page.evaluate(() => window.__sage!.traces())).length}, first orb landed on ${JSON.stringify(await page.evaluate(() => window.__sage!.lastOrbHit()))}`);
    await page.waitForTimeout(800);
    rows.secondOrb!.push(await measure(page, () => page.evaluate(() => window.__sage!.castOrb()), 2));
    await page.waitForTimeout(500);
    rows.firstLevitate!.push(await measure(page, () => page.evaluate(() => window.__sage!.walk(2, { jump: true, jumpHeld: true })), 2));
  } finally {
    await browser.close();
  }
}
{
  for (const [name, list] of Object.entries(rows)) {
    console.log(`${name.padEnd(14)} p50 ${list.map((r) => r.p50.toFixed(1)).join(' / ')} ms   max ${list.map((r) => r.max.toFixed(1)).join(' / ')} ms`);
  }
}
