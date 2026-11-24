/**
 * Plays the story end to end in a real browser and asserts each beat (CODING_GUIDELINES §6). Chapter 1 so far.
 * Runs with the AI off, so it also proves the fallback path. Screenshots go to artifacts/playthrough/.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { CART_STAND, CLOSING_SPOTS, DONATION_BOX, ORIGIN, RETURNS } from '../engine/interiors/layout';
import { CLOSING_PROMPTS } from '../content/bookstore';
import { CLOSING_TASKS } from '../game/story/state';
import { ANIMALS_WANDERED, CLUES, creekX, DEN_LEDGE, NOTE_PAGE_SPOTS, SITES, SPOTS } from '../engine/world/valley/layout';
import { MEADOW_HUNT } from '../content/meadow';
import { standOff, type WanderedAnimal } from './lib/hunt';
import { DARK_CLUES, DEN_ZONE, JARS_TO_OPEN } from '../game/keeperTrail';
import { GROVE_RIDDLES, RIDDLE_TEXT, RIVER_VERSE } from '../content/trials';
import { GROVE_ANSWERS, OBJECT_NAMES } from '../game/groveObjects';
import type { GroveObjectKind } from '../engine/fx/GroveObjects';
import { OBJECTIVES } from '../content/objectives';
import { joySearch, joyStand, WATERS_EDGE } from '../game/arrival';
import type { ArrivalJoy } from '../game/story/state';
import { WANDER_TEXT } from '../content/wander';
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
/** the powers the story has given her (DECISIONS E20), checked at each trial */
const expectPowers = async (label: string, want: { listen: boolean; orb: boolean; levitate: boolean }) => {
  const powers = (await story())?.powers;
  if (JSON.stringify(powers) !== JSON.stringify(want)) throw new Error(`${label}: wanted powers ${JSON.stringify(want)}, story has ${JSON.stringify(powers)}`);
  const usable = await page.evaluate(() => window.__sage!.powers());
  if (JSON.stringify(usable) !== JSON.stringify(want)) throw new Error(`${label}: the engine lets her use ${JSON.stringify(usable)}`);
  console.log(`ok  ${label}`);
};
const open = async (query: string) => {
  await page.goto(`${BASE_URL}/?debug=1&test=1&story=1&hud=0&ai=off&${query}`);
  await page.waitForFunction(() => (window.__sage?.stats().frames ?? 0) > 60 && !!window.__story, undefined, { timeout: 90_000 });
};

