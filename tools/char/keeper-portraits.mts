/**
 * The keeper's three portraits (hunched, turned, open) from the generated cut-outs in assets-src/character/keeper/
 * to runtime files. The generator leaves a soft glow around the figure in the alpha channel; alpha is tightened so
 * only the figure and its fur edge remain, and the colour under transparent pixels is filled with fur brown so the
 * edge never shows a pale fringe.
 *
 *   pnpm tsx tools/char/keeper-portraits.mts
 */
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..', '..');
const out = join(root, 'public', 'assets', 'character', 'keeper');
mkdirSync(out, { recursive: true });
for (const pose of ['hunched', 'turned', 'open']) {
  const { data, info } = await sharp(join(root, 'assets-src', 'character', 'keeper', `${pose}.png`)).ensureAlpha().resize(1024, 1024).raw().toBuffer({ resolveWithObject: true });
  let solid = 0;
  for (let i = 0; i < data.length; i += 4) {
    // the glow sits below about 70% alpha; the figure and its fur are above it
    const a = Math.min(255, Math.max(0, ((data[i + 3]! - 150) / 70) * 255));
    data[i + 3] = a;
    if (a > 127) solid++;
    else if (a === 0) data.set([58, 40, 28], i);
  }
  await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).webp({ quality: 88, alphaQuality: 90 }).toFile(join(out, `${pose}.webp`));
  console.log(`${pose}: ${((solid / (info.width * info.height)) * 100).toFixed(0)}% of the frame is figure`);
}
