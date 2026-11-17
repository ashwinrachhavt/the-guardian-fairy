/**
 * Plays the story end to end in a real browser and asserts each beat (CODING_GUIDELINES §6). Chapter 1 so far.
 * Runs with the AI off, so it also proves the fallback path. Screenshots go to artifacts/playthrough/.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { creekX, SITES } from '../engine/world/valley/layout';
import { launch, BASE_URL, ROOT } from './lib/browser';

const dir = join(ROOT, 'artifacts', 'playthrough');
mkdirSync(dir, { recursive: true });
const { browser, newPage, console: log } = await launch();
const page = await newPage();
const story = () => page.evaluate(() => window.__story?.());
const shot = (name: string) => page.screenshot({ path: join(dir, `${name}.png`) });
const expectStory = async (label: string, want: Record<string, unknown>, timeout = 30_000) => {
  await page.waitForFunction((w) => { const s = window.__story?.() as Record<string, unknown> | undefined; return !!s && Object.entries(w).every(([k, v]) => s[k] === v); }, want, { timeout }).catch(async () => {
    throw new Error(`${label}: wanted ${JSON.stringify(want)}, story is ${JSON.stringify(await story())}`);
  });
  console.log(`ok  ${label}`);
};
const open = async (query: string) => {
  await page.goto(`${BASE_URL}/?debug=1&test=1&story=1&hud=0&ai=off&${query}`);
  await page.waitForFunction(() => (window.__sage?.stats().frames ?? 0) > 60 && !!window.__story, undefined, { timeout: 90_000 });
};

try {
  await open('new=1&spot=trailhead');
  await expectStory('starts arriving in the living forest', { chapter: 'river', riverBeat: 'arriving', outfit: 'forest' });
  await shot('1-arriving');

  const bankX = creekX(SITES.riverBend.z) + 3.4;
  await page.evaluate(([x, z]) => window.__sage!.place(x + 9, z + 4, -1.2), [bankX, SITES.riverBend.z] as const);
  await expectStory('the illusion breaks near the river', { riverBeat: 'hollowRevealed' });
  await page.waitForTimeout(5200);
  await shot('2-hollow-revealed');

  await page.evaluate(([x, z]) => window.__sage!.place(x, z, -1.57), [bankX, SITES.riverBend.z] as const);
  await page.getByText('Kneel by the water').waitFor({ timeout: 5000 });
  console.log('ok  the bank shows its prompt');
  await page.keyboard.press('e');
  await page.getByRole('dialog', { name: "Sage's journal" }).waitFor({ timeout: 5000 });
  await expectStory('E opens the journal', { riverBeat: 'offering' });

  await page.getByRole('button', { name: 'Not yet' }).click();
  await expectStory('closing without offering changes nothing', { riverBeat: 'hollowRevealed' });
  await page.keyboard.press('e');
  await page.getByRole('dialog', { name: "Sage's journal" }).waitFor({ timeout: 5000 });
  await page.getByRole('button', { name: 'The sound of water' }).click();
  await page.getByLabel('Your memory').fill('The creek behind the house, loud after rain.');
  await shot('3-journal');
  await page.getByRole('button', { name: 'Offer this memory' }).click();
  await expectStory('offering starts the healing', { riverBeat: 'healing' });
  await page.waitForTimeout(8000);
  await shot('4-healing');
  await expectStory('the river heals and Sage is transformed', { chapter: 'grove', outfit: 'fairy' }, 40_000);
  await page.waitForTimeout(1500);
  await shot('5-transformed');

  const kept = await story();
  if (kept?.memories.length !== 1 || kept.memories[0]!.text !== 'The creek behind the house, loud after rain.') throw new Error(`memory not kept once: ${JSON.stringify(kept?.memories)}`);
  console.log(`ok  one memory kept, forest replied: "${kept.memories[0]!.reply}"`);

  await open('spot=river-bend');
  await expectStory('a reload resumes after the river', { chapter: 'grove', outfit: 'fairy' });
  const outfit = await page.evaluate(() => window.__sage!.state().outfit);
  if (outfit !== 'fairy') throw new Error(`after reload Sage wears ${outfit}`);
  console.log('ok  after reload she still wears the fairy outfit');
  await page.waitForTimeout(800);
  await shot('6-reloaded');
  const errors = log.filter((l) => l.startsWith('[pageerror]') || (l.startsWith('[error]') && !l.includes('404')));
  if (errors.length) throw new Error(`page errors:\n${errors.join('\n')}`);
  console.log(`playthrough passed; screenshots in ${dir}`);
} finally {
  await browser.close();
}
