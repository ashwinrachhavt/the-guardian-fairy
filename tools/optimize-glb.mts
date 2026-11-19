/**
 * Optimizes GLBs for the web: dedup, prune, webp textures capped at --maxtex, meshopt geometry.
 *   pnpm tsx tools/optimize-glb.mts <in.glb|in_dir> <out.glb|out_dir> [--maxtex=1024] [--simplify=0.1] [--alpha=mask]
 * --alpha=mask turns blended materials into cutouts: the vegetation material only cuts out where alphaTest is set.
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, textureCompress, meshopt, weld, simplify } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { readdirSync, statSync, mkdirSync } from 'node:fs';
import { join, basename } from 'node:path';

const [input, output] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!input || !output) throw new Error('usage: optimize-glb.mts <in> <out>');
const maxTex = Number(process.argv.find((a) => a.startsWith('--maxtex='))?.slice(9) ?? 1024);
/** keep this fraction of triangles (meshoptimizer simplifier); 1 = untouched */
const ratio = Number(process.argv.find((a) => a.startsWith('--simplify='))?.slice(11) ?? 1);
const error = Number(process.argv.find((a) => a.startsWith('--error='))?.slice(8) ?? 0.002);
const alphaMask = process.argv.includes('--alpha=mask');
await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

const pairs = statSync(input).isDirectory()
  ? readdirSync(input).filter((f) => f.endsWith('.glb')).map((f) => [join(input, f), join(output, f)] as const)
  : [[input, output] as const];
if (statSync(input).isDirectory()) mkdirSync(output, { recursive: true });
for (const [src, dst] of pairs) {
  const doc = await io.read(src);
  if (alphaMask) for (const material of doc.getRoot().listMaterials()) if (material.getAlphaMode() === 'BLEND') material.setAlphaMode('MASK').setAlphaCutoff(0.5);
  await doc.transform(weld(), ...(ratio < 1 ? [simplify({ simplifier: MeshoptSimplifier, ratio, error })] : []), dedup(), prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [maxTex, maxTex], quality: 85 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await io.write(dst, doc);
  console.log(`${basename(dst)}: ${(statSync(src).size / 1e6).toFixed(2)} -> ${(statSync(dst).size / 1e6).toFixed(2)} MB`);
}
