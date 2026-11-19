/**
 * The look pass's own views (V1a), beside `pnpm shots`: the meadow floor from eye level and from above, the creek at
 * night and in morning light, and the same places hollow, so a grade or light change can be checked against the
 * Hollowing. `BASE_URL=... pnpm tsx scripts/look-shots.ts <tag> [--webgl] [--tier=low] [--only=a,b]` → artifacts/look/<tag>/
 * (a tag may be a path, e.g. `../look2/after`). The second pass added the trailhead as she first sees it, the first
 * stretch of trail, the trailhead at night, a rhododendron up close, the bookstore, and the river's stepping stones.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { creekX, scatterValley, SITES, TRAIL, type PlacementKind } from '../engine/world/valley/layout';
import { launch, openGame, ROOT } from './lib/browser';

/** eye and target are x, z; lifts are metres above the ground under the eye; park is where Sage waits, from the eye */
type View = { name: string; spot: string; look: string; tod: string; eye: [number, number]; lift: number; target: [number, number]; targetLift: number; park: [number, number]; asPlayed?: boolean };

const meadow = SITES.meadow;
const bendZ = SITES.riverBend.z;
const bendX = creekX(bendZ);
const riverEye: [number, number] = [bendX + 4.5, bendZ + 3];
const riverTarget: [number, number] = [bendX - 1, bendZ - 8];
const meadowEye: [number, number] = [meadow.x + 10, meadow.z + 13];
const meadowAt: [number, number] = [meadow.x, meadow.z];

const VIEWS: View[] = [
  { name: 'meadow-eye-golden', spot: 'meadow', look: 'restored', tod: 'golden', eye: meadowEye, lift: 1.5, target: meadowAt, targetLift: 1.2, park: [6, 8] },
  { name: 'meadow-low-golden', spot: 'meadow', look: 'restored', tod: 'golden', eye: [meadow.x + 3, meadow.z + 5], lift: 0.7, target: [meadow.x - 4, meadow.z - 6], targetLift: 0.6, park: [5, 7] },
  { name: 'meadow-above-golden', spot: 'meadow', look: 'restored', tod: 'golden', eye: meadowAt, lift: 18, target: [meadow.x, meadow.z - 0.05], targetLift: 0, park: [0, 16] },
  { name: 'meadow-eye-hollow', spot: 'meadow', look: 'hollow', tod: 'overcast', eye: meadowEye, lift: 1.5, target: meadowAt, targetLift: 1.2, park: [6, 8] },
  { name: 'meadow-eye-dawn', spot: 'meadow', look: 'restored', tod: 'dawn', eye: meadowEye, lift: 1.5, target: meadowAt, targetLift: 1.2, park: [6, 8] },
  { name: 'creek-night-running', spot: 'river-bend', look: 'illusion', tod: 'night', eye: riverEye, lift: 0.9, target: riverTarget, targetLift: -0.3, park: [7, 10] },
  { name: 'creek-night-still', spot: 'river-bend', look: 'hollow', tod: 'night', eye: riverEye, lift: 0.9, target: riverTarget, targetLift: -0.3, park: [7, 10] },
  { name: 'creek-morning-running', spot: 'river-bend', look: 'illusion', tod: 'morning', eye: riverEye, lift: 0.9, target: riverTarget, targetLift: -0.3, park: [7, 10] },
  { name: 'creek-overcast-still', spot: 'river-bend', look: 'hollow', tod: 'overcast', eye: riverEye, lift: 0.9, target: riverTarget, targetLift: -0.3, park: [7, 10] },
  { name: 'creek-dawn-running', spot: 'river-bend', look: 'restored', tod: 'dawn', eye: riverEye, lift: 0.9, target: riverTarget, targetLift: -0.3, park: [7, 10] },
];

