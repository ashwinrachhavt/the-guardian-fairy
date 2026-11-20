/**
 * Downloads Poly Haven (CC0) assets at a chosen resolution into assets-src/polyhaven/ and records them in
 * assets/manifest-sources.json. Textures: diffuse, GL normal and roughness as JPG. Models: glTF converted to GLB.
 * Poly Haven's glTF carries no opacity (its base colour is a JPG), so a cutout model gets its separate alpha map
 * merged into the base colour here; without it every leaf card draws as a black-edged rectangle.
 *   pnpm tsx tools/fetch-polyhaven.mts textures forest_leaves_02 rocky_trail --res=1k
 *   pnpm tsx tools/fetch-polyhaven.mts models fern_02 boulder_01 --res=1k
 * --out=<dir> (relative to the repo) puts each asset in <dir>/<id>/ instead, for a dated batch.
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const [kind, ...rest] = process.argv.slice(2);
const ids = rest.filter((a) => !a.startsWith('--'));
const res = process.argv.find((a) => a.startsWith('--res='))?.slice(6) ?? '1k';
const out = process.argv.find((a) => a.startsWith('--out='))?.slice(6);
const ROOT = resolve(import.meta.dirname, '..');
/** a generic client name: requests never carry the project or the author */
const HEADERS = { 'User-Agent': 'asset-fetch/1.0' };
type FileEntry = { url: string; size: number; include?: Record<string, { url: string }> };

async function download(url: string, to: string) {
  if (existsSync(to)) return;
  const r = await fetch(url, { headers: HEADERS });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  mkdirSync(dirname(to), { recursive: true });
  writeFileSync(to, Buffer.from(await r.arrayBuffer()));
}

for (const id of ids) {
  const files = (await (await fetch(`https://api.polyhaven.com/files/${id}`, { headers: HEADERS })).json()) as Record<string, Record<string, Record<string, FileEntry>>>;
  if (kind === 'textures') {
    const dir = join(ROOT, out ?? 'assets-src/polyhaven/textures', id);
    for (const [map, short] of [['Diffuse', 'diff'], ['nor_gl', 'nor'], ['Rough', 'rough']] as const) {
      const entry = files[map]?.[res]?.jpg ?? files[map]?.[res]?.png;
      if (!entry) {
        console.log(`${id}: no ${map} at ${res}`);
        continue;
      }
      await download(entry.url, join(dir, `${short}.${entry.url.split('.').pop()}`));
    }
    console.log(`${id}: textures`);
  } else {
    const entry = files.gltf?.[res]?.gltf;
    if (!entry) throw new Error(`${id}: no gltf at ${res}`);
    const dir = join(ROOT, out ?? 'assets-src/polyhaven/models', id);
    const gltfPath = join(dir, `${id}.gltf`);
    await download(entry.url, gltfPath);
    for (const [path, inc] of Object.entries(entry.include ?? {})) await download(inc.url, join(dir, path));
    const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
    const doc = await io.read(gltfPath);
    const alpha = (files.Alpha ?? files.opacity)?.[res]?.jpg;
    const cutouts = doc.getRoot().listMaterials().filter((m) => m.getAlphaMode() !== 'OPAQUE');
    if (alpha && cutouts.length) {
      const alphaPath = join(dir, 'textures', `${id}_alpha_${res}.jpg`);
      await download(alpha.url, alphaPath);
      for (const tex of new Set(cutouts.map((m) => m.getBaseColorTexture()))) {
        const image = tex?.getImage();
        if (!tex || !image) continue;
        const { width, height } = await sharp(image).metadata();
        const mask = await sharp(readFileSync(alphaPath)).resize(width, height).greyscale().raw().toBuffer();
        // two passes: sharp drops alpha after joining channels, whatever order they are chained in
        const rgb = await sharp(image).removeAlpha().raw().toBuffer();
        const rgba = sharp(rgb, { raw: { width, height, channels: 3 } }).joinChannel(mask, { raw: { width, height, channels: 1 } });
        tex.setImage(await rgba.png().toBuffer()).setMimeType('image/png');
      }
    }
    await io.write(join(dir, `${id}.glb`), doc);
    console.log(`${id}: model`);
  }
}
