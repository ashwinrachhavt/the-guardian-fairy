/**
 * Before/after stills for the Nov 21 polish list: the den ledge from below and the side, the carried voice at her
 * shoulder, each animal's wrong-voice reaction from her camera, Listen's meadow threads, an orb on a thicket in the
 * Hollow, leaves falling from a healed tree, and the guiding chickadee when an orb lands by it. PNGs go to
 * artifacts/polish/<n>-<name>/<label>-*.png, so one run against the old build and one against the new sit side by side.
 *
 *   BASE_URL=http://localhost:3127 pnpm tsx scripts/polish-stills.ts after [ledge|wisp|react|threads|petals|leaves|bird]
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from 'playwright-core';
import { DEN, DEN_LEDGE, MEADOW_ANIMALS, scatterValley, SITES } from '../engine/world/valley/layout';
import { initialVoices, type Animal, type VoicePuzzle } from '../game/puzzle/voices';
import { initialState, SAVE_VERSION, type StoryState } from '../game/story/state';
import { BASE_URL, launch, ROOT } from './lib/browser';

const label = process.argv[2] ?? 'after';
const only = process.argv[3];
const { browser, newPage, console: log } = await launch();

const passed: StoryState = {
  ...initialState('forest'),
  saveVersion: SAVE_VERSION,
  riverBeat: 'transformed',
  verseMended: true,
  stonesPlaced: [0, 1, 2, 3, 4],
  pagesFound: [0, 1, 2, 3, 4],
  memories: [{ site: 'river', sense: null, text: 'The creek behind the house.', reply: 'The river keeps it.', at: new Date(0).toISOString() }],
};
const meadow = (voices: VoicePuzzle): StoryState => ({ ...passed, chapter: 'meadow', voices, powers: { listen: true, orb: true, levitate: false } });
const KEEPER: StoryState = {
  ...passed,
  chapter: 'keeper',
  outfit: 'fairy',
  voices: { holding: { deer: 'deer', frog: 'frog', raven: 'raven', hummingbird: 'hummingbird' }, carried: null, misses: 0 },
  powers: { listen: true, orb: true, levitate: true },
};
const GROVE: StoryState = { ...passed, pagesFound: [], chapter: 'grove', powers: { listen: true, orb: true, levitate: true } };
/** she carries the deer's voice: the frog, the raven and the hummingbird are all wrong for it */
const CARRYING_DEER: VoicePuzzle = { holding: { deer: 'frog', frog: 'raven', raven: 'hummingbird', hummingbird: null }, carried: 'deer', misses: 0 };
/** she carries the frog's voice: the deer is wrong for it */
const CARRYING_FROG: VoicePuzzle = { holding: { deer: null, frog: 'raven', raven: 'hummingbird', hummingbird: 'deer' }, carried: 'frog', misses: 0 };

async function open(save: StoryState, tier = ''): Promise<Page> {
  const page = await newPage();
  await page.addInitScript((s) => window.localStorage.setItem('sage.story', s), JSON.stringify(save));
  await page.goto(`${BASE_URL}/?debug=1&test=1&story=1&ai=off&hud=0${tier}`);
  await page.waitForFunction(() => (window.__sage?.stats().frames ?? 0) > 90 && !!window.__story, undefined, { timeout: 120_000 });
  await page.waitForTimeout(1500);
  return page;
}
const dirFor = (name: string) => {
  const d = join(ROOT, 'artifacts', 'polish', name);
  mkdirSync(d, { recursive: true });
  return d;
};
const shot = (page: Page, dir: string, name: string) => page.screenshot({ path: join(dir, `${label}-${name}.png`) });
const place = (page: Page, x: number, z: number, yaw: number) => page.evaluate(([px, pz, py]) => window.__sage!.place(px, pz, py), [x, z, yaw] as const);
const facing = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, -(tz - z));
const ground = (page: Page, x: number, z: number) => page.evaluate(([px, pz]) => window.__sage!.groundAt(px, pz), [x, z] as const);
const pose = (page: Page, from: [number, number, number], to: [number, number, number]) => page.evaluate(([f, t]) => window.__sage!.cameraPose(f, t), [from, to] as const);
const want = (name: string) => !only || only === name;

