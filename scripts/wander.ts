/**
 * Free roam (DECISIONS E23), checked and photographed: a finished save wanders with every power and no mist; a
 * mushroom hidden and then shown by Listen; a pickup; a stone on a high rock reached only by levitating; the map
 * with its counts; then every one of the forty collected through the debug API, with the fairy ring and the cairn
 * they answer with. Stills go to artifacts/wander/; the run fails if any check does. BASE_URL points at the server.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from 'playwright-core';
import { launch, BASE_URL, ROOT } from './lib/browser';
import { FIND_COUNT, type StoryState } from '../game/story/state';
import { wanderingSave } from './lib/wanderSave';
import { CAIRN, SITTING_ROCK, STONES } from '../game/wanderFinds';
import { valleyHeight } from '../engine/world/valley/layout';

const dir = join(ROOT, 'artifacts', 'wander');
mkdirSync(dir, { recursive: true });
const failures: string[] = [];
const check = (ok: boolean, label: string) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`);
  if (!ok) failures.push(label);
};

const finished = () => wanderingSave();

const { browser, newPage, console: log } = await launch();
const page = await newPage();
const shot = (name: string) => page.screenshot({ path: join(dir, `${name}.png`) });
const story = () => page.evaluate(() => window.__story!());
const open = async (save: StoryState | null) => {
  await page.goto(`${BASE_URL}/?debug=1&hud=0&test=1&story=1&ai=off&tier=high`);
  if (save) await page.evaluate((s) => window.localStorage.setItem('sage.story', JSON.stringify(s)), save);
  await page.goto(`${BASE_URL}/?debug=1&hud=0&test=1&story=1&ai=off&tier=high`);
  await page.waitForFunction(() => (window.__sage?.stats().frames ?? 0) > 60 && !!window.__story, undefined, { timeout: 120_000 });
  // free roam lays itself out once the save's world is restored
  await page.waitForFunction(() => { const w = window.__story!().wander; return (window.__sage?.finds().length ?? 0) + w.mushrooms.length + w.stones.length === 40; }, undefined, { timeout: 20_000 });
};
type Find = { id: string; x: number; y: number; z: number };
const finds = (): Promise<Find[]> => page.evaluate(() => window.__sage!.finds());
/** stand a little off a point and look at it, the camera low and behind her */
const lookAt = async (p: Page, at: Find, back: number, height: number, side = 0.6) => {
  await p.evaluate(([x, y, z, b, h, s]) => {
    const cam: [number, number, number] = [x! + b! * Math.sin(s!), y! + h!, z! + b! * Math.cos(s!)];
    window.__sage!.cameraPose(cam, [x!, y! + 0.1, z!]);
  }, [at.x, at.y, at.z, back, height, side]);
};
const counted = () => page.evaluate(() => window.__story!().wander.mushrooms.length + window.__story!().wander.stones.length);
/** stand on it, wait for the prompt, press E; false (with where she stood) if it was not picked */
const pick = async (f: Find) => {
  const before = await counted();
  await page.evaluate(([x, z]) => window.__sage!.place(x!, z!, 0), [f.x, f.z]);
  const prompt = f.id.startsWith('mushroom') ? 'Pick the mushrooms' : 'Pick up the stone';
  await page.getByText(prompt).waitFor({ timeout: 4000 }).catch(() => {});
  await page.keyboard.press('e');
  const ok = await page.waitForFunction((n) => window.__story!().wander.mushrooms.length + window.__story!().wander.stones.length > n, before, { timeout: 4000 }).then(() => true, () => false);
  if (!ok) console.log(`     could not pick ${f.id} at ${f.x.toFixed(1)},${f.y.toFixed(1)},${f.z.toFixed(1)}; she stood at ${(await page.evaluate(() => window.__sage!.state().position)).map((n) => n.toFixed(1)).join(',')}`);
  return ok;
};

