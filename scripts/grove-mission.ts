/**
 * Stills of the second trial in the world (DECISIONS E17) and of a book carried in the bookstore: the grove's five
 * things on the floor, a glass tree's riddle said in the world, a wrong thing refused, Sage carrying the right one to
 * its tree, the tree thawing as it gives up its page; then a returned book in her hand at a real book's size.
 * Needs a running server; writes to artifacts/missions/grove/ and artifacts/missions/book/.
 *
 *   BASE_URL=http://localhost:3123 pnpm tsx scripts/grove-mission.ts
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { OBJECTIVES } from '../content/objectives';
import { RETURNS, CART_STAND, ORIGIN } from '../engine/interiors/layout';
import { NOTE_PAGE_SPOTS, SITES } from '../engine/world/valley/layout';
import type { GroveObjectKind } from '../engine/fx/GroveObjects';
import { GROVE_ANSWERS, OBJECT_NAMES } from '../game/groveObjects';
import { initialState, SAVE_VERSION } from '../game/story/state';
import { launch, openGame, ROOT } from './lib/browser';

const groveDir = join(ROOT, 'artifacts', 'missions', 'grove');
const bookDir = join(ROOT, 'artifacts', 'missions', 'book');
mkdirSync(groveDir, { recursive: true });
mkdirSync(bookDir, { recursive: true });
const { browser, newPage, console: log } = await launch();
let page = await newPage();
const stand = (x: number, z: number, yaw: number) => page.evaluate(([px, pz, py]) => window.__sage!.place(px, pz, py), [x, z, yaw] as const);
/** the camera yaw that looks from one point toward another (camera forward is (sin yaw, 0, −cos yaw)) */
const facing = (from: { x: number; z: number }, to: { x: number; z: number }) => Math.atan2(to.x - from.x, -(to.z - from.z));
const grove = { x: SITES.glassGrove.x, z: SITES.glassGrove.z };
try {
  // a save with the river healed: she resumes at the grove, the trees glass, the five things on the floor
  const save = { ...initialState('forest'), saveVersion: SAVE_VERSION, chapter: 'grove', riverBeat: 'transformed', verseMended: true, stonesPlaced: [0, 1, 2, 3, 4] };
  await page.addInitScript((s) => window.localStorage.setItem('sage.story', s), JSON.stringify(save));
  await openGame(page, { story: '1', ai: 'off', hud: '1', tier: process.env.TIER ?? 'high' });
  await page.waitForFunction(() => window.__story?.().chapter === 'grove' && window.__sage!.groveObjects().lying.length === 5, undefined, { timeout: 30_000 });
  const still = (name: string) => page.screenshot({ path: join(groveDir, `${name}.png`) });
  const things = await page.evaluate(() => window.__sage!.groveObjects().lying);
  console.log('things lie at', JSON.stringify(things.map((t) => [t.kind, Math.round(t.x), Math.round(t.z)])));
  const at = (kind: GroveObjectKind) => things.find((t) => t.kind === kind)!;

  // 1: the floor of the grove with its five things, from where she comes in
  const entry = { x: grove.x - 1, z: grove.z + 6.5 };
  await stand(entry.x, entry.z, facing(entry, grove));
  await page.waitForTimeout(2500);
  await still('1a-things-on-the-floor');
  const near = { x: at('acorn').x + 1.6, z: at('acorn').z + 1.6 };
  await stand(near.x, near.z, facing(near, at('acorn')));
  await page.waitForTimeout(1500);
  await still('1b-one-close');

  // 2: a tree asks its riddle as she comes near; a wrong thing is refused and stays in her hand
  const tree = NOTE_PAGE_SPOTS[1]!;
  const lift = async (kind: GroveObjectKind) => {
    const p = at(kind);
    await stand(p.x + 0.6, p.z + 0.6, facing({ x: p.x + 0.6, z: p.z + 0.6 }, p));
    await page.getByText(OBJECTIVES.liftObject(OBJECT_NAMES[kind])).waitFor({ timeout: 8000 });
    await page.keyboard.press('e');
    await page.waitForFunction((k) => window.__sage!.groveObjects().held === k, kind, { timeout: 5000 });
  };
  /** a point `metres` from the tree toward the grove's middle, where the floor is open and the camera has room */
  const fromTree = (metres: number) => {
    const d = Math.hypot(grove.x - tree.x, grove.z - tree.z);
    return { x: tree.x + ((grove.x - tree.x) / d) * metres, z: tree.z + ((grove.z - tree.z) / d) * metres };
  };
  const byTree = fromTree(1.7);
  await stand(byTree.x, byTree.z, facing(byTree, tree) + 0.5);
  await page.waitForTimeout(1800);
  await still('2a-riddle-in-the-world');
  await lift('frond');
  await stand(byTree.x, byTree.z, facing(byTree, tree) + 0.5);
  await page.getByText(OBJECTIVES.offerObject(OBJECT_NAMES.frond)).waitFor({ timeout: 8000 });
  await page.keyboard.press('e');
  await page.waitForTimeout(350);
  await still('2b-wrong-thing-refused');
  // a second wrong thing: the right one lights up on the floor
  await lift('bloom');
  await stand(byTree.x, byTree.z, facing(byTree, tree) + 0.5);
  await page.getByText(OBJECTIVES.offerObject(OBJECT_NAMES.bloom)).waitFor({ timeout: 8000 });
  await page.keyboard.press('e');
  await page.waitForTimeout(600);
  const answer = GROVE_ANSWERS[1]!;
  // from the tree's side, the answer off her shoulder
  const toAnswer = { x: at(answer).x - tree.x, z: at(answer).z - tree.z };
  const along = Math.hypot(toAnswer.x, toAnswer.z);
  const view = { x: at(answer).x - (toAnswer.x / along) * 3.5, z: at(answer).z - (toAnswer.z / along) * 3.5 };
  await stand(view.x, view.z, facing(view, at(answer)) + 0.35);
  await page.waitForTimeout(1500);
  await still('2c-right-thing-glows');

  // 3: carrying the right one to its tree, then the tree gives up its page and thaws
  await lift(answer);
  const half = { x: (at(answer).x + tree.x) / 2, z: (at(answer).z + tree.z) / 2 };
  await stand(at(answer).x, at(answer).z, facing(at(answer), tree));
  await page.waitForTimeout(400);
  void page.evaluate(([x, z]) => void window.__sage!.walkTo(x, z), [byTree.x, byTree.z] as const);
  await page.waitForTimeout(1500);
  await still('3a-carrying-to-the-tree');
  await stand(byTree.x, byTree.z, facing(byTree, tree) + 0.5);
  await page.getByText(OBJECTIVES.offerObject(OBJECT_NAMES[answer])).waitFor({ timeout: 8000 });
  await still('3b-at-the-tree');
  await page.keyboard.press('e');
  await page.getByRole('dialog', { name: "A page of Granny's note" }).waitFor({ timeout: 6000 });
  await page.waitForTimeout(1200);
  await still('3c-page');
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.__story?.().pagesFound.join() === '1', undefined, { timeout: 8000 });
  // the thaw runs four seconds from the moment the tree takes it
  const wide = fromTree(7);
  await stand(wide.x, wide.z, facing(wide, tree));
  await page.waitForTimeout(1500);
  await still('3d-tree-thawed');
  console.log(`grove mission in ${groveDir} (walked half way via ${JSON.stringify(half)})`);

  // the book in her hand in the bookstore
  page = await newPage();
  await openGame(page, { story: '1', new: '1', ai: 'off', hud: '1' });
  await page.waitForFunction(() => !!window.__story, undefined, { timeout: 30_000 });
  await page.evaluate(([x, z]) => window.__sage!.walkTo(x, z), [ORIGIN.x + CART_STAND.x, ORIGIN.z + CART_STAND.z] as const);
  await page.getByText(`Pick up ${RETURNS[0].title}`).waitFor({ timeout: 8000 });
  await page.keyboard.press('e');
  await page.waitForFunction(() => window.__story?.().bookInHand === 0, undefined, { timeout: 5000 });
  await page.waitForTimeout(1200);
  // close on her hand from her right side, a little behind: the open floor she came across
  const s = await page.evaluate(() => window.__sage!.state());
  const [px, py, pz] = s.position as [number, number, number];
  const h = s.heading;
  // her right is (−cos h, sin h) when she faces (sin h, cos h)
  const from: [number, number, number] = [px - Math.cos(h) * 1.1 - Math.sin(h) * 0.5, py + 1.45, pz + Math.sin(h) * 1.1 - Math.cos(h) * 0.5];
  const to: [number, number, number] = [px, py + 1.0, pz];
  await page.evaluate(([f, t]) => window.__sage!.cameraPose(f, t), [from, to] as [typeof from, typeof to]);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: join(bookDir, '2-book-in-hand-close.png') });
  await page.evaluate(() => window.__sage!.cameraFollow());
  void page.evaluate(([x, z]) => void window.__sage!.walkTo(x, z), [ORIGIN.x + RETURNS[0].stand.x, ORIGIN.z + RETURNS[0].stand.z] as const);
  await page.waitForTimeout(900);
  await page.screenshot({ path: join(bookDir, '1-book-in-hand-follow.png') });
  console.log(`book in ${bookDir}`);
} finally {
  if (log.length) console.log(log.slice(0, 8).join('\n'));
  await browser.close();
}
