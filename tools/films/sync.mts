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
// a trailing letter is a bridge shot cut in after the numbered one (B03A follows B03)
const shot = /^([BNDRFE]\d+[A-Z]?)\.(mp4|webm)$/i;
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
for (const name of readdirSync(target)) if (name !== 'audio' && !Object.values(files).includes(`/assets/films/${name}`)) rmSync(join(target, name));
// narration: one audio file per shot, named like its shot, in assets-src/films/audio/
const audioSource = join(source, 'audio');
const audioTarget = join(target, 'audio');
const voices: Record<string, string> = {};
if (existsSync(audioSource)) {
  mkdirSync(audioTarget, { recursive: true });
  for (const name of readdirSync(audioSource).sort()) {
    const match = /^([BNDRFE]\d+[A-Z]?)\.(mp3|m4a|ogg|wav)$/i.exec(name);
    if (!match) continue;
    const out = `${match[1]!.toUpperCase()}.${match[2]!.toLowerCase()}`;
    copyFileSync(join(audioSource, name), join(audioTarget, out));
    voices[match[1]!.toUpperCase()] = `/assets/films/audio/${out}`;
  }
}
const table = (rows: Record<string, string>) => {
  const body = Object.entries(rows).map(([id, url]) => `  ${id}: '${url}',`).join('\n');
  return `{${body ? `\n${body}\n` : ''}}`;
};
writeFileSync(
  join(root, 'content', 'films.manifest.ts'),
  `/** Written by \`pnpm films:sync\` from the files in assets-src/films/. Do not edit by hand. */\nexport const FILM_FILES: Readonly<Record<string, string>> = ${table(files)};\n\n/** narration for a shot, from assets-src/films/audio/ */\nexport const FILM_AUDIO: Readonly<Record<string, string>> = ${table(voices)};\n`,
);
console.log(`films: ${Object.keys(files).length} shot(s) in the game (${(bytes / 1e6).toFixed(1)} MB): ${Object.keys(files).join(', ') || 'none'}`);
console.log(`films: narration for ${Object.keys(voices).join(', ') || 'no shots yet'}`);
if (unnamed.length) console.log(`films: not used, rename to a shot id to include:\n${unnamed.map((n) => `  ${n}`).join('\n')}`);
