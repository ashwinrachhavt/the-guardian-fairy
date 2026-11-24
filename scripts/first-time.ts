/**
 * Plays the valley the way a first-time player would with guidance on: no teleports. Sage walks to wherever the
 * waypoint points, presses E when a prompt appears, and answers each page the game opens. At the river she sets the
 * words wherever she is led (the river refuses words out of order and then lights the right one); in the grove she
 * hears each tree's riddle, thinks of its answer and fetches it from the floor. It reports how long each chapter took
 * on foot and stops with the place and the story state if she makes no progress.
 *
 *   BASE_URL=http://localhost:3123 pnpm tsx scripts/first-time.ts
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { CLUES, DEN, DEN_LEDGE, ANIMALS_WANDERED, TRAIL } from '../engine/world/valley/layout';
import { voiceOrigin } from '../game/meadowVoices';
import { initialVoices, type Animal } from '../game/puzzle/voices';
import { GROVE_RIDDLES, RIVER_VERSE } from '../content/trials';
import { GROVE_ANSWERS, OBJECT_NAMES } from '../game/groveObjects';
import { initialState, SAVE_VERSION, type StoryState } from '../game/story/state';
import { BASE_URL, launch, ROOT } from './lib/browser';

const dir = join(ROOT, 'artifacts', 'first-time');
mkdirSync(dir, { recursive: true });
const { browser, newPage, console: log } = await launch();
const page = await newPage();
const story = () => page.evaluate(() => window.__story?.()) as Promise<StoryState | undefined>;
const here = () => page.evaluate(() => window.__sage!.state().position.map((v) => Math.round(v * 10) / 10) as number[]);
const visible = (text: string) => page.getByText(text, { exact: false }).first().isVisible().catch(() => false);
const started = Date.now();
const clock = () => `${((Date.now() - started) / 1000).toFixed(0)} s`;

/** how many times in a row something has held her on the way to the same place */
let held = 0;
/** the grove: the last riddle she heard (by page) */
let riddle: number | null = null;
/** what she has come to pick up, as its prompt names it (null: anything) */
let wanted: string | null = null;

/** walk toward a point for a while; true when she got within reach of it */
async function walkToward(x: number, z: number, seconds: number, reach = 1.6): Promise<boolean> {
  void page.evaluate(([px, pz]) => void window.__sage!.walkTo(px, pz), [x, z] as const);
  const until = Date.now() + seconds * 1000;
  let last = await here();
  let still = 0;
  while (Date.now() < until) {
    await page.waitForTimeout(500);
    const now = await here();
    if (Math.hypot(now[0]! - x, now[2]! - z) < reach) {
      held = 0;
      return true;
    }
    still = Math.hypot(now[0]! - last[0]!, now[2]! - last[2]!) < 0.15 ? still + 1 : 0;
    last = now;
    // held by a rock or a trunk: step aside as a person would, then carry on. A boulder takes more than a step:
    // she goes further round each time, tries the other side after two goes, and hops in case it can be climbed
    if (still >= 4) {
      // unless what stopped her is the thing she came for: the prompt is up, so she presses E
      if (await page.locator('kbd', { hasText: 'E' }).first().isVisible().catch(() => false)) return false;
      held++;
      const seconds = Math.min(1.2 + held * 0.7, 4.5);
      await page.evaluate(([side, t, hop]) => window.__sage!.walk(t, { moveX: side, moveY: 0.3, jump: hop === 1 }), [Math.floor((held - 1) / 2) % 2 ? -1 : 1, seconds, held % 2] as const);
      await page.waitForTimeout(seconds * 1000 + 100);
      void page.evaluate(([px, pz]) => void window.__sage!.walkTo(px, pz), [x, z] as const);
      still = 0;
    }
  }
  return false;
}

/** she listens by where a voice floated and reads which animal its thread runs toward */
async function readThread(voice: Animal): Promise<Animal | null> {
  await page.evaluate(() => window.__sage!.listen(true));
  await page.waitForTimeout(1600);
  const marks = (await page.evaluate(() => window.__sage!.traces())).filter((t) => t.revealed && t.id.startsWith(`thread-${voice}-`));
  await page.evaluate(() => window.__sage!.listen(false));
  if (marks.length < 2) return null;
  const from = ANIMALS_WANDERED[voiceOrigin(voice)];
  const far = marks.reduce((a, b) => (Math.hypot(b.x - from.x, b.z - from.z) > Math.hypot(a.x - from.x, a.z - from.z) ? b : a));
  const dir = Math.atan2(far.x - from.x, far.z - from.z);
  const others = (Object.keys(ANIMALS_WANDERED) as Animal[]).filter((a) => a !== voiceOrigin(voice));
  const turn = (a: Animal) => Math.abs(Math.atan2(Math.sin(Math.atan2(ANIMALS_WANDERED[a].x - from.x, ANIMALS_WANDERED[a].z - from.z) - dir), Math.cos(Math.atan2(ANIMALS_WANDERED[a].x - from.x, ANIMALS_WANDERED[a].z - from.z) - dir)));
  return others.sort((a, b) => turn(a) - turn(b))[0] ?? null;
}

