/**
 * The bookstore's floor plan (PRODUCT_SPEC §5.1), as data shared by the scene builder, collision and the story.
 * It lives far outside the valley in the same world. Units: metres, relative to ORIGIN; the door is at +z.
 */
export const ORIGIN = { x: 1000, y: 0, z: 1000 };
export const ROOM = { halfX: 4.5, halfZ: 6, height: 3.2 };

export type Rect = { x0: number; z0: number; x1: number; z1: number };
const rect = (cx: number, cz: number, w: number, d: number): Rect => ({ x0: cx - w / 2, z0: cz - d / 2, x1: cx + w / 2, z1: cz + d / 2 });

export const CASE_DEPTH = 0.38;
/** bookcases: centre, size on the floor, and which way the books face (+1/-1 along x or z) */
export type Bookcase = { rect: Rect; face: 'x+' | 'x-' | 'z+' | 'z-' };
export const BOOKCASES: Bookcase[] = [
  { rect: rect(-ROOM.halfX + CASE_DEPTH / 2, -1.2, CASE_DEPTH, 8.6), face: 'x+' },
  { rect: rect(0, -ROOM.halfZ + CASE_DEPTH / 2, 6.4, CASE_DEPTH), face: 'z+' },
  { rect: rect(ROOM.halfX - CASE_DEPTH / 2, 3.4, CASE_DEPTH, 3.2), face: 'x-' },
  { rect: rect(0.9, -0.8, CASE_DEPTH, 3.6), face: 'x+' },
  { rect: rect(0.9 - CASE_DEPTH, -0.8, CASE_DEPTH, 3.6), face: 'x-' },
];

export const COUNTER = rect(-2.7, 3.9, 2.4, 0.8);
export const DISPLAY_TABLE = rect(2.4, 1.0, 1.1, 0.8);
export const DONATION_BOX = { x: -1.25, z: 3.9 };
/** the returns cart, in Sage's view from where she starts */
export const CART = rect(-0.9, 1.7, 0.5, 0.9);
export const ARMCHAIR = rect(3.3, -4.3, 1.0, 1.0);
/** windows in the +x wall: centre z and width */
export const WINDOWS = [{ z: -2.6, width: 1.9 }, { z: 0.4, width: 1.9 }];

/** everything Sage cannot walk through */
export const SOLIDS: Rect[] = [...BOOKCASES.map((b) => b.rect), COUNTER, DISPLAY_TABLE, ARMCHAIR, CART, rect(DONATION_BOX.x, DONATION_BOX.z, 0.6, 0.45)];

/** the three returned books and where each goes back (a spot to stand, and the shelf point it slides into) */
export const RETURNS = [
  { title: 'Emma', stand: { x: -3.5, z: -3.0 }, shelf: { x: -ROOM.halfX + CASE_DEPTH, y: 1.42, z: -3.0 } },
  { title: 'Persuasion', stand: { x: 1.9, z: -0.8 }, shelf: { x: 0.9 + CASE_DEPTH / 2, y: 1.42, z: -0.8 } },
  { title: 'Pride and Prejudice', stand: { x: 0, z: -4.9 }, shelf: { x: 0, y: 1.42, z: -ROOM.halfZ + CASE_DEPTH } },
] as const;

/** where she stands for each closing-up task, and the thing she touches */
export const CART_STAND = { x: -0.3, z: 1.7 };
export const DOOR = { x: 0.4, width: 1.0 };
export const CLOSING_SPOTS = {
  sign: { stand: { x: DOOR.x, z: ROOM.halfZ - 1.0 }, at: { x: DOOR.x, y: 1.55, z: ROOM.halfZ - 0.08 } },
  readingLamp: { stand: { x: 2.2, z: -3.3 }, at: { x: 2.4, y: 1.45, z: -4.3 } },
  lights: { stand: { x: 2.6, z: ROOM.halfZ - 0.9 }, at: { x: 2.6, y: 1.3, z: ROOM.halfZ - 0.02 } },
} as const;
export const SHOP_SPAWN = { x: 0.4, z: 3.0, yaw: 0 };
/** where the chickadee lands: the sill of the second window */
export const WINDOW_SILL = { x: ROOM.halfX - 0.12, y: 1.0, z: 0.4 };

export const AUSTEN = ['Pride and Prejudice', 'Emma', 'Persuasion', 'Sense and Sensibility', 'Northanger Abbey', 'Mansfield Park'] as const;
export const STAFF_PICK = { title: 'The Wildwood Whispers', author: 'Willa Reece' };

/** push a circle out of the room's furniture and keep it inside the walls */
export function resolveInRoom(x: number, z: number, radius: number): { x: number; z: number } {
  let px = Math.min(ROOM.halfX - radius, Math.max(-ROOM.halfX + radius, x));
  let pz = Math.min(ROOM.halfZ - radius, Math.max(-ROOM.halfZ + radius, z));
  for (const r of SOLIDS) {
    const nx = Math.min(r.x1, Math.max(r.x0, px));
    const nz = Math.min(r.z1, Math.max(r.z0, pz));
    const dx = px - nx;
    const dz = pz - nz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= radius * radius) continue;
    if (d2 > 1e-8) {
      const d = Math.sqrt(d2);
      px = nx + (dx / d) * radius;
      pz = nz + (dz / d) * radius;
    } else {
      // centre inside the box: leave by the nearest face
      const left = px - r.x0, right = r.x1 - px, back = pz - r.z0, front = r.z1 - pz;
      const m = Math.min(left, right, back, front);
      if (m === left) px = r.x0 - radius;
      else if (m === right) px = r.x1 + radius;
      else if (m === back) pz = r.z0 - radius;
      else pz = r.z1 + radius;
    }
  }
  return { x: px, z: pz };
}

/** distance along a ray (room-local, y ignored) to the walls, for the camera's spring arm */
export function wallDistance(x: number, z: number, dx: number, dz: number): number {
  let best = Infinity;
  const pad = 0.25;
  if (dx > 1e-6) best = Math.min(best, (ROOM.halfX - pad - x) / dx);
  if (dx < -1e-6) best = Math.min(best, (-ROOM.halfX + pad - x) / dx);
  if (dz > 1e-6) best = Math.min(best, (ROOM.halfZ - pad - z) / dz);
  if (dz < -1e-6) best = Math.min(best, (-ROOM.halfZ + pad - z) / dz);
  return Math.max(0, best);
}