try {
  if (want('ledge')) {
    const dir = dirFor('1-den-ledge');
    const page = await open(KEEPER);
    const L = DEN_LEDGE;
    const front = { x: L.x - 1, z: L.z + L.halfZ + 2.5 };
    await place(page, front.x, front.z, facing(front.x, front.z, DEN.x, DEN.z));
    await page.waitForTimeout(1500);
    await shot(page, dir, 'a-follow');
    const top = await page.evaluate(() => window.__sage!.ledgeTop());
    for (const tod of ['dusk', 'golden'] as const) {
      await page.evaluate((t) => window.__sage!.setTimeOfDay(t), tod);
      await page.waitForTimeout(800);
      const views: [string, { x: number; z: number }, { x: number; z: number }][] = [
        ['front-low', { x: L.x - 2, z: L.z + L.halfZ + 9 }, { x: L.x, z: L.z + L.halfZ }],
        ['west-side', { x: L.x - L.halfX - 9, z: L.z + 3 }, { x: L.x - L.halfX, z: L.z + 1 }],
        ['three-quarter', { x: L.x - L.halfX - 5, z: L.z + L.halfZ + 7 }, { x: L.x - 1, z: L.z + 2 }],
      ];
      for (const [name, cam, at] of views) {
        await pose(page, [cam.x, (await ground(page, cam.x, cam.z)) + 1.3, cam.z], [at.x, top - 1.4, at.z]);
        await page.waitForTimeout(700);
        await shot(page, dir, `${tod}-${name}`);
      }
    }
  }

  if (want('wisp') || want('react')) {
    const reactDir = dirFor('3-animal-reactions');
    const wispDir = dirFor('2-wisp-light');
    for (const [save, targets] of [[CARRYING_DEER, ['raven', 'frog', 'hummingbird']], [CARRYING_FROG, ['deer']]] as [VoicePuzzle, Animal[]][]) {
      const page = await open(meadow(save));
      if (save === CARRYING_DEER && want('wisp')) {
        const deer = MEADOW_ANIMALS.deer;
        const at = { x: deer.x + 3, z: deer.z + 4 };
        await place(page, at.x, at.z, facing(at.x, at.z, SITES.meadow.x, SITES.meadow.z));
        await page.waitForTimeout(1200);
        await shot(page, wispDir, 'a-follow');
        for (const [i, wait] of [0, 700, 1400].entries()) {
          await page.waitForTimeout(wait);
          const p = (await page.evaluate(() => window.__sage!.state().position)) as number[];
          const yaw = facing(at.x, at.z, SITES.meadow.x, SITES.meadow.z);
          // just behind and beside her, at her shoulder, looking at her head
          await pose(page, [p[0]! - Math.sin(yaw) * 1.3 + Math.cos(yaw) * 0.6, p[1]! + 1.7, p[2]! + Math.cos(yaw) * 1.3 + Math.sin(yaw) * 0.6], [p[0]!, p[1]! + 1.45, p[2]!]);
          await page.waitForTimeout(120);
          await shot(page, wispDir, `b-shoulder-${i}`);
          await page.evaluate(() => window.__sage!.cameraFollow());
        }
      }
      if (!want('react')) {
        continue;
      }
      for (const target of targets) {
        const a = MEADOW_ANIMALS[target];
        const toCentre = { x: SITES.meadow.x - a.x, z: SITES.meadow.z - a.z };
        const len = Math.hypot(toCentre.x, toCentre.z);
        // a little to one side, as a player aiming past her own shoulder would stand, so she does not hide it
        const from = { x: a.x + (toCentre.x / len) * 5 - (toCentre.z / len) * 1.8, z: a.z + (toCentre.z / len) * 5 + (toCentre.x / len) * 1.8 };
        await place(page, from.x, from.z, facing(from.x, from.z, a.x, a.z));
        await page.waitForTimeout(1400);
        const lift = target === 'hummingbird' ? 1.4 : target === 'deer' ? 1.0 : 0.5;
        await page.evaluate(([x, z, l]) => window.__sage!.castOrbToward(x, window.__sage!.groundAt(x, z) + l, z), [a.x, a.z, lift] as const);
        for (let i = 0; i < 7; i++) {
          await page.waitForTimeout(220);
          await shot(page, reactDir, `${target}-${i}`);
        }
        // the same reaction again, seen from beside the animal
        await page.waitForTimeout(1500);
        const g = await ground(page, a.x, a.z);
        await pose(page, [a.x + (toCentre.x / len) * 2.6 + (toCentre.z / len) * 1.6, g + 1.4, a.z + (toCentre.z / len) * 2.6 - (toCentre.x / len) * 1.6], [a.x, g + (target === 'hummingbird' ? 1.3 : 0.5), a.z]);
        await page.evaluate(([x, z, l]) => window.__sage!.castOrbToward(x, window.__sage!.groundAt(x, z) + l, z), [a.x, a.z, lift] as const);
        for (let i = 0; i < 5; i++) {
          await page.waitForTimeout(200);
          await shot(page, reactDir, `${target}-side-${i}`);
        }
        await page.evaluate(() => window.__sage!.cameraFollow());
        const hit = await page.evaluate(() => window.__sage!.lastOrbHit());
        console.log(target, 'hit', JSON.stringify(hit), 'misses', (await page.evaluate(() => window.__story!().voices?.misses)));
        await page.waitForTimeout(1500);
      }
    }
  }

  if (want('threads')) {
    const dir = dirFor('4-listen-threads');
    const page = await open(meadow(initialVoices()));
    const deer = MEADOW_ANIMALS.deer;
    const frog = MEADOW_ANIMALS.frog;
    const at = { x: deer.x + 1.6, z: deer.z + 2.2 };
    await place(page, at.x, at.z, facing(at.x, at.z, frog.x, frog.z));
    await page.waitForTimeout(1200);
    await page.evaluate(() => window.__sage!.listen(true));
    await page.waitForTimeout(1500);
    await shot(page, dir, 'a-follow');
    await pose(page, [deer.x - 3, (await ground(page, deer.x - 3, deer.z - 4)) + 4.5, deer.z - 4], [deer.x + 3, (await ground(page, deer.x + 3, deer.z + 3)) + 0.3, deer.z + 3]);
    await page.waitForTimeout(500);
    await shot(page, dir, 'b-above');
  }

  if (want('petals') || want('leaves') || want('bird')) {
    const plants = scatterValley(1);
    const page = await open(GROVE, '&tier=high');
    const bend = { x: SITES.riverBend.x + 6, z: SITES.riverBend.z + 4 };
    const nearest = (kinds: string[]) => plants.filter((p) => kinds.includes(p.kind)).sort((a, b) => Math.hypot(a.x - bend.x, a.z - bend.z) - Math.hypot(b.x - bend.x, b.z - bend.z))[0]!;
    if (want('petals')) {
      const dir = dirFor('5-hollow-petals');
      await page.evaluate(() => window.__sage!.setLook('hollow'));
      await page.evaluate(() => window.__sage!.setTimeOfDay('overcast'));
      const rhodo = nearest(['rhodo']);
      const stand = { x: rhodo.x + 4, z: rhodo.z + 2 };
      await place(page, stand.x, stand.z, facing(stand.x, stand.z, rhodo.x, rhodo.z));
      await page.waitForTimeout(1200);
      const g = await ground(page, rhodo.x, rhodo.z);
      await pose(page, [rhodo.x + 4.5, g + 1.9, rhodo.z + 3.5], [rhodo.x, g + 1.4, rhodo.z]);
      await page.waitForTimeout(500);
      await page.evaluate(([x, y, z]) => window.__sage!.castOrbAt(x, y, z), [rhodo.x, g + 1.1 * rhodo.scale, rhodo.z] as const);
      for (const [i, ms] of [400, 300, 400].entries()) {
        await page.waitForTimeout(ms);
        await shot(page, dir, `burst-${i}`);
      }
      await page.evaluate(() => window.__sage!.setLook('restored'));
      await page.evaluate(() => window.__sage!.setTimeOfDay('golden'));
      await page.waitForTimeout(1500);
    }
    if (want('leaves')) {
      const dir = dirFor('6-leaf-shape');
      const tree = nearest(['poplar', 'birch', 'hemlock']);
      const stand = { x: tree.x + 3.5, z: tree.z + 1.5 };
      await place(page, stand.x, stand.z, facing(stand.x, stand.z, tree.x, tree.z));
      await page.waitForTimeout(1000);
      const g = await ground(page, tree.x, tree.z);
      await page.evaluate(([x, y, z]) => window.__sage!.castOrbAt(x, y, z), [tree.x + 0.4, g + 1.8, tree.z + 0.2] as const);
      await page.waitForTimeout(500);
      // close on the falling leaves, against the sky and the crown
      await pose(page, [tree.x + 2.2, g + 2.6, tree.z + 1.8], [tree.x, g + 3.4, tree.z]);
      for (const [i, ms] of [500, 500, 600].entries()) {
        await page.waitForTimeout(ms);
        await shot(page, dir, `fall-${i}`);
      }
    }
    if (want('bird')) {
      const dir = dirFor('7-chickadee');
      await page.evaluate(([x, z]) => window.__sage!.place(x, z, 0), [bend.x, bend.z] as const);
      let bird: number[] | null = null;
      for (let i = 0; i < 20 && !bird; i++) {
        await page.waitForTimeout(500);
        bird = await page.evaluate(() => window.__sage!.state().chickadee);
      }
      if (!bird) console.log('no chickadee');
      else {
        await page.waitForTimeout(2500);
        bird = (await page.evaluate(() => window.__sage!.state().chickadee))!;
        await pose(page, [bird[0]! + 3, bird[1]! + 4, bird[2]! + 3], [bird[0]!, bird[1]!, bird[2]!]);
        await page.waitForTimeout(300);
        await shot(page, dir, 'a-pre-orb');
        const g = await ground(page, bird[0]! + 1, bird[2]!);
        await page.evaluate(([x, y, z]) => window.__sage!.castOrbAt(x, y, z), [bird[0]! + 1.2, g - 0.05, bird[2]!] as const);
        let fled = 0;
        for (const [i, ms] of [300, 400, 600].entries()) {
          await page.waitForTimeout(ms);
          const now = (await page.evaluate(() => window.__sage!.state().chickadee))!;
          fled = Math.max(fled, Math.hypot(now[0]! - bird[0]!, now[2]! - bird[2]!));
          await shot(page, dir, `b-post-orb-${i}`);
        }
        console.log(`chickadee moved ${fled.toFixed(2)} m after the orb (guiding: it should hold its perch); orb hit ${JSON.stringify(await page.evaluate(() => window.__sage!.lastOrbHit()))} bird at ${bird.map((v) => v.toFixed(1)).join(',')}`);
      }
    }
  }
  const errors = log.filter((l) => l.startsWith('[pageerror]') || (l.startsWith('[error]') && !l.includes('404')));
  if (errors.length) console.log(errors.slice(0, 8).join('\n'));
  console.log(`stills in artifacts/polish (${label})`);
} finally {
  await browser.close();
}
