/**
 * The look pass's own views (V1a), beside `pnpm shots`: the meadow floor from eye level and from above, the creek at
 * night and in morning light, and the same places hollow, so a grade or light change can be checked against the
 * Hollowing. `BASE_URL=... pnpm tsx scripts/look-shots.ts <tag> [--webgl] [--tier=low]` → artifacts/look/<tag>/.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { creekX, scatterValley, SITES, type PlacementKind } from '../engine/world/valley/layout';
import { launch, openGame, ROOT } from './lib/browser';

/** eye and target are x, z; lifts are metres above the ground under the eye; park is where Sage waits, from the eye */
type View = { name: string; spot: string; look: string; tod: string; eye: [number, number]; lift: number; target: [number, number]; targetLift: number; park: [number, number] };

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

const args = process.argv.slice(2);
const tag = args.find((a) => !a.startsWith('--')) ?? 'shot';
const only = args.find((a) => a.startsWith('--only='))?.slice(7);
const tier = args.find((a) => a.startsWith('--tier='))?.slice(7);
const dir = join(ROOT, 'artifacts', 'look', tag);
mkdirSync(dir, { recursive: true });
const session = await launch();
try {
  for (const view of VIEWS.filter((v) => !only || v.name.includes(only))) {
    const page = await session.newPage();
    await openGame(page, { spot: view.spot, look: view.look, tod: view.tod, ...(args.includes('--webgl') ? { webgl: '1' } : {}), ...(tier ? { tier } : {}) });
    await page.waitForTimeout(2000);
    await page.evaluate(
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
} finally {
  await session.browser.close();
}
console.log(session.console.slice(0, 6).join('\n') || 'no console errors');
console.log(`look shots in ${dir}`);
