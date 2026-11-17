/**
 * Plays the story end to end in a real browser and asserts each beat (CODING_GUIDELINES §6). Chapter 1 so far.
 * Runs with the AI off, so it also proves the fallback path. Screenshots go to artifacts/playthrough/.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { creekX, MEADOW_ANIMALS, NOTE_PAGE_SPOTS, SITES } from '../engine/world/valley/layout';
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

  // Chapter 2: five pages in the glass grove
  for (const [i, spot] of NOTE_PAGE_SPOTS.entries()) {
    await page.evaluate(([x, z]) => window.__sage!.place(x + 1.2, z + 1.2, 0.8), [spot.x, spot.z] as const);
    await page.getByText('Pick up the page').waitFor({ timeout: 8000 });
    if (i === 0) await shot('5b-grove-glass-with-page');
    await page.keyboard.press('e');
    await page.getByRole('dialog', { name: "A page of Granny's note" }).waitFor({ timeout: 5000 });
    if (i === 0) await shot('5c-note-page');
    await page.waitForTimeout(700);
    await page.keyboard.press('Space');
    await page.waitForFunction((n) => window.__story?.().pagesFound.length === n, i + 1, { timeout: 8000 });
    if (i === 2) {
      await page.waitForTimeout(4500);
      await shot('5d-grove-half-thawed');
    }
  }
  console.log('ok  five pages found, each once');
  await expectStory('the grove heals and the meadow chapter begins', { chapter: 'meadow' }, 30_000);
  await page.waitForTimeout(1000);
  await shot('5e-grove-healed');

  // Chapter 3: the animals' voices. One wrong offer first, then the chain.
  const meet = async (animal: keyof typeof MEADOW_ANIMALS, prompt: string) => {
    const s = MEADOW_ANIMALS[animal];
    await page.evaluate(([x, z]) => window.__sage!.place(x + 1.6, z + 1.6, 0.8), [s.x, s.z] as const);
    await page.getByText(prompt).waitFor({ timeout: 8000 });
    await page.keyboard.press('e');
    await page.waitForTimeout(2600);
  };
  await meet('deer', 'Listen to the deer');
  await page.getByText('Carrying a croaking voice').waitFor({ timeout: 4000 });
  console.log('ok  listening to the deer gives her the croaking voice');
  await shot('6a-meadow-carrying');
  await meet('raven', 'Offer the voice to the raven');
  if ((await story())?.voices?.carried !== 'frog') throw new Error('a wrong offer lost the voice');
  console.log('ok  the raven refuses the croak and she keeps it');
  for (const a of ['frog', 'raven', 'hummingbird', 'deer'] as const) await meet(a, `Offer the voice to the ${a}`);
  await expectStory('every animal has its voice and the keeper chapter begins', { chapter: 'keeper' }, 30_000);
  await page.waitForTimeout(1500);
  await shot('6b-meadow-healed');

  await open('spot=meadow');
  await expectStory('a reload resumes after the meadow', { chapter: 'keeper', outfit: 'fairy' });
  const outfit = await page.evaluate(() => window.__sage!.state().outfit);
  if (outfit !== 'fairy') throw new Error(`after reload Sage wears ${outfit}`);
  console.log('ok  after reload she still wears the fairy outfit');
  await page.waitForTimeout(800);
  await shot('6-reloaded');
  const errors = log.filter((l) => l.startsWith('[pageerror]') || (l.startsWith('[error]') && !l.includes('404')));
  if (errors.length) throw new Error(`page errors:\n${errors.join('\n')}`);
  console.log(`playthrough passed; screenshots in ${dir}`);
} catch (err) {
  // leave evidence of where the story stopped
  await shot('failure').catch(() => {});
  console.log('at failure:', JSON.stringify(await page.evaluate(() => ({ story: window.__story?.(), sage: window.__sage?.state(), text: document.body.innerText.slice(0, 160) })).catch(() => null)));
  throw err;
} finally {
  await browser.close();
}
