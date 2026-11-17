/**
 * Character review sheet: each outfit from fixed views around Sage standing at the spawn (she faces -Z there).
 * Usage: pnpm character-shots [--webgl]
 */
import { join } from 'node:path';
import sharp from 'sharp';
import { launch, openGame, outDir } from './lib/browser';

type Vec3 = [number, number, number];
const VIEWS: Record<string, { pos: Vec3; target: Vec3 }> = {
  face: { pos: [0.25, 1.58, -0.75], target: [0, 1.55, 0] },
  front: { pos: [0.6, 1.3, -2.6], target: [0, 0.95, 0] },
  back: { pos: [-0.5, 1.6, 2.4], target: [0, 1.1, 0] },
  'back-close': { pos: [-0.35, 1.65, 0.9], target: [0, 1.45, 0] },
  side: { pos: [2.2, 1.4, -0.3], target: [0, 1.0, 0] },
};
const OUTFITS = ['forest', 'bookstore'] as const;

const dir = outDir('shots');
const { browser, newPage } = await launch();
const tiles: Buffer[] = [];
try {
  const page = await newPage();
  await openGame(page, { spot: 'spawn', tod: 'golden', ...(process.argv.includes('--webgl') ? { webgl: '1' } : {}) });
  for (const outfit of OUTFITS) {
    for (const [name, v] of Object.entries(VIEWS)) {
      await page.evaluate(({ outfit, v }) => {
        window.__sage?.setOutfit(outfit);
        window.__sage?.cameraPose(v.pos, v.target);
      }, { outfit, v });
      await page.waitForTimeout(400);
      const file = join(dir, `sage-${outfit}-${name}.png`);
      await page.screenshot({ path: file, clip: { x: 480, y: 0, width: 960, height: 1080 } });
      tiles.push(await sharp(file).resize(320, 360).toBuffer());
    }
  }
} finally {
  await browser.close();
}
const cols = Object.keys(VIEWS).length;
await sharp({ create: { width: cols * 320, height: OUTFITS.length * 360, channels: 3, background: '#000' } })
  .composite(tiles.map((input, i) => ({ input, left: (i % cols) * 320, top: Math.floor(i / cols) * 360 })))
  .jpeg({ quality: 70 })
  .toFile(join(dir, 'sheet.jpg'));
console.log(`character sheet in ${dir}/sheet.jpg`);