// the arrival: the first frame as she gets it (the game's own camera, Sage in it), then eye level down the trail
const trailAt = (z: number): [number, number] => {
  const i = TRAIL.findIndex(([, tz], k) => k > 0 && tz <= z);
  const [ax, az] = TRAIL[i - 1]!;
  const [bx, bz] = TRAIL[i]!;
  return [ax + ((bx - ax) * (az - z)) / (az - bz), z];
};
const NOWHERE: [number, number] = [0, 0];
for (const [tod, look] of [['morning', 'illusion'], ['night', 'restored'], ['overcast', 'hollow']] as const) {
  VIEWS.push({ name: `trailhead-played-${tod}`, spot: 'trailhead', look, tod, eye: NOWHERE, lift: 0, target: NOWHERE, targetLift: 0, park: NOWHERE, asPlayed: true });
}
for (const z of [176, 164, 150, 134]) {
  for (const tod of z === 164 || z === 176 ? ['morning', 'night'] : ['morning']) {
    VIEWS.push({ name: `trail-${z}-${tod}`, spot: 'trailhead', look: tod === 'night' ? 'restored' : 'illusion', tod, eye: trailAt(z), lift: 1.55, target: trailAt(z - 12), targetLift: 0.5, park: [3, 9] });
  }
}
// the floor beside the trail, looking down at it as she would glance at her feet
VIEWS.push({ name: 'trail-floor-morning', spot: 'trailhead', look: 'illusion', tod: 'morning', eye: trailAt(170), lift: 1.6, target: [trailAt(166)[0] + 3.5, 166], targetLift: 0, park: [3, 9] });

// the second prop set, found where the scatter put it: a set piece, an understory patch, a flower drift in the meadow
const placements = scatterValley(1);
const inMeadow = (x: number, z: number) => Math.hypot(x - meadow.x, z - meadow.z) < meadow.radius * 0.8;
// canopies hang low: a view needs open air, so each close-up takes the placement of its kind, and the place to stand
// beside it, with the most room from every trunk and thicket
const walls = placements.filter((q) => q.kind === 'poplar' || q.kind === 'birch' || q.kind === 'hemlock' || q.kind === 'rhodo');
const room = ([x, z]: [number, number]) => Math.min(...walls.map((w) => Math.hypot(w.x - x, w.z - z)));
const closeUp = (name: string, kind: PlacementKind, back: number, where: (x: number, z: number) => boolean = () => true) => {
  const views = placements
    .filter((q) => q.kind === kind && where(q.x, q.z))
    .slice(0, 60)
    .map((q) => {
      const around = Array.from({ length: 16 }, (_, i) => [q.x + Math.cos((i * Math.PI) / 8) * back, q.z + Math.sin((i * Math.PI) / 8) * back] as [number, number]);
      return { p: q, eye: around.reduce((best, e) => (room(e) > room(best) ? e : best)) };
    });
  const [head, ...rest] = views;
  if (!head) throw new Error(`no ${kind} placed`);
  const best = rest.reduce((a, v) => (room(v.eye) > room(a.eye) ? v : a), head);
  const { p, eye } = best;
  for (const [look, tod] of [['restored', 'golden'], ['hollow', 'overcast']] as const) {
    VIEWS.push({ name: `${name}-${look}`, spot: 'meadow', look, tod, eye, lift: 1.4, target: [p.x, p.z], targetLift: 0.3, park: [6, 9] });
  }
};
closeUp('props-flower-drift', 'dandelion', 4, inMeadow);
closeUp('props-periwinkle', 'periwinkle', 3.5);
closeUp('props-understory', 'nettle', 4.5);
closeUp('props-saplings', 'sapling', 5);
// close enough to tell one plant from another
closeUp('near-nettle', 'nettle', 1.8);
closeUp('near-seedling', 'seedling', 1.8);
closeUp('near-sapling', 'sapling', 2.2);
closeUp('near-dandelion', 'dandelion', 1.6, inMeadow);
closeUp('near-branch', 'branch', 2.2);
closeUp('props-broken-log', 'brokenLog', 7);
closeUp('props-rotted-stump', 'rottedStump', 5);
closeUp('props-boulder', 'boulder', 7);
// a thicket near the trail in morning light: the whole bush, then an arm's length from its trusses
{
  const bushes = placements.filter((q) => q.kind === 'rhodo' && q.z > 60).map((q) => ({ q, others: walls.filter((w) => w !== q && Math.hypot(w.x - q.x, w.z - q.z) < 6).length }));
  const { q } = bushes.reduce((a, b) => (b.others < a.others ? b : a));
  const around = Array.from({ length: 16 }, (_, i) => [Math.cos((i * Math.PI) / 8), Math.sin((i * Math.PI) / 8)] as const);
  const clear = (d: number) => around.map(([cx, cz]) => [q.x + cx * d, q.z + cz * d] as [number, number]).reduce((best, e) => (room(e) > room(best) ? e : best));
  for (const [look, tod] of [['illusion', 'morning'], ['hollow', 'overcast']] as const) {
    VIEWS.push({ name: `rhodo-bush-${look}`, spot: 'river-bend', look, tod, eye: clear(5), lift: 1.6, target: [q.x, q.z], targetLift: 1.6, park: [8, 12] });
    // trusses sit on the outside of the crown: look across its top from four sides, one of them will have one close
    around.filter((_, i) => i % 4 === 0).forEach(([cx, cz], i) => {
      VIEWS.push({ name: `rhodo-truss-${i}-${look}`, spot: 'river-bend', look, tod, eye: [q.x + cx * 2.4, q.z + cz * 2.4], lift: 2.5, target: [q.x, q.z], targetLift: 1.9, park: [8, 12] });
    });
  }
}

