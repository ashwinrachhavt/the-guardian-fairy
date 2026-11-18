/**
 * Puts the films the author has made into the game. Every video in assets-src/films/ named by shot id (N4.mp4,
 * D7.webm, R1.mp4) is copied to public/assets/films/ and listed in content/films.manifest.ts; the game then plays
 * it at its place in its film and offers it for replay. Files with other names are reported and left alone.
 * Without an assets-src/films/ folder (a deploy build) it changes nothing.
 *
 *   pnpm films:sync
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..', '..');
const source = join(root, 'assets-src', 'films');
const target = join(root, 'public', 'assets', 'films');
if (!existsSync(source)) {
  console.log('films: no assets-src/films folder, nothing to sync');
  process.exit(0);
}
mkdirSync(target, { recursive: true });
const shot = /^([BNDR]\d+)\.(mp4|webm)$/i;
const files: Record<string, string> = {};
const unnamed: string[] = [];
let bytes = 0;
for (const name of readdirSync(source).sort()) {
  if (!statSync(join(source, name)).isFile() || name.startsWith('.')) continue;
  const match = shot.exec(name);
  if (!match) {
    if (/\.(mp4|webm|mov)$/i.test(name)) unnamed.push(name);
    continue;
  }
  const out = `${match[1]!.toUpperCase()}.${match[2]!.toLowerCase()}`;
  copyFileSync(join(source, name), join(target, out));
  bytes += statSync(join(source, name)).size;
  files[match[1]!.toUpperCase()] = `/assets/films/${out}`;
}
// a shot whose source was removed leaves the game too
for (const name of readdirSync(target)) if (!Object.values(files).includes(`/assets/films/${name}`)) rmSync(join(target, name));
const body = Object.entries(files).map(([id, url]) => `  ${id}: '${url}',`).join('\n');
writeFileSync(
  join(root, 'content', 'films.manifest.ts'),
  `/** Written by \`pnpm films:sync\` from the files in assets-src/films/. Do not edit by hand. */\nexport const FILM_FILES: Readonly<Record<string, string>> = {${body ? `\n${body}\n` : ''}};\n`,
);
console.log(`films: ${Object.keys(files).length} shot(s) in the game (${(bytes / 1e6).toFixed(1)} MB): ${Object.keys(files).join(', ') || 'none'}`);
if (unnamed.length) console.log(`films: not used, rename to a shot id to include:\n${unnamed.map((n) => `  ${n}`).join('\n')}`);