/** she walks to a few steps from the animal and sends the voice in her hands to it on an orb */
async function sendVoiceTo(animal: Animal) {
  const at = ANIMALS_WANDERED[animal];
  const [x, , z] = await here();
  const d = Math.hypot(at.x - x!, at.z - z!);
  if (d > 6) await walkToward(at.x + ((x! - at.x) / d) * 4.5, at.z + ((z! - at.z) / d) * 4.5, 10, 1.2);
  await page.evaluate(([ax, az]) => window.__sage!.castOrbToward(ax, window.__sage!.groundAt(ax, az) + 0.8, az), [at.x, at.z] as const);
  await page.waitForTimeout(2200);
}

/** the den's ledge: she walks up to its face, then jumps and holds Space to rise, and floats on to the top */
async function rise(): Promise<boolean> {
  const top = await page.evaluate(() => window.__sage!.ledgeTop());
  const [x, y, z] = await here();
  if (y! > top - 0.5 || Math.hypot(x! - DEN_LEDGE.x, z! - DEN_LEDGE.z) > Math.max(DEN_LEDGE.halfX, DEN_LEDGE.halfZ) + 3) return false;
  // she walks at the den until the ledge's face stops her, which turns her and the camera to it
  await page.evaluate(([dx, dz]) => void window.__sage!.walkTo(dx, dz), [DEN.x, DEN.z] as const);
  await page.waitForTimeout(2500);
  await page.evaluate(() => window.__sage!.walk(0.3, { jump: true, jumpHeld: true }));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__sage!.walk(2.2, { jumpHeld: true }));
  await page.waitForTimeout(2200);
  await page.evaluate(() => window.__sage!.walk(3, { moveY: 1, jumpHeld: true }));
  await page.waitForTimeout(3200);
  const up = (await here())[1]! > top - 0.5;
  console.log(`${up ? 'ok ' : '...'} she rises to the den's ledge${up ? '' : ' (not yet)'}`);
  return true;
}

let listening = false;
/** the sign she was told lies in the dark, and when she last lit it */
let toldDark = -1;
let lastLight = 0;