try {
  await open('new=1');
  await expectStory('a new story starts in the bookstore', { chapter: 'bookstore' });
  await page.waitForTimeout(800);
  await shot('0a-bookstore');
  const pressAt = async (x: number, z: number, yaw: number, prompt: string) => {
    await page.evaluate(([px, pz, py]) => window.__sage!.place(px, pz, py), [ORIGIN.x + x, ORIGIN.z + z, yaw] as const);
    await page.getByText(prompt).waitFor({ timeout: 8000 });
    await page.keyboard.press('e');
  };
  for (const [i, r] of RETURNS.entries()) {
    await pressAt(CART_STAND.x, CART_STAND.z, 0, `Pick up ${r.title}`);
    await page.waitForFunction((n) => window.__story?.().bookInHand === n, i, { timeout: 5000 });
    await pressAt(r.stand.x, r.stand.z, 0, `Shelve ${r.title}`);
    await page.waitForFunction((n) => window.__story?.().booksShelved.length === n, i + 1, { timeout: 5000 });
  }
  console.log('ok  three returned books carried and shelved');
  // the order a player chose on the live site: sign, then the switch by the door, then the lamp at the back
  for (const task of ['sign', 'lights', 'readingLamp'] as const satisfies readonly (typeof CLOSING_TASKS)[number][]) {
    await pressAt(CLOSING_SPOTS[task].stand.x, CLOSING_SPOTS[task].stand.z, 0, CLOSING_PROMPTS[task]);
    await page.waitForFunction((t) => window.__story?.().closing.includes(t), task, { timeout: 5000 });
  }
  console.log('ok  the shop closed up in any order: sign, lights, reading lamp');
  await page.waitForTimeout(6500);
  // from inside the shop (the north side), not only from the door
  await page.evaluate(([x, z]) => window.__sage!.place(x, z, Math.PI), [ORIGIN.x + DONATION_BOX.x, ORIGIN.z + DONATION_BOX.z - 0.75] as const);
  await page.getByText('Look in the donation box').waitFor({ timeout: 8000 });
  await shot('0b-donation-box');
  await page.keyboard.press('e');
  await expectStory('finding Granny\'s book begins the forest', { chapter: 'river', riverBeat: 'arriving', outfit: 'forest' });
  // the films play here; the run skips each one (their own playback is checked from the Films menu)
  for (let film = 0; film < 6; film++) {
    const skip = page.getByRole('button', { name: 'Skip' });
    // the first film comes up after the fade to black; the next ones follow at once
    if (!(await skip.waitFor({ timeout: film === 0 ? 25_000 : 2500 }).then(() => true, () => false))) break;
    await skip.click();
    await page.waitForTimeout(400);
  }
  await page.waitForFunction(() => window.__sage?.shotActive() === true, undefined, { timeout: 15_000 });
  await page.waitForFunction(() => window.__sage?.shotActive() === false, undefined, { timeout: 30_000 });
  console.log('ok  the arrival shot plays and hands over');
  await page.waitForTimeout(1500);
  await shot('1-arriving');
  await expectPowers('she arrives with no powers', { listen: false, orb: false, levitate: false });
  if (await page.evaluate(() => window.__sage!.castOrb())) throw new Error('an orb was cast before the grove gave it');

  // the arrival (E18): the forest stays beautiful until she is at the water, and its small joys are hers to take or leave
  const bankX = creekX(SITES.riverBend.z) + 3.4;
  /** an authored moment (letterbox, controls held) has run its course */
  const momentOver = async (label: string) => {
    await page.waitForFunction(() => window.__sage?.letterboxed() === true, undefined, { timeout: 20_000 }).catch(() => { throw new Error(`${label}: no authored moment began`); });
    await page.waitForFunction(() => window.__sage?.letterboxed() === false, undefined, { timeout: 30_000 });
    console.log(`ok  ${label}`);
  };
  const joyAt = async (joy: ArrivalJoy) => {
    const search = joySearch(joy);
    const plant = await page.evaluate(([kind, spot, reach]) => window.__sage!.plantNear(kind, spot, reach), [search.plant, search.spot, search.reach] as const);
    if (!plant) throw new Error(`the valley has no ${search.plant} for the ${joy} joy`);
    const stand = joyStand(joy, plant);
    await page.evaluate(([x, z]) => window.__sage!.place(x, z, 0), [stand.x, stand.z] as const);
  };
  await page.evaluate(([x, z]) => window.__sage!.place(x + 9, z + 4, -1.2), [bankX, SITES.riverBend.z] as const);
  await page.waitForTimeout(2000);
  await expectStory('near the bend but not at the water, the forest is still beautiful', { riverBeat: 'arriving' });
  await joyAt('bloom');
  await page.getByText(OBJECTIVES.pickBloom).waitFor({ timeout: 8000 });
  await page.keyboard.press('e');
  await page.waitForFunction(() => window.__story?.().joys.join() === 'bloom', undefined, { timeout: 5000 });
  await page.waitForTimeout(800);
  if (await page.getByText(OBJECTIVES.pickBloom).isVisible().catch(() => false)) throw new Error('the bloom is offered twice');
  await shot('1b-bloom-picked');
  console.log('ok  a bloom picked by the trail, once');
  // a reload in the middle of the arrival: still beautiful, the bloom still hers, the other joy still there
  await open('');
  await expectStory('a reload mid-arrival keeps the beautiful forest and the joy she found', { chapter: 'river', riverBeat: 'arriving' });
  if ((await story())?.joys.join() !== 'bloom') throw new Error('the bloom was lost on reload');
  await joyAt('bloom');
  await page.waitForTimeout(900);
  if (await page.getByText(OBJECTIVES.pickBloom).isVisible().catch(() => false)) throw new Error('the bloom is offered again after a reload');
  await joyAt('canopy');
  await page.getByText(OBJECTIVES.lookUp).waitFor({ timeout: 8000 });
  await page.keyboard.press('e');
  await page.waitForFunction(() => window.__story?.().joys.join() === 'bloom,canopy', undefined, { timeout: 5000 });
  await momentOver('she looks up into the trees and the camera comes back');
  await page.evaluate(([x, z]) => window.__sage!.place(x, z, -1.2), [WATERS_EDGE.x, WATERS_EDGE.z] as const);
  await expectStory('the illusion breaks at the water\'s edge', { riverBeat: 'hollowRevealed' });
  await page.waitForTimeout(3000);
  await shot('2a-reveal');
  await momentOver('the reveal holds her and gives her back');
  if (!(await page.evaluate(() => window.__sage!.wordStones()))) throw new Error('the word-stones are not laid after the reveal');
  await page.waitForTimeout(1200);
  await shot('2-hollow-revealed');

  // the first trial, in the world: five word-stones carried from the bank to the stepping stones, in the verse's order
  await page.evaluate(([x, z]) => window.__sage!.place(x, z, -1.57), [bankX, SITES.riverBend.z] as const);
  await page.waitForTimeout(600);
  if (await page.getByText('Kneel by the water').isVisible().catch(() => false)) throw new Error('the bank offers the journal before the verse is whole');
  console.log('ok  the water is not offered until the river has its words');
  const carry = async (stone: number, still?: string) => {
    const word = RIVER_VERSE.answers[stone]!;
    const { stones: lying, stand: STEPPING_STAND } = (await page.evaluate(() => window.__sage!.wordStones()))!;
    await page.evaluate(([x, z]) => window.__sage!.place(x + 0.9, z + 0.6, -1.2), [lying[stone]!.x, lying[stone]!.z] as const);
    await page.getByText(OBJECTIVES.liftStone(word)).waitFor({ timeout: 8000 });
    await page.keyboard.press('e');
    await page.waitForFunction((n) => window.__story?.().stoneInHand === n, stone, { timeout: 5000 });
    await page.evaluate(([x, z]) => window.__sage!.place(x, z, -1.57), [STEPPING_STAND.x, STEPPING_STAND.z] as const);
    await page.getByText(OBJECTIVES.setStone(word)).waitFor({ timeout: 8000 });
    if (still) {
      await page.waitForTimeout(900);
      await shot(still);
    }
    await page.keyboard.press('e');
    await page.waitForFunction((n) => window.__story?.().stonesPlaced.includes(n) && window.__story?.().stoneInHand === null, stone, { timeout: 5000 });
  };
  await carry(0, '2b-stone-carried');
  // a word out of the verse's order is refused and stays in her hands
  {
    const { stones: lying, stand: STEPPING_STAND } = (await page.evaluate(() => window.__sage!.wordStones()))!;
    await page.evaluate(([x, z]) => window.__sage!.place(x + 0.9, z + 0.6, -1.2), [lying[3]!.x, lying[3]!.z] as const);
    await page.getByText(OBJECTIVES.liftStone(RIVER_VERSE.answers[3])).waitFor({ timeout: 8000 });
    await page.keyboard.press('e');
    await page.waitForFunction(() => window.__story?.().stoneInHand === 3, undefined, { timeout: 5000 });
    await page.evaluate(([x, z]) => window.__sage!.place(x, z, -1.57), [STEPPING_STAND.x, STEPPING_STAND.z] as const);
    await page.getByText(OBJECTIVES.setStone(RIVER_VERSE.answers[3])).waitFor({ timeout: 8000 });
    await page.keyboard.press('e');
    await page.getByText(OBJECTIVES.notYetStone(RIVER_VERSE.answers[3])).waitFor({ timeout: 5000 });
    const after = await story();
    if (after?.stoneInHand !== 3 || after.stonesPlaced.join() !== '0') throw new Error(`a word out of order was not refused: ${JSON.stringify(after?.stonesPlaced)}`);
    await shot('2b2-word-refused');
    console.log('ok  a word out of the verse\'s order is refused and stays in her hands');
  }
  // lifting the right one puts the refused one back on the bank
  await carry(1);
  // a stone lifted and not yet set, then a reload: the two set stones stay set and the third is back on the bank
  const third = await page.evaluate(() => window.__sage!.wordStones()!.stones[4]!);
  await page.evaluate(([x, z]) => window.__sage!.place(x + 0.9, z + 0.6, -1.2), [third.x, third.z] as const);
  await page.getByText(OBJECTIVES.liftStone(RIVER_VERSE.answers[4])).waitFor({ timeout: 8000 });
  await page.keyboard.press('e');
  await page.waitForFunction(() => window.__story?.().stoneInHand === 4, undefined, { timeout: 5000 });
  await open('spot=meadow');
  await page.waitForFunction(() => { const s = window.__story?.(); return !!s && s.riverBeat === 'hollowRevealed' && s.stonesPlaced.join() === '0,1' && s.stoneInHand === null && !s.verseMended; }, undefined, { timeout: 10_000 });
  if ((await page.evaluate(() => window.__sage!.wordStones()?.stones.length)) !== 5) throw new Error('the stones are not laid out after a reload');
  console.log('ok  a reload mid-mission keeps the set stones and puts the carried one back');
  for (const stone of [2, 3, 4]) await carry(stone);
  await page.waitForTimeout(2500);
  await shot('2c-verse-whole');
  await expectStory('five word-stones set on the stepping stones mend the verse', { verseMended: true }, 20_000);
  await page.waitForFunction(() => window.__sage?.shotActive() === false, undefined, { timeout: 10_000 });
  await page.evaluate(([x, z]) => window.__sage!.place(x, z, -1.57), [bankX, SITES.riverBend.z] as const);
  await page.getByText('Kneel by the water').waitFor({ timeout: 8000 });
  console.log('ok  the bank shows its prompt once the verse is whole');
  await page.keyboard.press('e');
  await page.getByRole('dialog', { name: "Sage's journal" }).waitFor({ timeout: 8000 });
  await expectStory('the journal opens once the verse is mended', { riverBeat: 'offering' });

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
  await expectStory('the river heals and she walks on in her own clothes', { chapter: 'grove', outfit: 'forest' }, 40_000);
  await page.waitForTimeout(3200);
  await shot('5-grove-opens');
  await momentOver('the grove opens as a moment and control comes back');
  await page.waitForTimeout(800);
  await shot('5-transformed');
  await expectPowers('the river trial gives Listen, and only Listen', { listen: true, orb: false, levitate: false });
  if (await page.evaluate(() => window.__sage!.castOrb())) throw new Error('an orb was cast in the grove before its trial');
  // Listen shows the trace under a thing on the grove floor when she is near it, and only while she listens
  const groveTrace = (await page.evaluate(() => window.__sage!.traces())).find((t) => t.id === 'grove-stone');
  if (!groveTrace) throw new Error('the river stone on the grove floor has no Listen trace');
  await page.evaluate(([x, z]) => window.__sage!.place(x + 2.5, z + 1.5, 0.8), [groveTrace.x, groveTrace.z] as const);
  await page.waitForTimeout(600);
  if (await page.evaluate(() => window.__sage!.traces().some((t) => t.revealed))) throw new Error('a trace shows without Listen');
  await page.keyboard.down('q');
  await page.waitForFunction(() => window.__sage!.traces().some((t) => t.id === 'grove-stone' && t.revealed), undefined, { timeout: 3000 }).catch(() => {
    throw new Error('holding Q does not reveal the trace beside her');
  });
  await shot('5a-listen');
  await page.keyboard.up('q');
  await page.waitForFunction(() => !window.__sage!.traces().some((t) => t.revealed), undefined, { timeout: 3000 });
  console.log('ok  holding Q reveals the trace beside her, and letting go hides it');

  const kept = await story();
  if (kept?.memories.length !== 1 || kept.memories[0]!.text !== 'The creek behind the house, loud after rain.') throw new Error(`memory not kept once: ${JSON.stringify(kept?.memories)}`);
  console.log(`ok  one memory kept, forest replied: "${kept.memories[0]!.reply}"`);

  // Chapter 2: five glass trees, each asking its riddle; she answers with a thing from the grove's floor
  if ((await page.getByRole('dialog').count()) > 0) throw new Error('a card is on screen in the grove');
  const fetchThing = async (kind: GroveObjectKind) => {
    const at = (await page.evaluate(() => window.__sage!.groveObjects())).lying.find((o) => o.kind === kind);
    if (!at) throw new Error(`the ${kind} is not lying in the grove`);
    await page.evaluate(([x, z]) => window.__sage!.place(x + 0.6, z + 0.6, 0.8), [at.x, at.z] as const);
    await page.getByText(OBJECTIVES.liftObject(OBJECT_NAMES[kind])).waitFor({ timeout: 8000 });
    await page.keyboard.press('e');
    await page.waitForFunction((k) => window.__sage!.groveObjects().held === k, kind, { timeout: 5000 });
  };
  const toTree = async (spot: { x: number; z: number }, prompt: string) => {
    await page.evaluate(([x, z]) => window.__sage!.place(x + 1.2, z + 1.2, 0.8), [spot.x, spot.z] as const);
    await page.getByText(prompt).waitFor({ timeout: 8000 });
  };
  for (const [i, spot] of NOTE_PAGE_SPOTS.entries()) {
    if (i === 0) {
      // the tree asks its riddle as she comes near, in the world: no card
      await toTree(spot, OBJECTIVES.listenTree);
      await page.getByText(GROVE_RIDDLES[0]!.ask, { exact: false }).waitFor({ timeout: 5000 });
      await page.waitForTimeout(600);
      await shot('5b-grove-riddle-in-world');
      // a wrong thing is gently refused and stays in her hand
      await fetchThing('feather');
      await toTree(spot, OBJECTIVES.offerObject(OBJECT_NAMES.feather));
      await page.keyboard.press('e');
      await page.getByText(RIDDLE_TEXT.wrong).waitFor({ timeout: 5000 });
      if ((await page.evaluate(() => window.__sage!.groveObjects().held)) !== 'feather' || (await story())?.pagesFound.length) throw new Error('the tree took a wrong answer');
      await shot('5b2-grove-refused');
      console.log('ok  a glass tree refuses the wrong thing and she keeps it');
    }
    const answer = GROVE_ANSWERS[i]!;
    await fetchThing(answer);
    await toTree(spot, OBJECTIVES.offerObject(OBJECT_NAMES[answer]));
    await page.keyboard.press('e');
    await page.getByRole('dialog', { name: "A page of Granny's note" }).waitFor({ timeout: 6000 });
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
  await page.waitForTimeout(1800);
  await shot('5e-meadow-opens');
  await momentOver('the meadow opens as a moment and control comes back');
  await page.waitForTimeout(800);
  await shot('5e-grove-healed');
  await expectPowers('the grove trial gives the ember orb', { listen: true, orb: true, levitate: false });
  if (!(await page.evaluate(() => window.__sage!.castOrb()))) throw new Error('the orb would not cast once given');
  await page.waitForFunction(() => window.__sage!.lastOrbHit() !== null, undefined, { timeout: 4000 }).catch(() => {
    throw new Error('the orb landed on nothing');
  });
  console.log(`ok  an orb lands on ${(await page.evaluate(() => window.__sage!.lastOrbHit()))?.target}`);

  // Chapter 3: the animals' voices, sent home on ember orbs (SCOPE_PLAN §4). One caught by hand, one refused by hand,
  // one wrong orb, then the chain.
  const standBy = async (animal: WanderedAnimal, prompt: string) => {
    const s = ANIMALS_WANDERED[animal];
    const off = standOff(animal);
    // half way in from where she would send a voice: inside its zone, on the open side of it
    await page.evaluate(([x, z]) => window.__sage!.place(x, z, 0.8), [(s.x + off.x) / 2, (s.z + off.z) / 2] as const);
    await page.getByText(prompt).waitFor({ timeout: 8000 });
    await page.keyboard.press('e');
    await page.waitForTimeout(1500);
  };
  /** she stands a few steps off and sends the voice in her hands at an animal on an orb */
  const sendTo = async (animal: WanderedAnimal) => {
    const s = ANIMALS_WANDERED[animal];
    const from = standOff(animal);
    await page.evaluate(([x, z]) => window.__sage!.place(x, z, 0), [from.x, from.z] as const);
    await page.waitForTimeout(700);
    const cast = await page.evaluate(([x, z]) => window.__sage!.castOrbToward(x, window.__sage!.groundAt(x, z) + 0.8, z), [s.x, s.z] as const);
    if (!cast) throw new Error(`no orb would go to the ${animal}`);
    await page.waitForFunction((a) => window.__sage!.lastOrbHit()?.id === a, animal, { timeout: 4000 }).catch(async () => {
      throw new Error(`the orb sent to the ${animal} landed on ${JSON.stringify(await page.evaluate(() => window.__sage!.lastOrbHit()))}`);
    });
    await page.waitForTimeout(1800);
  };
  await standBy('deer', 'Catch the wandering voice');
  await page.getByText('Carrying a croaking voice').waitFor({ timeout: 4000 });
  await page.getByText(MEADOW_HUNT.where.frog).waitFor({ timeout: 4000 });
  console.log('ok  E at the deer catches its wandering voice (the croak), and she is told where the frog went');
  await shot('6a-meadow-carrying');
  await standBy('frog', 'Listen to the frog');
  const byHand = (await story())?.voices;
  if (byHand?.carried !== 'frog' || byHand.holding.frog === 'frog') throw new Error(`the voice went home by hand: ${JSON.stringify(byHand)}`);
  console.log('ok  the meadow cannot be finished by hand: E at the frog keeps the voice in her hands');
  await sendTo('raven');
  const missed = (await story())?.voices;
  if (missed?.carried !== 'frog' || missed.misses !== 1) throw new Error(`a wrong orb lost the voice: ${JSON.stringify(missed)}`);
  console.log('ok  an orb to the raven confuses it and the croak comes back to her');
  for (const a of ['frog', 'raven', 'hummingbird', 'deer'] as const) {
    await sendTo(a);
    await page.waitForFunction((n) => window.__story?.().voices?.holding[n] === n || window.__story?.().chapter !== 'meadow', a, { timeout: 6000 });
  }
  console.log('ok  four voices sent home on ember orbs');
  await expectStory('every animal has its voice and the keeper chapter begins', { chapter: 'keeper' }, 30_000);
  await page.waitForTimeout(6000);
  await shot('6c-transforming');
  await expectStory('three trials passed: the forest changes her', { chapter: 'keeper', outfit: 'fairy' }, 40_000);
  await momentOver('the rest of the valley opens as a moment and control comes back');
  await shot('6b-meadow-healed');
  await expectPowers('the transformation gives levitation', { listen: true, orb: true, levitate: true });

  // Chapter 4: night, the trail that only Listen shows, the dark stretches, the ledge, the den
  await page.waitForTimeout(15_000);
  await shot('7a-night-lantern');
  const c0 = CLUES[0]!;
  await page.evaluate(([x, z, yaw]) => window.__sage!.place(x + 1, z + 1, yaw), [c0.x, c0.z, Math.PI - c0.yaw] as const);
  await page.waitForTimeout(2500);
  if ((await story())?.clues !== 0) throw new Error('a sign of his passing counted without Listen');
  if ((await page.evaluate(() => window.__sage!.traces())).some((t) => t.revealed)) throw new Error('his tracks glow without Listen');
  console.log('ok  the keeper\'s signs stay hidden until she listens');
  await page.evaluate(() => window.__sage!.listen(true));
  for (const [i, clue] of CLUES.entries()) {
    await page.evaluate(([x, z, yaw]) => window.__sage!.place(x + 1, z + 1, yaw), [clue.x, clue.z, Math.PI - clue.yaw] as const);
    if (DARK_CLUES.includes(i)) {
      await page.waitForTimeout(2000);
      if ((await story())?.clues !== i) throw new Error(`the sign in the dark (${i}) counted before it was lit`);
      await page.evaluate(([x, z]) => window.__sage!.castOrbToward(x, window.__sage!.groundAt(x, z), z), [clue.x, clue.z] as const);
    }
    await page.waitForFunction((n) => window.__story?.().clues === n, i + 1, { timeout: 20_000 });
    if (i === 3) await shot('7b-tracks');
  }
  await page.evaluate(() => window.__sage!.listen(false));
  console.log(`ok  seven signs read with Listen, the dark ones (${DARK_CLUES.join(', ')}) only once an orb lit them`);
  await expectStory('seven signs lead to the den', { keeperBeat: 'atDen' });
  // the den is up on its ledge: walking will not get her there; rising will
  const top = await page.evaluate(() => window.__sage!.ledgeTop());
  const front = { x: DEN_LEDGE.x - 1, z: DEN_LEDGE.z + DEN_LEDGE.halfZ + 2.5 };
  await page.evaluate(([x, z]) => window.__sage!.place(x, z, 0), [front.x, front.z] as const);
  await page.evaluate(() => window.__sage!.walk(2.5, { moveY: 1, jump: true }));
  await page.waitForTimeout(3000);
  if ((await page.evaluate(() => window.__sage!.state().position[1]))! > top - 1) throw new Error('she walked or hopped up onto the ledge');
  console.log('ok  the ledge is too high to walk or hop up');
  await page.evaluate(() => window.__sage!.walk(0.3, { jump: true, jumpHeld: true }));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__sage!.walk(2.2, { jumpHeld: true }));
  await page.waitForTimeout(2200);
  await page.evaluate(() => window.__sage!.walk(2.5, { moveY: 1, jumpHeld: true }));
  await page.waitForFunction((t) => window.__sage!.state().position[1]! > t - 0.3 && window.__sage!.state().movement === 'grounded', top, { timeout: 8000 }).catch(async () => {
    throw new Error(`she did not rise onto the ledge: ${JSON.stringify(await page.evaluate(() => window.__sage!.state()))}`);
  });
  console.log('ok  she levitates up onto the den\'s ledge');
  // let the walk that carried her up run out, or it carries her on through the keeper's zone after she is placed in it
  await page.waitForTimeout(2600);
  await page.evaluate(([x, z]) => window.__sage!.place(x, z, 0.5), [DEN_ZONE.x, DEN_ZONE.z] as const);
  await page.getByText('Sit with the keeper').waitFor({ timeout: 8000 });
  await page.waitForTimeout(1500);
  await shot('7c-den');
  await page.keyboard.press('e');
  await page.getByRole('dialog', { name: "Sage's journal" }).waitFor({ timeout: 5000 });
  if (await page.getByRole('button', { name: 'Offer this memory' }).isEnabled()) throw new Error('the den accepts an empty memory');
  console.log('ok  the den journal will not take an empty page');
  await page.getByLabel('Your memory').fill('My aunt, who forgot my name and still saved me a seat.');
  await page.getByRole('button', { name: 'Offer this memory' }).click();
  await expectStory('offering at the den starts the release', { keeperBeat: 'releasing' });
  await page.waitForTimeout(12_000);
  if ((await story())?.chapter !== 'keeper') throw new Error('the memories left before she broke a jar');
  console.log('ok  the memories stay in their jars until she breaks them open');
  for (let i = 0; i < JARS_TO_OPEN; i++) {
    const left = await page.evaluate(() => window.__sage!.jars());
    const jar = left.sort((a, b) => b.z - a.z)[i % 3]!;
    await page.evaluate(([x, y, z]) => window.__sage!.castOrbToward(x, y, z), [jar.x, jar.y, jar.z] as const);
    await page.waitForFunction((n) => window.__sage!.jars().length < n, left.length, { timeout: 4000 }).catch(async () => {
      throw new Error(`the orb at jar ${i} landed on ${JSON.stringify(await page.evaluate(() => window.__sage!.lastOrbHit()))}`);
    });
    if (i === 2) await shot('7d-jars-breaking');
    await page.waitForTimeout(700);
  }
  console.log(`ok  ${JARS_TO_OPEN} jars broken open with orbs`);
  await page.waitForTimeout(8000);
  await shot('7e-release');
  await expectStory('the memories are free and dawn comes', { chapter: 'dawn' }, 40_000);

  await open('spot=meadow');
  await expectStory('a reload resumes at dawn', { chapter: 'dawn', outfit: 'fairy' });
  await page.evaluate(([x, z, yaw]) => window.__sage!.place(x, z, yaw), [SPOTS.falls!.x, SPOTS.falls!.z, SPOTS.falls!.yaw] as const);
  await page.getByRole('dialog', { name: 'The ending' }).waitFor({ timeout: 12_000 });
  await page.waitForTimeout(2500);
  await shot('8a-granny');
  for (const name of ['8b-hidden-memory', '8c-dedication', '8d-credits']) {
    await page.keyboard.press('Space');
    await page.waitForTimeout(1800);
    await shot(name);
  }
  // from the credits she keeps wandering (DECISIONS E23)
  await page.getByRole('button', { name: WANDER_TEXT.keepWandering }).click();
  await expectStory('Granny has spoken and the story ends', { chapter: 'end', blessed: true });
  await page.waitForFunction(() => window.__story!().wander.wandering && window.__sage!.finds().length === 40, undefined, { timeout: 20_000 });
  console.log('ok  "Keep wandering" begins free roam with all forty hidden');
  const memories = (await story())?.memories ?? [];
  if (memories.length !== 2) throw new Error('expected exactly two kept memories');
  console.log('ok  two memories kept: river and den');
  // with the AI off the den speaks the fallback, which must still carry her river words
  const denReply = memories.find((m) => m.site === 'den')?.reply ?? '';
  if (!denReply.includes('the creek behind the house')) throw new Error(`the den did not echo the river memory: "${denReply}"`);
  console.log(`ok  the den echoes her river words: "${denReply}"`);

  await expectPowers('free roam has every power', { listen: true, orb: true, levitate: true });
  if ((await page.evaluate(() => window.__sage!.state().mistFront)) !== null) throw new Error('free roam still has a mist wall');
  // one mushroom and one stone on the ground, found and counted
  const finds = await page.evaluate(() => window.__sage!.finds());
  for (const [id, prompt] of [['mushroom-0', WANDER_TEXT.pickMushroom], ['stone-0', WANDER_TEXT.pickStone]] as const) {
    const f = finds.find((g) => g.id === id)!;
    await page.evaluate(([x, z]) => window.__sage!.place(x!, z!, 0), [f.x, f.z]);
    await page.getByText(prompt).waitFor({ timeout: 8000 });
    await page.keyboard.press('e');
    // the key is read on the next frame: let it count before she is moved on
    await page.waitForFunction((which) => window.__story!().wander[which].length === 1, id.startsWith('mushroom') ? ('mushrooms' as const) : ('stones' as const), { timeout: 5000 });
  }
  await page.waitForFunction(() => window.__story!().wander.mushrooms.join() === '0' && window.__story!().wander.stones.join() === '0', undefined, { timeout: 5000 });
  console.log('ok  a mushroom and a stone are found and counted');
  await shot('9-wandering');

  await open('spot=meadow');
  await expectStory('a reload after the ending stays ended', { chapter: 'end', outfit: 'fairy' });
  const roam = (await story())?.wander;
  if (!roam?.wandering || roam.mushrooms.join() !== '0' || roam.stones.join() !== '0') throw new Error(`the finds did not survive a reload: ${JSON.stringify(roam)}`);
  await page.waitForFunction(() => window.__sage!.finds().length === 38, undefined, { timeout: 15_000 }).catch(() => {
    throw new Error('free roam did not resume with what she found gone from the valley');
  });
  console.log('ok  the counts survive a reload, and free roam resumes');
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
