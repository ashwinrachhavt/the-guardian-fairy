/**
 * Speaks the film lines with Deepgram's text-to-speech and saves one file per shot in assets-src/films/audio/,
 * where `pnpm films:sync` picks them up. Only lines with no file yet are made, so a line the author rewrote is
 * re-spoken by deleting its file. Needs DEEPGRAM_API_KEY in .env.local; each run spends Deepgram credit.
 *
 *   pnpm tsx tools/films/narrate.mts            list what would be spoken, spend nothing
 *   pnpm tsx tools/films/narrate.mts --speak    make the missing files
 *   DEEPGRAM_VOICE=aura-2-luna-en ...           choose another voice
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FILM_LINES } from '../../content/films';

const root = join(import.meta.dirname, '..', '..');
const out = join(root, 'assets-src', 'films', 'audio');
const envFile = join(root, '.env.local');
const fromFile = existsSync(envFile) ? /^DEEPGRAM_API_KEY=(.+)$/m.exec(readFileSync(envFile, 'utf8'))?.[1]?.trim() : undefined;
const key = process.env.DEEPGRAM_API_KEY ?? fromFile;
const voice = process.env.DEEPGRAM_VOICE ?? 'aura-2-thalia-en';
const speak = process.argv.includes('--speak');

const missing = Object.entries(FILM_LINES.lines).filter(([shot]) => !existsSync(join(out, `${shot}.mp3`)));
console.log(`voice ${voice}; ${missing.length} line(s) without audio, ${missing.reduce((n, [, line]) => n + line.length, 0)} characters:`);
for (const [shot, line] of missing) console.log(`  ${shot}  ${line}`);
if (!speak) {
  console.log('nothing sent. Add --speak to make these files.');
  process.exit(0);
}
if (!key) throw new Error('DEEPGRAM_API_KEY is not set (put it in .env.local)');
mkdirSync(out, { recursive: true });
for (const [shot, line] of missing) {
  const response = await fetch(`https://api.deepgram.com/v1/speak?model=${voice}&encoding=mp3`, {
    method: 'POST',
    headers: { Authorization: `Token ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: line }),
  });
  if (!response.ok) throw new Error(`${shot}: Deepgram answered ${response.status} ${(await response.text()).slice(0, 200)}`);
  writeFileSync(join(out, `${shot}.mp3`), Buffer.from(await response.arrayBuffer()));
  console.log(`spoke ${shot}`);
}
console.log('done. Run `pnpm films:sync` to bring them into the game.');