const args = process.argv.slice(2);
const tag = args.find((a) => !a.startsWith('--')) ?? 'shot';
const only = args.find((a) => a.startsWith('--only='))?.slice(7).split(',');
const wanted = (name: string) => !only || only.some((o) => name.includes(o));
const backend: Record<string, string> = args.includes('--webgl') ? { webgl: '1' } : {};
const tier = args.find((a) => a.startsWith('--tier='))?.slice(7);
const dir = join(ROOT, 'artifacts', 'look', tag);
mkdirSync(dir, { recursive: true });
const session = await launch();
try {
  for (const view of VIEWS.filter((v) => wanted(v.name))) {
    const page = await session.newPage();
    await openGame(page, { spot: view.spot, look: view.look, tod: view.tod, ...backend, ...(tier ? { tier } : {}) });
    await page.waitForTimeout(2000);
    if (!view.asPlayed) await page.evaluate(
      ([ex, ez, lift, tx, tz, targetLift, parkX, parkZ]) => {
        const sage = window.__sage!;
        sage.place(ex!, ez!, 0.5);
        const ground = sage.state().position[1]!;
        // park Sage out of frame so the view is of the place
        sage.place(ex! + parkX!, ez! + parkZ!, 0.5);
        sage.cameraPose([ex!, ground + lift!, ez!], [tx!, ground + targetLift!, tz!]);
      },
      [...view.eye, view.lift, ...view.target, view.targetLift, ...view.park],
    );
    await page.waitForTimeout(2500);
    await page.screenshot({ path: join(dir, `${view.name}.png`) });
    console.log(view.name);
  }
  if (wanted('bookstore')) {
    const page = await session.newPage();
    await openGame(page, { tod: 'shop', ...backend, ...(tier ? { tier } : {}) });
    await page.evaluate(() => window.__sage!.enterPlace('bookstore'));
    await page.waitForTimeout(3500);
    await page.screenshot({ path: join(dir, 'bookstore.png') });
    console.log('bookstore');
  }
  if (wanted('stones')) {
    // the stepping stones only exist in the story: resume a save that stands at the still water (the arrival before
    // it is another script's business)
    const page = await session.newPage();
    const save = { saveVersion: 5, chapter: 'river', bookInHand: null, booksShelved: [], closing: [], riverBeat: 'hollowRevealed', joys: [], stoneInHand: null, stonesPlaced: [], verseMended: false, outfit: 'forest', pagesFound: [], voices: null, clues: 0, keeperBeat: 'tracking', blessed: false, memories: [] };
    await page.addInitScript((json) => window.localStorage.setItem('sage.story', json), JSON.stringify(save));
    await openGame(page, { story: '1', start: 'forest', ai: 'off', ...backend, ...(tier ? { tier } : {}) });
    await page.waitForFunction(() => !!window.__story && window.__sage!.wordStones() !== null, undefined, { timeout: 40_000 });
    await page.waitForTimeout(6000);
    const laid = (await page.evaluate(() => window.__sage!.wordStones()))!;
    const mid = laid.places[2]!;
    const ground = (await page.evaluate(() => window.__sage!.state().position[1]!)) as number;
    for (const look of ['hollow', 'restored'] as const) {
      await page.evaluate((l) => window.__sage!.setLook(l), look);
      for (const [name, dx, dz, up] of [['wide', -2.4, 3.6, 2.4], ['near', 1.2, 2.2, 0.9]] as const) {
        await page.evaluate(([px, py, pz, tx, tz]) => window.__sage!.cameraPose([px, py, pz], [tx, py - 1.6, tz]), [mid.x + dx, ground + up, mid.z + dz, mid.x, mid.z] as const);
        await page.waitForTimeout(1500);
        await page.screenshot({ path: join(dir, `stones-${name}-${look}.png`) });
        console.log(`stones-${name}-${look}`);
      }
    }
  }
} finally {
  await session.browser.close();
}
console.log(session.console.slice(0, 6).join('\n') || 'no console errors');
console.log(`look shots in ${dir}`);
