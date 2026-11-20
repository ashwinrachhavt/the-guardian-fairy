/**
 * Plates of our own valley for the films' stills (SHOT_BIBLE: a film shot of a place she walks starts from the
 * game's render of it). Sage is parked out of frame so a generator can add her from her outfit sheet.
 *
 *   BASE_URL=http://localhost:3110 pnpm tsx scripts/film-plates.ts dream    → assets-src/films/stills/dream/
 *   BASE_URL=http://localhost:3110 pnpm tsx scripts/film-plates.ts naming   → assets-src/films/stills/naming/
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { creekX, SITES, TRAIL } from '../engine/world/valley/layout';
import { launch, openGame, ROOT } from './lib/browser';

/** eye and target are x, z; lift and targetLift are metres above the ground under the eye; park is where Sage waits, as an offset from the eye */
type Plate = { name: string; spot: string; look: string; tod: string; eye: [number, number]; lift: number; target: [number, number]; targetLift: number; park: [number, number] };

const [trailX, trailZ] = TRAIL[0]!;
const [aheadX, aheadZ] = TRAIL[2] ?? TRAIL[1]!;
const bendX = creekX(SITES.riverBend.z);
const grove = SITES.glassGrove;
const riverEye: [number, number] = [bendX + 4.5, SITES.riverBend.z + 3];
const riverTarget: [number, number] = [bendX - 1, SITES.riverBend.z - 8];
const groveEye: [number, number] = [grove.x - 6, grove.z + 12];

const meadow = SITES.meadow;
const behind = (eye: [number, number], target: [number, number]): [number, number] => [(eye[0] - target[0]) * 0.6 + 4, (eye[1] - target[1]) * 0.6 + 4];
const night = (name: string, spot: string, look: string, eye: [number, number], lift: number, target: [number, number], targetLift: number): Plate => ({ name, spot, look, tod: 'night', eye, lift, target, targetLift, park: behind(eye, target) });
const golden = (name: string, eye: [number, number], lift: number, target: [number, number], targetLift: number, park: [number, number]): Plate => ({ name, spot: 'meadow', look: 'restored', tod: 'golden', eye, lift, target, targetLift, park });

const DREAM: Plate[] = [
  // D01: the familiar path, beautiful
  night('D01-trail-night', 'trailhead', 'illusion', [trailX, trailZ + 2], 1.5, [aheadX, aheadZ], 1.2),
  // D02: the creek at her feet, running, then still and glassy (the game's own Hollow water)
  night('D02-creek-running-night', 'river-bend', 'illusion', riverEye, 0.9, riverTarget, -0.3),
  night('D02-creek-still-night', 'river-bend', 'hollow', riverEye, 0.9, riverTarget, -0.3),
  // D04: trees alive, then the game's own glass
  night('D04-grove-alive-night', 'glass-grove', 'illusion', groveEye, 1.4, [grove.x, grove.z], 4),
  night('D04-grove-glass-night', 'glass-grove', 'hollow', groveEye, 1.4, [grove.x, grove.z], 4),
];

// the forest comes to her (prompts/forest-comes-to-her.md): the meadow healed, in golden afternoon light
const NAMING: Plate[] = [
  // F1: wide, eye level, from the edge of the clearing
  golden('F1-plate', [meadow.x + 10, meadow.z + 13], 1.5, [meadow.x, meadow.z], 1.2, [6, 8]),
  // F2: from under the trees at the clearing's far edge, steeply up into the canopy (the middle of the clearing has
  // only sky overhead)
  golden('F2-plate', [meadow.x - 6, meadow.z - 18], 0.4, [meadow.x - 4, meadow.z - 14], 22, [0, -10]),
  // F3: eye level toward the trees, the soft background behind her face
  golden('F3-plate', [meadow.x + 2, meadow.z + 3], 1.55, [meadow.x - 8, meadow.z - 10], 1.8, [5, 7]),
  // F4: straight down from 18 m, high enough to hold the thickets at the clearing's edge (the target is nudged off
  // the vertical so the camera has an up)
  golden('F4-plate', [meadow.x, meadow.z], 18, [meadow.x, meadow.z - 0.05], 0, [0, 16]),
];

const SETS: Record<string, Plate[]> = { dream: DREAM, naming: NAMING };
const set = process.argv[2] ?? '';
const PLATES = SETS[set];
if (!PLATES) throw new Error(`usage: film-plates.ts ${Object.keys(SETS).join(' | ')}`);
const dir = join(ROOT, 'assets-src', 'films', 'stills', set);
mkdirSync(dir, { recursive: true });
const session = await launch();
try {
  for (const plate of PLATES) {
    const page = await session.newPage();
    await openGame(page, { spot: plate.spot, look: plate.look, tod: plate.tod, hud: '0' });
    await page.waitForTimeout(2500);
    await page.evaluate(
      ([ex, ez, lift, tx, tz, targetLift, parkX, parkZ]) => {
        const sage = window.__sage!;
        sage.place(ex!, ez!, 0.5);
        const ground = sage.state().position[1]!;
        // park Sage out of frame so the plate is empty
        sage.place(ex! + parkX!, ez! + parkZ!, 0.5);
        sage.cameraPose([ex!, ground + lift!, ez!], [tx!, ground + targetLift!, tz!]);
      },
      [...plate.eye, plate.lift, ...plate.target, plate.targetLift, ...plate.park],
    );
    await page.waitForTimeout(2500);
    await page.screenshot({ path: join(dir, `${plate.name}.png`) });
    console.log(plate.name);
  }
} finally {
  await session.browser.close();
}
console.log(session.console.slice(0, 6).join('\n') || 'no console errors');
console.log(`plates in ${dir}`);
