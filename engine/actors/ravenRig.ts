/** A raven on a stump: glossy black, heavy bill, shaggy throat, wedge tail, wings that fold and spread. */
import * as THREE from 'three/webgpu';
import { blob, hex, lump, merge, mottle, paint, smooth, tube, type Paint } from './animalGeometry';
import { ease, material, part, within, type Rig } from './animalRig';

type V3 = readonly [number, number, number];
const BLACK = hex(0x1a1a22);
const SHEEN = hex(0x42547a);
const PLUM = hex(0x3a2a50);
const BILL = hex(0x1c1b1e);
const BILL_TIP = hex(0x34343a);
const EYE = hex(0x1d100b);
const BARK = hex(0x5d5145);
const BARK_DARK = hex(0x352d25);
const WOOD = hex(0xb79c78);
const MOSS = hex(0x58742f);
const STUMP_HEIGHT = 0.36;

const plumage: Paint = (_p, n, out) => {
  out.copy(BLACK);
  out.lerp(SHEEN, smooth(0.2, 0.95, n.y) * 0.9);
  out.lerp(PLUM, smooth(0.3, 0.9, Math.abs(n.x)) * 0.35);
};
const black = (g: THREE.BufferGeometry) => paint(g, plumage);

const NECK: V3 = [0, 0.37, 0.09];
const HEAD: V3 = [0, 0.475, 0.14];
const JAW: V3 = [0, -0.012, 0.03];
const SHOULDER: V3 = [0.078, 0.32, 0.04];

