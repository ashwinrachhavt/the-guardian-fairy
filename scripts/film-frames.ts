/**
 * Stills from a film file, evenly spaced, for checking a generated shot against SHOT_BIBLE §4 without a video tool.
 *
 *   pnpm tsx scripts/film-frames.ts assets-src/films/tests/N4-test-480p.mp4 [count]
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { launch, ROOT } from './lib/browser';

const [file, countArg] = process.argv.slice(2);
if (!file) throw new Error('usage: film-frames.ts <video file> [count]');
const count = Number(countArg ?? 5);
const dir = join(ROOT, 'artifacts', 'film-frames', basename(file).replace(/\.[^.]+$/, ''));
mkdirSync(dir, { recursive: true });
const { browser, newPage } = await launch();
const page = await newPage();
try {
  const data = readFileSync(resolve(file)).toString('base64');
  await page.setContent(`<body style="margin:0;background:#000"><video id="v" muted playsinline style="width:100vw;height:100vh;object-fit:contain"></video></body>`);
  const info = await page.evaluate(async (b64) => {
    const v = document.getElementById('v') as HTMLVideoElement;
    v.src = `data:video/mp4;base64,${b64}`;
    await new Promise((done, fail) => {
      v.onloadeddata = done;
      v.onerror = () => fail(new Error('the video did not load'));
    });
    return { duration: v.duration, width: v.videoWidth, height: v.videoHeight };
  }, data);
  for (let i = 0; i < count; i++) {
    const t = (info.duration * (i + 0.5)) / count;
    await page.evaluate(async (time) => {
      const v = document.getElementById('v') as HTMLVideoElement;
      await new Promise((done) => {
        v.onseeked = done;
        v.currentTime = time;
      });
    }, t);
    await page.waitForTimeout(120);
    await page.screenshot({ path: join(dir, `frame-${i}-${t.toFixed(1)}s.png`) });
  }
  console.log(`${info.width}x${info.height}, ${info.duration.toFixed(2)} s; ${count} frames in ${dir}`);
} finally {
  await browser.close();
}
