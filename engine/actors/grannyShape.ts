/**
 * The shape of Granny's spirit as a list of lights (DECISIONS S14). Pure data, no three.js: each light is
 * x, y, z, size (m), then weight (brightness), tone (0 ember, 0.5 warm white, 1 rhododendron), kind and gather delay.
 * She faces +z. Her face carries no features: the face is a smooth dim oval inside a cloud of curls.
 */
import { mulberry32 } from '../core/random';

export const SPIRIT_HEIGHT = 13;
/** upper bound for the instance count, kept well under the 15k budget */
export const MAX_LIGHTS = 14800;
/** kind 0 is a light that sits in her body; kind 1 is a petal that rises around her feet (x = radius, z = angle) */
export type LightKind = 0 | 1;

const STRIDE = 8;
type Vec = [number, number, number];

export type SpiritLights = { count: number; data: Float32Array };

export function buildSpiritLights(): SpiritLights {
  const rand = mulberry32(31);
  const rows: number[][] = [];
  const gauss = () => (rand() + rand() + rand() - 1.5) / 1.5;
  const push = (p: Vec, size: number, weight: number, tone: number, kind: LightKind = 0) => {
    // a few big motes among many small ones, so the cloud has a pleasing grain
    const grain = 0.7 + rand() * rand() * 1.1;
    rows.push([p[0], p[1], p[2], size * grain, weight, Math.min(1, Math.max(0, tone)), kind, 0]);
  };
  /** one big soft glow, drawn as a single large faint light */
  const glow = (p: Vec, size: number, weight: number, tone: number) => rows.push([p[0], p[1], p[2], size, weight, tone, 0, 0]);

  const inEllipsoid = (count: number, c: Vec, r: Vec, size: number, weight: number, tone: number, shellBias = 0.5, keep?: (n: Vec) => boolean) => {
    for (let placed = 0; placed < count; ) {
      const n: Vec = [rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1];
      const len = Math.hypot(...n);
      if (len > 1 || len < 0.05) continue;
      const u: Vec = [n[0] / len, n[1] / len, n[2] / len];
      if (keep && !keep(u)) continue;
      const depth = 1 - rand() * rand() * shellBias;
      push([c[0] + u[0] * r[0] * depth, c[1] + u[1] * r[1] * depth, c[2] + u[2] * r[2] * depth], size, weight, tone + gauss() * 0.12);
      placed++;
    }
  };
  /** a limb: a tube of lights between two points, thinning toward the end */
  const limb = (count: number, a: Vec, b: Vec, ra: number, rb: number, size: number, weight: number, tone: number) => {
    for (let i = 0; i < count; i++) {
      const t = rand();
      const r = ra + (rb - ra) * t;
      const ang = rand() * Math.PI * 2;
      const lift = (rand() * 2 - 1) * r;
      const ring = Math.sqrt(Math.max(0, r * r - lift * lift)) * (1 - rand() * rand() * 0.45);
      push([a[0] + (b[0] - a[0]) * t + Math.cos(ang) * ring, a[1] + (b[1] - a[1]) * t + lift, a[2] + (b[2] - a[2]) * t + Math.sin(ang) * ring], size, weight, tone + gauss() * 0.1);
    }
  };

  // the head is bowed forward and tilted to her left, so her face looks down toward Sage
  const head: Vec = [0.5, 11.15, 0.95];
  inEllipsoid(520, head, [0.8, 0.98, 0.84], 0.1, 0.4, 0.45, 0.7);
  // the face is a smooth dim oval: nothing is drawn on it
  inEllipsoid(160, [head[0] + 0.05, head[1] - 0.12, head[2] + 0.5], [0.52, 0.72, 0.3], 0.09, 0.1, 0.45, 0.3, (n) => n[2] > 0.2);
  // a cloud of curls: clusters on the back, top and sides of the head, falling in ringlets over the shoulders
  for (let k = 0; k < 46; k++) {
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(rand() * 1.55 - 0.55);
    const reach = 1.05 + rand() * 0.75;
    const dir: Vec = [Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta)];
    // keep the front of the face clear of hair
    if (dir[2] > 0.55 && dir[1] < 0.5) {
      k--;
      continue;
    }
    const c: Vec = [head[0] + dir[0] * reach * 1.15, head[1] + 0.1 + dir[1] * reach, head[2] - 0.15 + dir[2] * reach * 0.95];
    inEllipsoid(34, c, [0.42, 0.42, 0.42], 0.11, 0.85, 0.14 + rand() * 0.3, 0.75);
  }
  for (let k = 0; k < 26; k++) {
    const side = k % 2 === 0 ? 1 : -1;
    const drop = rand();
    const c: Vec = [head[0] + side * (1.3 + rand() * 0.7) - drop * 0.2 * side, head[1] - 0.6 - drop * 1.9, head[2] - 0.5 + rand() * 0.5];
    inEllipsoid(20, c, [0.32, 0.4, 0.32], 0.1, 0.7 - drop * 0.25, 0.4 + rand() * 0.3, 0.7);
  }
  glow([head[0], head[1] + 0.1, head[2] - 0.6], 4.6, 0.55, 0.3);

  // neck, shoulders sloping out and down, and a shawl over them
  limb(110, [0.1, 10.1, 0.1], [0.4, 10.85, 0.55], 0.42, 0.38, 0.08, 0.55, 0.5);
  for (const side of [1, -1]) limb(240, [0.1, 10.2, 0.2], [side * 2.7, 9.25, 0.1], 0.5, 0.75, 0.1, 0.7, 0.5);
  inEllipsoid(520, [0, 9.4, 0.15], [2.9, 0.95, 1.3], 0.1, 0.65, 0.42, 0.6, (n) => n[1] > -0.25);

  // the robe: long folds of light that widen, thin and dissolve before they reach the ground
  const folds = 24;
  for (let i = 0; i < 5700; i++) {
    const s = Math.pow(rand(), 0.78);
    const y = 9.3 - s * 9.1;
    const onFold = rand() < 0.72;
    const fold = Math.floor(rand() * folds);
    const ang = onFold ? (fold / folds) * Math.PI * 2 + gauss() * 0.05 : rand() * Math.PI * 2;
    if (rand() < Math.pow(s, 1.5) * 0.7) continue;
    const half = 1.9 + 3.3 * Math.pow(s, 1.55) + Math.sin(ang * 7 + y * 0.5) * 0.12 * (0.5 + s);
    const surface = 1 - rand() * rand() * 0.35;
    const front = Math.max(0, Math.sin(ang));
    const fade = 1 - s;
    push([Math.cos(ang) * half * surface, y, Math.sin(ang) * half * 0.66 * surface + front * 0.2], 0.1 + s * 0.12, (onFold ? 0.85 : 0.4) * (0.25 + fade * 0.85), (fold % 3 === 0 ? 0.82 : 0.2 + s * 0.3) + gauss() * 0.08);
  }
  // mist in the lap of the robe where it lets go of the ground
  for (let i = 0; i < 260; i++) {
    const a = rand() * Math.PI * 2;
    const r = 2.5 + rand() * 3.5;
    push([Math.cos(a) * r, 0.2 + rand() * 1.8, Math.sin(a) * r * 0.7], 0.3, 0.18, 0.55 + rand() * 0.3);
  }

  // her raised hand, with a light resting on it
  const hand: Vec = [3.1, 9.45, 2.35];
  limb(330, [2.55, 9.2, 0.2], [3.75, 7.75, 0.95], 0.58, 0.46, 0.1, 0.7, 0.45);
  limb(300, [3.75, 7.75, 0.95], hand, 0.44, 0.28, 0.09, 0.8, 0.45);
  // a wide sleeve that hangs from the elbow
  for (let i = 0; i < 260; i++) {
    const t = rand();
    push([3.75 + t * 0.9 + gauss() * 0.35, 7.75 - t * 2.6, 0.95 + gauss() * 0.4], 0.1, 0.5 * (1 - t * 0.8), 0.4 + t * 0.4);
  }
  inEllipsoid(150, [hand[0], hand[1] + 0.05, hand[2]], [0.5, 0.14, 0.5], 0.07, 0.9, 0.5);
  inEllipsoid(260, [hand[0], hand[1] + 0.75, hand[2]], [0.34, 0.34, 0.34], 0.08, 2.4, 0.35, 0.3);
  glow([hand[0], hand[1] + 0.75, hand[2]], 2.4, 0.9, 0.3);

  // her other arm is lowered, the hand cupped under a great rhododendron bloom
  const cup: Vec = [-2.0, 6.15, 2.65];
  limb(330, [-2.55, 9.2, 0.2], [-3.2, 6.9, 0.95], 0.58, 0.46, 0.1, 0.7, 0.45);
  limb(300, [-3.2, 6.9, 0.95], cup, 0.44, 0.3, 0.09, 0.8, 0.45);
  const bloom: Vec = [-2.0, 6.55, 2.95];
  for (let layer = 0; layer < 2; layer++) {
    const petals = layer === 0 ? 6 : 5;
    const len = layer === 0 ? 1.45 : 0.95;
    for (let k = 0; k < petals; k++) {
      const a = (k / petals) * Math.PI * 2 + layer * 0.5;
      for (let i = 0; i < (layer === 0 ? 110 : 70); i++) {
        const u = Math.sqrt(rand());
        const v = rand() * 2 - 1;
        const wide = Math.sin(Math.PI * Math.pow(u, 0.7)) * 0.5 * v;
        const out = 0.1 + u * len;
        const x = Math.cos(a) * out - Math.sin(a) * wide;
        const z = Math.sin(a) * out + Math.cos(a) * wide;
        push([bloom[0] + x, bloom[1] + Math.pow(u, 1.6) * (layer === 0 ? 0.85 : 1.1), bloom[2] + z], 0.14, 1.5, 0.9 + rand() * 0.1);
      }
    }
  }
  inEllipsoid(130, [bloom[0], bloom[1] + 0.2, bloom[2]], [0.3, 0.22, 0.3], 0.07, 2.6, 0.08, 0.3);
  glow([bloom[0], bloom[1] + 0.4, bloom[2]], 3.6, 0.9, 0.92);

  // the heart of her, where she gathers first
  inEllipsoid(240, [0, 8.4, 0.85], [0.8, 0.9, 0.5], 0.09, 1.3, 0.42, 0.4);
  glow([0, 8.4, 0.8], 5.5, 0.6, 0.3);
  glow([0, 7, 0.2], 11, 0.16, 0.25);

  // a loose halo of small lights around all of her
  for (let i = 0; i < 300; i++) {
    const a = rand() * Math.PI * 2;
    const r = 3 + rand() * 4.5;
    push([Math.cos(a) * r, 1.5 + rand() * 12, Math.sin(a) * r * 0.75], 0.07, 0.4, 0.2 + rand() * 0.7);
  }
  // petals rise from the ground around her feet, in the two magic colours
  for (let i = 0; rows.length < MAX_LIGHTS && i < 1100; i++) {
    const r = 1 + rand() * 6;
    const rise = rand();
    rows.push([r, 0, rand() * Math.PI * 2, 0.16 + rand() * 0.14, 0.7 + rise * 0.5, rand() < 0.62 ? 0.95 : 0.12, 1, 0]);
  }

  // she gathers from her heart outward, with some jitter
  const heart: Vec = [0, 8.4, 0.85];
  const count = Math.min(rows.length, MAX_LIGHTS);
  const data = new Float32Array(count * STRIDE);
  rows.length = count;
  rows.forEach((row, i) => {
    const [x = 0, y = 0, z = 0] = row;
    const far = Math.hypot(x - heart[0], (y - heart[1]) * 0.8, z - heart[2]) / 9;
    row[7] = row[6] === 1 ? rand() : Math.min(1, far + rand() * 0.25);
    data.set(row, i * STRIDE);
  });
  return { count, data };
}
