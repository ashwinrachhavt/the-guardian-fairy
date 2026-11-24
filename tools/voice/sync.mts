/**
 * Copies the forest's recorded lines from assets-src/voice/<id>.mp3 into public/assets/voice/ and rewrites
 * content/voice.manifest.ts to list them. A file whose id is not a line in content/voice.ts is refused, so a
 * recording can never outlive its words unnoticed.
 *
 *   pnpm tsx tools/voice/sync.mts
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { VOICE_LINES } from '../../content/voice';

const root = join(import.meta.dirname, '..', '..');
const from = join(root, 'assets-src', 'voice');
const to = join(root, 'public', 'assets', 'voice');
mkdirSync(to, { recursive: true });
const known = new Set(VOICE_LINES.map((line) => line.id));
const recorded = existsSync(from) ? readdirSync(from).filter((name) => name.endsWith('.mp3')).map((name) => name.slice(0, -4)).sort() : [];
const strangers = recorded.filter((id) => !known.has(id));
if (strangers.length > 0) throw new Error(`recordings with no line in content/voice.ts: ${strangers.join(', ')}`);
for (const id of recorded) copyFileSync(join(from, `${id}.mp3`), join(to, `${id}.mp3`));
const entries = recorded.map((id) => `  '${id}': '/assets/voice/${id}.mp3',`).join('\n');
writeFileSync(
  join(root, 'content', 'voice.manifest.ts'),
  `/** Which of the forest's lines have a recording, by \`VOICE_LINES\` id. Written by tools/voice/sync.mts; do not edit by hand. */\nexport const VOICE_FILES: Readonly<Record<string, string>> = {\n${entries}\n};\n`,
);
const silent = VOICE_LINES.filter((line) => !recorded.includes(line.id)).map((line) => line.id);
console.log(`${recorded.length} line(s) recorded; still silent: ${silent.join(', ') || 'none'}`);
