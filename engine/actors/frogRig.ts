/** A green frog on a mossy stone: squat body, folded hind legs, raised gold eyes, a pulsing throat. */
import * as THREE from 'three/webgpu';
import { blob, hex, lump, merge, mottle, paint, smooth, tube, type Paint } from './animalGeometry';
import { material, part, type Rig } from './animalRig';

const GREEN = hex(0x6e9140);
const OLIVE = hex(0x4f5f2a);
const LIGHT = hex(0x93ad52);
const BLOTCH = hex(0x37361d);
const BELLY = hex(0xdfe0b0);
const MOUTH = hex(0x2a2a14);
const GOLD = hex(0xd9a931);
const PUPIL = hex(0x0d0d08);
const STONE = hex(0x7b7a72);
const MOSS = hex(0x50702f);
const THROAT = hex(0xe3dfa6);
const SCALE = 2.4;

const skin: Paint = (p, n, out) => {
  out.lerpColors(GREEN, OLIVE, smooth(0.5, 0.7, mottle(p, 150)));
  out.lerp(LIGHT, smooth(0.62, 0.8, mottle(p, 90)) * 0.5);
  out.lerp(BLOTCH, smooth(0.74, 0.82, mottle(p, 260)));
  out.lerp(BELLY, smooth(-0.2, -0.55, n.y));
};

function bodyGeometry() {
  const parts = [
    paint(
      tube([[0, 0.03, -0.05], [0, 0.034, -0.04], [0, 0.038, -0.01], [0, 0.04, 0.02], [0, 0.04, 0.04]], [0.004, 0.028, 0.037, 0.033, 0.022], {
        flat: 1.15,
        sides: 14,
      }),
      skin,
    ),
    paint(blob([0.034, 0.02, 0.034], [0, 0.047, 0.04]), skin),
    paint(blob([0.026, 0.015, 0.022], [0, 0.043, 0.06]), skin),
    // the wide mouth line round the front of the head
    paint(
      tube(
        [[-0.032, 0.04, 0.04], [-0.029, 0.04, 0.056], [-0.019, 0.04, 0.075], [0, 0.04, 0.083], [0.019, 0.04, 0.075], [0.029, 0.04, 0.056], [0.032, 0.04, 0.04]],
        [0.0015, 0.0015, 0.0015, 0.0015, 0.0015, 0.0015, 0.0015],
        { sides: 5, density: 4 },
      ),
      (_p, _n, out) => out.copy(MOUTH),
    ),
  ];
  for (const s of [-1, 1]) {
    // folded hind leg: thigh forward along the flank, shank back, long foot flat in front
    parts.push(paint(tube([[s * 0.03, 0.04, -0.038], [s * 0.048, 0.032, -0.005], [s * 0.056, 0.026, 0.02]], [0.017, 0.015, 0.012], { sides: 9 }), skin));
    parts.push(paint(tube([[s * 0.056, 0.026, 0.02], [s * 0.05, 0.016, -0.012], [s * 0.044, 0.01, -0.04]], [0.012, 0.01, 0.009], { sides: 8 }), skin));
    parts.push(paint(tube([[s * 0.042, 0.005, -0.042], [s * 0.04, 0.004, -0.005], [s * 0.039, 0.003, 0.03]], [0.006, 0.005, 0.003], { sides: 8, flat: 2.2 }), skin));
    for (const dx of [-0.008, 0, 0.008]) parts.push(paint(blob([0.0035, 0.002, 0.007], [s * 0.039 + dx, 0.003, 0.035], [0, dx * 18, 0], 8), skin));
    // short front arm and little hand
    parts.push(paint(tube([[s * 0.024, 0.032, 0.025], [s * 0.032, 0.016, 0.04], [s * 0.033, 0.005, 0.05]], [0.009, 0.007, 0.005], { sides: 8 }), skin));
    for (const dx of [-0.005, 0.005]) parts.push(paint(blob([0.004, 0.002, 0.008], [s * 0.033 + dx, 0.003, 0.058], [0, dx * 25, 0], 8), skin));
  }
  return merge(parts);
}

function eyesGeometry() {
  const parts = [-1, 1].map((s) => {
    const dir = new THREE.Vector3(s * 0.55, 0.2, 0.8).normalize();
    return paint(blob([0.0125, 0.0125, 0.0125], [s * 0.022, 0.064, 0.038], [0, 0, 0], 12), (_p, n, out) => {
      const facing = n.dot(dir);
      out.copy(GREEN).lerp(OLIVE, 0.3);
      out.lerp(GOLD, smooth(0.5, 0.58, facing));
      out.lerp(PUPIL, smooth(0.86, 0.9, facing));
    });
  });
  return merge(parts);
}

export function frog(): Rig {
  const mat = material(0.55);
  const root = new THREE.Group();
  const rock = part(
    paint(lump([0.17, 0.07, 0.14], 0.1, 3).translate(0, 0.012, 0), (p, n, out) => {
      out.copy(STONE).lerp(hex(0x5e5d57), smooth(0.4, 0.7, mottle(p, 40)));
      out.lerp(MOSS, smooth(0.55, 0.85, n.y) * smooth(0.35, 0.65, mottle(p, 25)));
    }),
    material(0.95),
  );
  const sitter = new THREE.Group();
  sitter.scale.setScalar(SCALE);
  sitter.position.y = 0.078;
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.003;
  const body = part(bodyGeometry(), mat, [0, 0.003, 0]);
  body.position.set(0, 0, 0);
  const eyes = part(eyesGeometry(), mat, [0, 0.064, 0.038]);
  eyes.position.set(0, 0.061, 0.038);
  const throatGeo = paint(blob([0.02, 0.014, 0.022], [0, 0, 0], [0, 0, 0], 12), (_p, _n, out) => out.copy(THROAT));
  const throat = part(throatGeo, mat);
  throat.position.set(0, 0.027, 0.058);
  bodyPivot.add(body, eyes, throat);
  sitter.add(bodyPivot);
  root.add(rock, sitter);
  const baseY = sitter.position.y;

  return {
    root,
    baseY: 0,
    tick(t, _dt, fx) {
      const breath = Math.sin(t * 2.2);
      // puffs up at the wrong voice, stretches and squashes through a hop
      const puff = fx.confused;
      const hop = fx.glad;
      bodyPivot.scale.set(1 + 0.02 * breath + puff * 0.5, 1 + 0.03 * breath + puff * 0.42 + hop * 0.22, 1 + 0.02 * breath + puff * 0.5);
      const blink = Math.max(0, Math.sin(t * 0.8 + 1) * Math.sin(t * 0.31) - 0.86) / 0.14;
      eyes.scale.y = 1 - 0.9 * Math.min(1, blink * 6);
      const croak = fx.calling * Math.abs(Math.sin(t * 9));
      const idle = Math.max(0, Math.sin(t * 3.1)) * 0.25;
      const s = 0.7 + idle + croak * 1.5 + puff * 0.5;
      throat.scale.set(s, s, s * (1 + croak * 0.4));
      sitter.rotation.x = -fx.calling * 0.18;
      sitter.position.y = baseY + hop * 0.32;
    },
  };
}
