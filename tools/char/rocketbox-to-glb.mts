/**
 * Converts a Microsoft Rocketbox avatar (MIT) from FBX to a skinned GLB without Blender: three.js's FBXLoader and
 * GLTFExporter run in headless Chrome, with every file served from disk through Playwright routes.
 * Keeps the highest-detail mesh, rebuilds materials (colour + normal; the opacity map drives hair alpha) and scales
 * the avatar to `--height` metres.
 *
 *   pnpm tsx tools/char/rocketbox-to-glb.mts <avatar_dir> <out.glb> [--height=1.65] [--inspect]
 *
 * <avatar_dir>/png/ must hold the textures as PNG (macOS: `sips -s format png x.tga --out png/x.png`).
 */
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve, basename } from 'node:path';

const [avatarDir, outPath] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!avatarDir || !outPath) throw new Error('usage: rocketbox-to-glb.mts <avatar_dir> <out.glb>');
const height = Number(process.argv.find((a) => a.startsWith('--height='))?.slice(9) ?? 1.65);
const inspect = process.argv.includes('--inspect');
const name = basename(resolve(avatarDir));
const ROOT = resolve(import.meta.dirname, '..', '..');
const HOST = 'http://rocketbox.local';

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage();
page.on('console', (m) => console.log(`[page] ${m.text()}`));
page.on('pageerror', (e) => console.log(`[pageerror] ${e.message}`));
await page.route(`${HOST}/**`, async (route) => {
  const path = new URL(route.request().url()).pathname;
  const file = path.startsWith('/three/') ? join(ROOT, 'node_modules', path.slice(1)) : join(resolve(avatarDir), decodeURIComponent(path.slice('/avatar/'.length)));
  if (path === '/') return route.fulfill({ contentType: 'text/html', body: `<script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script><script type="module" src="/page.js"></script>` });
  if (path === '/page.js') return route.fulfill({ contentType: 'text/javascript', body: readFileSync(join(import.meta.dirname, 'rocketbox-page.js')) });
  if (!existsSync(file)) return route.fulfill({ status: 404, body: '' });
  const type = file.endsWith('.js') ? 'text/javascript' : file.endsWith('.png') ? 'image/png' : 'application/octet-stream';
  return route.fulfill({ contentType: type, body: readFileSync(file) });
});
await page.goto(`${HOST}/`);

await page.waitForFunction(() => (window as unknown as { convertReady?: boolean }).convertReady === true);
type Converted = { meshes: unknown[]; kept?: string; scale?: number; glb?: string; size?: number[] };
const result = (await page.evaluate((args) => (window as unknown as { convert(a: typeof args): Promise<unknown> }).convert(args), { name, height, inspect })) as Converted;

await browser.close();
if (result.glb) {
  writeFileSync(outPath, Buffer.from(result.glb, 'base64'));
  console.log(JSON.stringify({ meshes: result.meshes, kept: result.kept, scale: result.scale, out: outPath }));
} else {
  console.log(JSON.stringify(result, null, 1));
}