function stumpGeometry() {
  const profile = [
    [0.001, 0],
    [0.2, 0],
    [0.175, 0.07],
    [0.15, 0.2],
    [0.14, 0.33],
    [0.135, STUMP_HEIGHT],
    [0.11, STUMP_HEIGHT + 0.012],
    [0.001, STUMP_HEIGHT - 0.01],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(profile, 24);
  geo.deleteAttribute('uv');
  return paint(geo, (p, n, out) => {
    const ang = Math.atan2(p.x, p.z);
    out.copy(BARK).lerp(BARK_DARK, smooth(0.0, 0.9, Math.sin(ang * 9 + p.y * 7) * 0.5 + 0.5) * 0.7);
    out.lerp(WOOD, smooth(0.8, 0.95, n.y));
    out.lerp(MOSS, smooth(0.0, 0.2, 0.15 - p.y) * smooth(0.45, 0.75, mottle(p, 30)));
  });
}

function torsoGeometry() {
  const parts: THREE.BufferGeometry[] = [
    black(tube([[0, 0.14, -0.12], [0, 0.2, -0.07], [0, 0.27, 0], [0, 0.33, 0.06], [0, 0.375, 0.09]], [0.012, 0.06, 0.082, 0.078, 0.05], { flat: 0.92, sides: 14 })),
    // wedge tail, long middle feathers
    black(tube([[0, 0.17, -0.1], [0, 0.15, -0.22], [0, 0.13, -0.35]], [0.03, 0.05, 0.016], { flat: 3, sides: 10 })),
  ];
  for (const s of [-1, 1]) {
    parts.push(black(tube([[s * 0.034, 0.2, 0.01], [s * 0.032, 0.0, 0.015]], [0.011, 0.008], { sides: 6, density: 3 })));
    for (const toe of [-0.012, 0, 0.012]) {
      parts.push(black(tube([[s * 0.032, 0.004, 0.015], [s * 0.032 + toe, 0.002, 0.06]], [0.005, 0.0025], { sides: 5, density: 2 })));
    }
    parts.push(black(tube([[s * 0.032, 0.004, 0.012], [s * 0.032, 0.002, -0.025]], [0.005, 0.0025], { sides: 5, density: 2 })));
  }
  return merge(parts);
}

function headGeometry() {
  const parts: THREE.BufferGeometry[] = [
    black(blob([0.036, 0.038, 0.05], [0, 0, 0.01])),
    paint(tube([[0, -0.002, 0.035], [0, 0.004, 0.075], [0, 0, 0.118], [0, -0.02, 0.15]], [0.024, 0.02, 0.012, 0.002], { flat: 0.7, sides: 12 }), (p, _n, out) =>
      out.copy(BILL).lerp(BILL_TIP, smooth(0.11, 0.15, p.z)),
    ),
  ];
  for (const s of [-1, 1]) parts.push(paint(blob([0.0075, 0.0075, 0.0075], [s * 0.03, 0.012, 0.022], [0, 0, 0], 8), (_p, _n, out) => out.copy(EYE)));
  // shaggy throat hackles, a fan of small feathers hanging under the chin
  for (let i = -3; i <= 3; i++) {
    parts.push(black(blob([0.01, 0.026, 0.012], [i * 0.011, -0.04 + Math.abs(i) * 0.004, 0.012], [-0.4, 0, i * 0.12], 8)));
  }
  return merge(parts);
}

function jawGeometry() {
  return paint(tube([[0, -0.012, 0.03], [0, -0.018, 0.075], [0, -0.02, 0.115], [0, -0.022, 0.135]], [0.014, 0.011, 0.007, 0.0015], { flat: 0.7, sides: 10 }), (_p, _n, out) =>
    out.copy(BILL),
  );
}

function wingGeometry(side: number) {
  return black(
    merge([
      tube([[0, 0, 0], [side * 0.004, -0.015, -0.1], [side * 0.01, -0.04, -0.22], [side * 0.012, -0.06, -0.34]], [0.025, 0.045, 0.045, 0.008], { flat: 0.22, sides: 10 }),
      // a few primaries trailing past the tip
      ...[-1, 0, 1].map((k) =>
        tube([[side * 0.006, -0.03, -0.2], [side * 0.01, -0.05 + k * 0.012, -0.3], [side * 0.012, -0.075 + k * 0.02, -0.4]], [0.012, 0.01, 0.002], {
          flat: 0.3,
          sides: 6,
          density: 3,
        }),
      ),
    ]),
  );
}

export function raven(): Rig {
  const mat = material(0.38);
  const root = new THREE.Group();
  const stump = part(stumpGeometry(), material(0.92));
  const bird = new THREE.Group();
  bird.position.y = STUMP_HEIGHT;
  const body = part(torsoGeometry(), mat);
  const neck = part(
    black(tube([[0, 0.36, 0.09], [0, 0.42, 0.11], [0, 0.47, 0.135]], [0.055, 0.046, 0.04], { sides: 12 })),
    mat,
    NECK,
  );
  const head = within(part(headGeometry(), mat), NECK, HEAD);
  const jaw = part(jawGeometry(), mat, JAW);
  const wings = [-1, 1].map((s) => {
    const wing = part(wingGeometry(s), mat);
    wing.position.set(s * SHOULDER[0], SHOULDER[1], SHOULDER[2]);
    wing.rotation.order = 'YXZ';
    return wing;
  });
  head.add(jaw);
  neck.add(head);
  bird.add(body, neck, ...wings);
  root.add(stump, bird);

  const [wingL, wingR] = wings as [THREE.Mesh, THREE.Mesh];
  let glance = 0;
  let glanceTarget = 0;
  return {
    root,
    baseY: 0,
    tick(t, dt, fx) {
      const breath = Math.sin(t * 2.0);
      // at the wrong voice: a startled hop back on the stump, feathers ruffled out, then a long tilt of the head one
      // way and the other, a double take big enough to read from her camera across the meadow
      const c = fx.confused;
      const puzzled = c > 0;
      const p = fx.progress;
      // two startled hops, the wings thrown open on each: big movement is what reads from across the meadow
      const hop = puzzled && p < 0.24 ? Math.sin((p / 0.24) * Math.PI) : puzzled && p > 0.28 && p < 0.46 ? Math.sin(((p - 0.28) / 0.18) * Math.PI) * 0.6 : 0;
      const ruffle = c * (1 + Math.sin(t * 31) * 0.12);
      body.scale.set(1 + 0.01 * breath + ruffle * 0.22, 1 + 0.015 * breath + ruffle * 0.12, 1 + ruffle * 0.16);
      neck.scale.setScalar(1 + ruffle * 0.18);
      // quick head turns to either side, then back to rest
      const a = Math.sin(t * 0.5);
      const b = Math.sin(t * 0.5 + 2.2);
      glanceTarget = a > 0.7 ? 0.8 : b < -0.7 ? -0.7 : 0;
      glance += (glanceTarget - glance) * (1 - Math.exp(-7 * dt));
      neck.rotation.y = glance * 0.6 * (1 - c);
      head.rotation.y = glance * 0.5 * (1 - c);
      neck.rotation.x = -0.05 - fx.calling * 0.35 + Math.sin(t * 0.9) * 0.03 - c * 0.3;
      const take = puzzled ? Math.sin(p * Math.PI * 2 - 0.4) : 0;
      head.rotation.z = take * 1.15 * Math.min(1, c * 2.5);
      head.rotation.x = c * 0.2;
      // calls: bill open and shaking, leaning into it
      const caw = fx.calling * Math.max(0, Math.sin(t * 11));
      jaw.rotation.x = caw * 0.6 + c * 0.25;
      bird.rotation.x = fx.calling * 0.1 + caw * 0.1 - hop * 0.25;
      // a wing shrug every few seconds, half open and flicking when startled, a full spread when glad
      const shrug = Math.max(0, Math.sin(t * 0.7 + 0.5) * Math.sin(t * 0.29) - 0.8) / 0.2;
      const spread = ease(Math.min(1, fx.glad * 1.6 + hop * 0.9));
      const flap = fx.glad > 0.05 || hop > 0.05 ? Math.sin(t * 13) * 0.25 * spread : 0;
      const flare = c * 0.7 + hop * 0.5;
      for (const [wing, s] of [[wingL, -1], [wingR, 1]] as const) {
        wing.rotation.x = shrug * 0.3 + flap + flare * 0.25 + Math.sin(t * 24) * 0.12 * c;
        wing.rotation.y = -s * (Math.PI / 2 - 0.15) * spread;
        wing.rotation.z = s * (Math.PI / 2) * spread + s * flare * 0.55;
      }
      bird.position.y = STUMP_HEIGHT + fx.glad * 0.08 + Math.abs(Math.sin(t * 9)) * 0.04 * fx.glad + hop * 0.3;
      bird.position.z = -0.06 * Math.min(1, c * 2);
    },
  };
}
