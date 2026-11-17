/**
 * Downloads Poly Haven (CC0) assets at a chosen resolution into assets-src/polyhaven/ and records them in
 * assets/manifest-sources.json. Textures: diffuse, GL normal and roughness as JPG. Models: glTF converted to GLB.
 *   pnpm tsx tools/fetch-polyhaven.mts textures forest_leaves_02 rocky_trail --res=1k
 *   pnpm tsx tools/fetch-polyhaven.mts models fern_02 boulder_01 --res=1k
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const [kind, ...rest] = process.argv.slice(2);
const ids = rest.filter((a) => !a.startsWith('--'));
const res = process.argv.find((a) => a.startsWith('--res='))?.slice(6) ?? '1k';
const ROOT = resolve(import.meta.dirname, '..');
type FileEntry = { url: string; size: number; include?: Record<string, { url: string }> };

async function download(url: string, to: string) {
  if (existsSync(to)) return;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  mkdirSync(dirname(to), { recursive: true });
  writeFileSync(to, Buffer.from(await r.arrayBuffer()));
}

for (const id of ids) {
  const files = (await (await fetch(`https://api.polyhaven.com/files/${id}`)).json()) as Record<string, Record<string, Record<string, FileEntry>>>;
  if (kind === 'textures') {
    const dir = join(ROOT, 'assets-src/polyhaven/textures', id);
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
    const dir = join(ROOT, 'assets-src/polyhaven/models', id);
    const gltfPath = join(dir, `${id}.gltf`);
    await download(entry.url, gltfPath);
    for (const [path, inc] of Object.entries(entry.include ?? {})) await download(inc.url, join(dir, path));
    const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
    await io.write(join(dir, `${id}.glb`), await io.read(gltfPath));
    console.log(`${id}: model`);
  }
}