try {
  await open(finished());
  const s0 = await story();
  check(s0.chapter === 'end' && s0.wander.wandering, 'a finished save resumes in free roam');
  const sage0 = await page.evaluate(() => window.__sage!.state());
  check(sage0.outfit === 'fairy', 'she wanders as the fairy');
  check(sage0.mistFront === null, 'no mist walls');
  const powers = await page.evaluate(() => window.__sage!.powers());
  check(powers.listen && powers.orb && powers.levitate, 'every power is hers');
  const all = await finds();
  check(all.length === FIND_COUNT * 2, `all forty are laid out (${all.length})`);
  const traces = await page.evaluate(() => window.__sage!.traces().filter((t) => t.id.startsWith('find-')).length);
  check(traces === FIND_COUNT * 2, 'each one is a Listen trace');
  const high = all.filter((f) => f.id.startsWith('stone-') && STONES[Number(f.id.slice(6))]!.perch);
  for (const f of high) check(f.y - valleyHeight(f.x, f.z) > 2.4 && f.y - valleyHeight(f.x, f.z) < 6, `${f.id} rests on its high rock (${(f.y - valleyHeight(f.x, f.z)).toFixed(2)} m up)`);

  // 1. a mushroom under the bank ferns, hidden; then Listen shows it
  const m = all.find((f) => f.id === 'mushroom-1')!;
  await page.evaluate(([x, z]) => window.__sage!.place(x!, z! + 4.5, 0), [m.x, m.z]);
  await page.waitForTimeout(600);
  await lookAt(page, m, 3.2, 1.5);
  await page.waitForTimeout(900);
  await shot('1a-mushroom-hidden');
  await page.evaluate(() => window.__sage!.listen(true));
  await page.waitForTimeout(1600);
  await shot('1b-mushroom-listen');
  const revealed = await page.evaluate(() => window.__sage!.traces().find((t) => t.id === 'find-mushroom-1')?.revealed);
  check(revealed === true, 'Listen reveals the hidden mushroom');
  await page.evaluate(() => window.__sage!.listen(false));
  await lookAt(page, m, 0.9, 0.45);
  await page.waitForTimeout(1200);
  await shot('1c-mushroom-close');
  await page.evaluate(() => window.__sage!.listen(false));
  await page.evaluate(() => window.__sage!.cameraFollow());

  // 2. picking it: a puff of petals and embers, and the count
  await page.evaluate(([x, z]) => window.__sage!.place(x! + 1.2, z!, -Math.PI / 2), [m.x, m.z]);
  await page.getByText('Pick the mushrooms').waitFor({ timeout: 4000 });
  await lookAt(page, m, 3.4, 1.6, 0.4);
  await page.waitForTimeout(300);
  await page.keyboard.press('e');
  await page.waitForTimeout(450);
  await shot('2-pickup-puff');
  await page.evaluate(() => window.__sage!.cameraFollow());
  check((await story()).wander.mushrooms.join() === '1', 'the mushroom is counted');
  check(!(await finds()).some((f) => f.id === 'mushroom-1'), 'and is gone from the valley');

  // 3. a stone on a high rock: not by walking or jumping, only by levitating
  const st = high[0]!;
  const fromX = st.x + 5.5;
  await page.evaluate(([x, z]) => window.__sage!.place(x!, z!, -Math.PI / 2), [fromX, st.z]);
  await page.waitForTimeout(500);
  const ground = (await page.evaluate(() => window.__sage!.state())).position[1]!;
  for (let i = 0; i < 4; i++) {
    await page.evaluate(() => window.__sage!.walk(0.8, { moveY: 1, jump: true }));
    await page.waitForTimeout(900);
  }
  const blocked = (await page.evaluate(() => window.__sage!.state())).position[1]!;
  check(blocked - ground < 1.2, `walking and jumping do not reach the top (${(blocked - ground).toFixed(2)} m)`);
  await page.evaluate(([x, z]) => window.__sage!.place(x!, z!, -Math.PI / 2), [fromX, st.z]);
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__sage!.walk(3.2, { jump: true, jumpHeld: true }));
  await page.waitForTimeout(2600);
  await page.evaluate(() => window.__sage!.walk(2.4, { jump: false, jumpHeld: true, moveY: 1 }));
  await page.waitForTimeout(500);
  await page.evaluate(([x, y, z]) => window.__sage!.cameraPose([x! + 4, y! + 1.6, z! + 12], [x! + 2, y! + 2.6, z!]), [st.x, st.y, st.z]);
  await page.waitForTimeout(400);
  await shot('3a-levitating-to-the-rock');
  await page.evaluate(() => window.__sage!.cameraFollow());
  await page.waitForTimeout(1600);
  await page.evaluate(() => window.__sage!.walk(4, { moveY: 0 }));
  await page.waitForFunction(() => window.__sage!.state().movement === 'grounded', undefined, { timeout: 20_000 }).catch(() => {});
  await page.waitForTimeout(500);
  const onTop = await page.evaluate(() => window.__sage!.state());
  const rise = onTop.position[1]! - valleyHeight(onTop.position[0]!, onTop.position[2]!);
  check(rise > 2.2 && onTop.movement === 'grounded', `levitating, she lands on the high rock (${rise.toFixed(2)} m above the ground)`);
  await page.evaluate(([x, z]) => window.__sage!.place(x!, z! + 1.0, Math.PI), [st.x, st.z]);
  await page.waitForTimeout(800);
  await shot('3b-on-the-rock-with-the-stone');
  const prompt = await page.getByText('Pick up the stone').isVisible().catch(() => false);
  check(prompt, 'up there the stone can be picked up');
  await page.keyboard.press('e');
  await page.waitForFunction((n) => window.__story!().wander.stones.length === n, 1, { timeout: 5000 }).catch(() => {});
  check((await story()).wander.stones.length === 1, 'the high stone is counted');

  // a stone on the ground can not be picked from below a high one
  const below = high[1]!;
  await page.evaluate(([x, z]) => window.__sage!.place(x!, z!, 0), [below.x + 3.2, below.z]);
  await page.waitForTimeout(600);
  check(!(await page.getByText('Pick up the stone').isVisible().catch(() => false)), 'a high stone cannot be picked from the ground beside its rock');

  // 4. the map with the counts
  await page.evaluate(() => window.__sage!.teleport('meadow'));
  await page.waitForTimeout(700);
  await page.keyboard.press('m');
  await page.waitForTimeout(900);
  await shot('4-map-counts');
  const mapText = await page.getByRole('dialog').innerText();
  check(mapText.includes('Mushrooms 1 / 20') && mapText.includes('Stones 1 / 20'), 'the map shows both counts');
  await page.keyboard.press('m');
  await page.waitForTimeout(400);

  // the counts survive a reload
  await open(null);
  const reloaded = await story();
  check(reloaded.wander.wandering && reloaded.wander.mushrooms.length === 1 && reloaded.wander.stones.length === 1, 'the counts survive a reload');
  check((await finds()).length === FIND_COUNT * 2 - 2, 'and what she found stays found');

  // 5. every mushroom: the fairy ring
  for (const f of (await finds()).filter((g) => g.id.startsWith('mushroom-'))) {
    await pick(f);
    await page.waitForTimeout(250);
  }
  await page.waitForFunction((n) => window.__story!().wander.mushrooms.length === n, FIND_COUNT, { timeout: 10_000 }).catch(() => {});
  check((await story()).wander.mushrooms.length === FIND_COUNT, 'all twenty mushrooms found');
  await page.waitForTimeout(4200);
  await shot('5a-fairy-ring-opening');
  await page.waitForTimeout(8500);
  const ringY = valleyHeight(SITTING_ROCK.x, SITTING_ROCK.z);
  await page.evaluate(([x, y, z]) => window.__sage!.cameraPose([x! + 5.5, y! + 2.6, z! + 4], [x!, y! + 0.3, z!]), [SITTING_ROCK.x, ringY, SITTING_ROCK.z]);
  await page.waitForTimeout(600);
  await shot('5b-fairy-ring');
  await page.evaluate(() => window.__sage!.cameraFollow());

  // 6. every stone: the cairn
  for (const f of (await finds()).filter((g) => g.id.startsWith('stone-'))) {
    await pick(f);
    await page.waitForTimeout(250);
  }
  await page.waitForFunction((n) => window.__story!().wander.stones.length === n, FIND_COUNT, { timeout: 10_000 }).catch(() => {});
  check((await story()).wander.stones.length === FIND_COUNT, 'all twenty stones found');
  await page.waitForTimeout(4500);
  await shot('6a-cairn-building');
  await page.waitForTimeout(8500);
  const cairnY = valleyHeight(CAIRN.x, CAIRN.z);
  await page.evaluate(([x, y, z]) => window.__sage!.cameraPose([x! + 3.4, y! + 1.9, z! + 3.4], [x!, y! + 0.7, z!]), [CAIRN.x, cairnY, CAIRN.z]);
  await page.waitForTimeout(600);
  await shot('6b-cairn-lit');
  await page.evaluate(() => window.__sage!.cameraFollow());

  // a reload keeps both answers standing
  await open(null);
  await page.evaluate(([x, y, z]) => window.__sage!.cameraPose([x! + 5.5, y! + 2.6, z! + 4], [x!, y! + 0.3, z!]), [SITTING_ROCK.x, ringY, SITTING_ROCK.z]);
  await page.waitForTimeout(800);
  await shot('7-ring-after-reload');

  const errors = log.filter((l) => l.startsWith('[pageerror]') || (l.startsWith('[error]') && !l.includes('404')));
  check(errors.length === 0, `no page errors${errors.length ? `:\n${errors.join('\n')}` : ''}`);
} catch (err) {
  await shot('failure').catch(() => {});
  throw err;
} finally {
  await browser.close();
}
if (failures.length) {
  console.log(`\n${failures.length} check(s) failed`);
  process.exit(1);
}
console.log(`\nfree roam passed; stills in ${dir}`);
