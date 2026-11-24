import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GROVE_RIDDLES, RIDDLE_TEXT } from '@/content/trials';
import { FOREST_GREETING, VOICE_LINES, voiceFor } from '@/content/voice';
import { VOICE_FILES } from '@/content/voice.manifest';

describe('the forest’s spoken lines', () => {
  it('speaks the greeting she hears as she walks in', () => {
    expect(voiceFor(FOREST_GREETING.text)).toBe('/assets/voice/greeting.mp3');
  });

  it('finds a riddle’s recording inside the line as the tree says it', () => {
    const said = `${RIDDLE_TEXT.heading}: “${GROVE_RIDDLES[0]!.ask}”`;
    expect(voiceFor(said, { 'riddle-0': 'a.mp3' })).toBe('a.mp3');
  });

  it('stays silent for words that were never recorded, and for a line that was reworded', () => {
    expect(voiceFor('Hold Q to listen')).toBeNull();
    expect(voiceFor(FOREST_GREETING.text.replace('came', 'arrived'))).toBeNull();
  });

  it('has a line for every recording, and a file for every listed recording', () => {
    const ids = new Set(VOICE_LINES.map((line) => line.id));
    for (const [id, url] of Object.entries(VOICE_FILES)) {
      expect(ids.has(id), id).toBe(true);
      expect(existsSync(join(process.cwd(), 'public', url)), url).toBe(true);
    }
  });
});