try {
  // FROM=grove|meadow|keeper starts from a save at that chapter, to play the rest on its own
  const from = process.env.FROM;
  if (from === 'grove' || from === 'meadow' || from === 'keeper') {
    const passed = { ...initialState('forest'), saveVersion: SAVE_VERSION as typeof SAVE_VERSION, riverBeat: 'transformed' as const, verseMended: true, stonesPlaced: [0, 1, 2, 3, 4], memories: [{ site: 'river' as const, sense: null, text: 'The creek behind the house.', reply: 'The river keeps it.', at: new Date(0).toISOString() }] };
    const save: StoryState =
      from === 'grove'
        ? { ...passed, chapter: 'grove', powers: { listen: true, orb: false, levitate: false } }
        : from === 'meadow'
          ? { ...passed, chapter: 'meadow', pagesFound: [0, 1, 2, 3, 4], voices: initialVoices(), powers: { listen: true, orb: true, levitate: false } }
          : { ...passed, chapter: 'keeper', outfit: 'fairy', pagesFound: [0, 1, 2, 3, 4], voices: { holding: { deer: 'deer', frog: 'frog', raven: 'raven', hummingbird: 'hummingbird' }, carried: null, misses: 0 }, powers: { listen: true, orb: true, levitate: true } };
    await page.addInitScript((saved) => window.localStorage.setItem('sage.story', saved), JSON.stringify(save));
  }
  await page.goto(`${BASE_URL}/?debug=1&test=1&story=1&ai=off&start=forest${from ? '' : '&new=1'}`);
  await page.waitForFunction(() => (window.__sage?.stats().frames ?? 0) > 60 && !!window.__story, undefined, { timeout: 90_000 });
  let chapter = '';
  let arrived = false;
  let chapterStart = Date.now();
  let idle = 0;
  let before = JSON.stringify(await story());
  for (let step = 0; step < 400; step++) {
    const s = await story();
    if (!s) throw new Error('no story');
    if (s.chapter !== chapter) {
      if (chapter) console.log(`ok  ${chapter} finished on foot in ${((Date.now() - chapterStart) / 1000).toFixed(0)} s`);
      chapter = s.chapter;
      chapterStart = Date.now();
      await page.screenshot({ path: join(dir, `${step.toString().padStart(3, '0')}-${chapter}.png`) });
    }
    if (s.chapter === 'end') break;
    if (s.chapter === 'river' && s.riverBeat !== 'arriving' && !arrived) {
      arrived = true;
      console.log(`ok  the arrival took ${((Date.now() - chapterStart) / 1000).toFixed(0)} s on foot behind the chickadee, with ${s.joys.length} of its small joys found (${s.joys.join(', ') || 'none'})`);
      await page.screenshot({ path: join(dir, `${step.toString().padStart(3, '0')}-reveal.png`) });
    }

    // no card is ever a trial: the trials are in the world
    if (await page.getByRole('dialog', { name: 'A riddle' }).isVisible().catch(() => false)) throw new Error('a riddle card is on screen');
    // the grove: she listens for a tree's riddle (said in the world) and keeps it in mind
    if (s.chapter === 'grove') {
      for (const [p, r] of GROVE_RIDDLES.entries()) if (!s.pagesFound.includes(p) && (await visible(r.ask))) riddle = p;
      if (riddle !== null && s.pagesFound.includes(riddle)) riddle = null;
    }

    // whatever page the game has opened comes first
    if (await visible('Let Sage remember for me')) await page.getByRole('button', { name: 'Let Sage remember for me' }).click({ timeout: 3000 }).catch(() => {});
    else if (await page.getByLabel('Your memory').isVisible().catch(() => false)) {
      await page.getByLabel('Your memory').fill('She read to me long after she forgot my name.');
      await page.getByRole('button', { name: 'Offer this memory' }).click({ timeout: 3000 }).catch(() => {});
    } else if (await page.getByRole('dialog', { name: "A page of Granny's note" }).isVisible().catch(() => false)) {
      // she reads the page before she puts it away
      await page.waitForTimeout(1200);
      await page.keyboard.press('Space');
      await page.waitForTimeout(600);
    }
    else if (await page.getByRole('dialog', { name: 'The ending' }).isVisible().catch(() => false)) {
      await page.waitForTimeout(1500);
      await page.keyboard.press('Space');
    } else if (await page.evaluate(() => window.__sage!.letterboxed())) await page.waitForTimeout(1000);
    else {
      // the meadow is the one place the waypoint does not solve for her: she follows the prompts and the voices
      let target = await page.evaluate(() => window.__sage!.waypoint());
      // the arrival: she follows the chickadee, which shows her the small things on the way down to the water
      if (s.chapter === 'river' && s.riverBeat === 'arriving') {
        const bird = await page.evaluate(() => window.__sage!.state().chickadee);
        if (bird) target = { x: bird[0]!, z: bird[2]! };
      }
      // the river: she reads the verse and fetches the word for the gap where it breaks off
      wanted = null;
      if (s.chapter === 'river' && s.riverBeat === 'hollowRevealed' && !s.verseMended) {
        const next = [0, 1, 2, 3, 4].find((i) => !s.stonesPlaced.includes(i));
        const laid = await page.evaluate(() => window.__sage!.wordStones());
        if (next !== undefined && laid) {
          wanted = `“${RIVER_VERSE.answers[next]}”`;
          if (s.stoneInHand !== next) target = laid.stones[next]!;
        }
      }
      // the grove: once she has heard a riddle and holds nothing, she goes for its answer; holding it, she follows the
      // waypoint back to the tree
      if (s.chapter === 'grove' && riddle !== null) {
        const things = await page.evaluate(() => window.__sage!.groveObjects());
        const answer = things.lying.find((o) => o.kind === GROVE_ANSWERS[riddle!]);
        wanted = OBJECT_NAMES[GROVE_ANSWERS[riddle]!];
        if (things.held !== GROVE_ANSWERS[riddle] && answer) target = answer;
      }
      // the meadow: she catches the first wisp she sees by hand; holding a voice, she goes back to where it floated,
      // listens for its thread, and sends it on an orb to the animal the thread points at
      if (s.chapter === 'meadow' && s.voices) {
        const carried = s.voices.carried;
        if (carried === null) {
          const wisp = (Object.keys(ANIMALS_WANDERED) as Animal[]).find((a) => s.voices!.holding[a] !== null && s.voices!.holding[a] !== a);
          if (wisp) target = ANIMALS_WANDERED[wisp];
        } else {
          const from = ANIMALS_WANDERED[voiceOrigin(carried)];
          const [x, , z] = await here();
          if (Math.hypot(from.x - x!, from.z - z!) > 3) target = from;
          else {
            target = null;
            const home = await readThread(carried);
            if (home) await sendVoiceTo(home);
          }
        }
      }
      // the keeper: she follows the waypoint; told to listen, she listens from then on; in the dark she lights the way;
      // at the ledge she rises; at the jars she breaks them open
      if (s.chapter === 'keeper') {
        if (!listening && (await visible('Hold Q'))) {
          listening = true;
          console.log(`ok  told to listen for the trail after ${((Date.now() - chapterStart) / 1000).toFixed(0)} s in the chapter`);
          await page.evaluate(() => window.__sage!.listen(true));
        }
        // told it is too dark here, she sends an orb ahead to where the trail goes, and again while it stays dark
        if (s.keeperBeat === 'tracking' && (await visible('Too dark to see'))) toldDark = s.clues;
        const sign = CLUES[s.clues];
        const [hx, , hz] = await here();
        if (s.keeperBeat === 'tracking' && toldDark === s.clues && sign && Math.hypot(sign.x - hx!, sign.z - hz!) < 9 && Date.now() - lastLight > 12_000) {
          lastLight = Date.now();
          await page.evaluate(([x, z]) => window.__sage!.castOrbToward(x, window.__sage!.groundAt(x, z), z), [sign.x, sign.z] as const);
          console.log(`ok  she lights the dark stretch at sign ${s.clues} with an orb`);
        }
        if (s.keeperBeat === 'atDen' && target && (await rise())) target = null;
        if (s.keeperBeat === 'releasing') {
          target = null;
          const jars = await page.evaluate(() => window.__sage!.jars());
          const [x, , z] = await here();
          // a jar a few steps off, as a player aims: one at her feet is under the orb's arc
          const away = (j: { x: number; z: number }) => Math.abs(Math.hypot(j.x - x!, j.z - z!) - 3.5);
          const jar = jars.sort((a, b) => away(a) - away(b))[0];
          if (jar) await page.evaluate(([jx, jy, jz]) => window.__sage!.castOrbToward(jx, jy, jz), [jar.x, jar.y, jar.z] as const);
          await page.waitForTimeout(900);
          console.log(`ok  she sends an orb at a jar: ${JSON.stringify(await page.evaluate(() => window.__sage!.lastOrbHit()?.target))}, ${(await page.evaluate(() => window.__sage!.jars())).length} left`);
        }
      }
      if (target) {
        // far from it she keeps to the trail, as a person would; close to it she walks straight there
        const [x, , z] = await here();
        const far = Math.hypot(target.x - x!, target.z - z!) > 16;
        const ahead = TRAIL.filter(([, tz]) => (target.z < z! ? tz < z! - 3 && tz > target.z - 4 : tz > z! + 3 && tz < target.z + 4)).sort((a, b) => Math.abs(a[1] - z!) - Math.abs(b[1] - z!))[0];
        if (far && ahead) await walkToward(ahead[0], ahead[1], 6);
        else await walkToward(target.x, target.z, 6, s.chapter === 'meadow' ? 2.6 : 1.6);
      }
      else await page.waitForTimeout(1500);
      const handsFull = s.chapter === 'meadow' && s.voices?.carried !== null;
      if (!handsFull && (await page.locator('kbd', { hasText: 'E' }).first().isVisible().catch(() => false))) {
        // she only picks up what she came for: walking past another thing on the way is not a reason to take it
        const prompt = (await page.locator('p:has(kbd)').first().textContent().catch(() => '')) ?? '';
        if (!prompt.includes('Pick up') || !wanted || prompt.includes(wanted)) {
          await page.keyboard.press('e');
          await page.waitForTimeout(1200);
        }
      }
    }

    if (process.env.VERBOSE) console.log(`${clock()} ${s.chapter} ${JSON.stringify(await here())} pages ${s.pagesFound.join()} stones ${s.stonesPlaced.join()} hand ${s.stoneInHand} riddle ${riddle} way ${JSON.stringify(await page.evaluate(() => window.__sage!.waypoint()))} held ${(await page.evaluate(() => window.__sage!.groveObjects())).held} prompt ${(await page.locator('p:has(kbd)').allTextContents()).join('|')}`);
    const after = JSON.stringify(await story()) + JSON.stringify((await here()).map(Math.round));
    idle = after === before ? idle + 1 : 0;
    before = after;
    // the keeper's trail waits for her to be told to listen (about 45 s of the game's time), so she waits longer there
    if (idle >= (s.chapter === 'keeper' && !listening ? 140 : 45)) {
      await page.screenshot({ path: join(dir, 'stuck.png') });
      throw new Error(`stuck at ${clock()}: she is at ${JSON.stringify(await here())} and the story is ${JSON.stringify(await story())}`);
    }
  }
  const end = await story();
  if (end?.chapter !== 'end') throw new Error(`ran out of steps in ${end?.chapter} at ${clock()}: ${JSON.stringify(end)}`);
  console.log(`first-time walk finished in ${clock()}; screenshots in ${dir}`);
} finally {
  if (log.length) console.log(log.slice(0, 6).join('\n'));
  await browser.close();
}
