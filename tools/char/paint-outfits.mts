/**
 * Repaints the Rocketbox Female_Adult_14 body albedo into Sage's outfits (DESIGN_SYSTEM §6), keeping the scan's knit,
 * folds and seams. Pixels are classified by colour (skin, knit cardigan, jeans, dark top / boots) and by UV region,
 * then recoloured with the source luminance as detail. Approach follows Island's tools/char/paint_outfit.ts (MIT).
 *
 *   pnpm tsx tools/char/paint-outfits.mts <body_color.png> <out_dir> [--size=1024]
 */
import sharp from 'sharp';
import { join } from 'node:path';

const [inPath, outDir] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!inPath || !outDir) throw new Error('usage: paint-outfits.mts <body_color.png> <out_dir>');
const size = Number(process.argv.find((a) => a.startsWith('--size='))?.slice(7) ?? 1024);

type RGB = readonly [number, number, number];
type Part = 'skin' | 'knit' | 'jeans' | 'top' | 'boots' | 'other';
type Outfit = { knit: (detail: number) => RGB; top: RGB; jeans: number; boots: RGB | null; legs?: RGB };

const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

const OUTFITS: Record<string, Outfit> = {
  // sage-green knit cardigan, white tee, dark jeans, brown boots
  forest: { knit: () => [138, 148, 124], top: [232, 228, 216], jeans: 1, boots: [62, 42, 30] },
  // pink-and-cream marled knit, pale pink top, mid-blue jeans
  // stand-in for the fairy outfit until the real model exists: umber wrap, moss-green legs
  fairy: { knit: () => [98, 70, 50], top: [150, 160, 120], jeans: 1, boots: [58, 40, 28], legs: [70, 92, 58] },
  bookstore: { knit: (d) => mix([196, 128, 140], [228, 214, 200], clamp01((d - 0.85) * 2.6)), top: [226, 186, 192], jeans: 1.55, boots: null },
};

const { data, info } = await sharp(inPath).removeAlpha().resize(size, size).raw().toBuffer({ resolveWithObject: true });
const W = info.width;
const H = info.height;
const lum = (i: number) => 0.299 * data[i]! + 0.587 * data[i + 1]! + 0.114 * data[i + 2]!;

const inRect = (u: number, v: number, [u0, v0, u1, v1]: readonly [number, number, number, number]) => u >= u0 && u < u1 && v >= v0 && v < v1;
const BOOT_RECTS = [[0.14, 0, 0.32, 0.32], [0.68, 0, 0.86, 0.32]] as const;
const TOP_RECT = [0.4, 0.38, 0.6, 0.56] as const;

function classify(i: number, u: number, v: number): Part {
  const r = data[i]!, g = data[i + 1]!, b = data[i + 2]!;
  if (r > 110 && r - g > 35 && r - b > 50) return 'skin';
  const l = lum(i);
  if (l > 55 && Math.abs(r - b) < 50 && g >= b - 5) return 'knit';
  if (b >= r && l < 90) return 'jeans';
  if (l < 70 && BOOT_RECTS.some((rect) => inRect(u, v, rect))) return 'boots';
  if (l < 70 && inRect(u, v, TOP_RECT)) return 'top';
  return 'other';
}

const parts = new Array<Part>(W * H);
const sums: Record<Part, { l: number; n: number }> = { skin: { l: 0, n: 0 }, knit: { l: 0, n: 0 }, jeans: { l: 0, n: 0 }, top: { l: 0, n: 0 }, boots: { l: 0, n: 0 }, other: { l: 0, n: 0 } };
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const p = y * W + x;
    const part = classify(p * 3, x / W, y / H);
    parts[p] = part;
    sums[part].l += lum(p * 3);
    sums[part].n++;
  }
}
const mean = (part: Part) => sums[part].l / Math.max(1, sums[part].n);
console.log(Object.fromEntries(Object.entries(sums).map(([k, s]) => [k, s.n])));

for (const [name, outfit] of Object.entries(OUTFITS)) {
  const out = Buffer.from(data);
  for (let p = 0; p < W * H; p++) {
    const i = p * 3;
    const part = parts[p]!;
    const detail = lum(i) / mean(part);
    let c: RGB | null = null;
    if (part === 'knit') c = outfit.knit(detail).map((v) => v * detail) as unknown as RGB;
    else if (part === 'top') c = outfit.top.map((v) => v * (0.85 + 0.15 * detail)) as unknown as RGB;
    else if (part === 'jeans' && outfit.legs) c = outfit.legs.map((v) => v * (0.6 + 0.4 * detail)) as unknown as RGB;
    else if (part === 'jeans' && outfit.jeans !== 1) c = [data[i]! * outfit.jeans, data[i + 1]! * outfit.jeans, data[i + 2]! * outfit.jeans * 1.1];
    else if (part === 'boots' && outfit.boots) c = outfit.boots.map((v) => v * detail) as unknown as RGB;
    if (!c) continue;
    out[i] = Math.round(Math.min(255, c[0]));
    out[i + 1] = Math.round(Math.min(255, c[1]));
    out[i + 2] = Math.round(Math.min(255, c[2]));
  }
  const file = join(outDir, `body_${name}.webp`);
  await sharp(out, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 88 }).toFile(file);
  console.log(`wrote ${file}`);
}
