/** A white-tailed doe, about a metre at the shoulder: lathed-style tubes for body, neck, head and legs. */
import * as THREE from 'three/webgpu';
import { blob, hex, merge, paint, smooth, tube, type Paint } from './animalGeometry';
import { material, part, within, type Rig } from './animalRig';

type V3 = readonly [number, number, number];
const TAWNY = hex(0xb07a4c);
const BACK = hex(0x9a683e);
const BELLY = hex(0xe7d7bf);
const CREAM = hex(0xf3ede0);
const LOWER_LEG = hex(0xa58a66);
const HOOF = hex(0x2a211c);
const NOSE = hex(0x2b211d);
const EAR_INNER = hex(0xdcc0aa);
const EYE = hex(0x120c0a);

const coat: Paint = (p, n, out) => {
  out.lerpColors(TAWNY, BACK, smooth(0.2, 0.9, n.y));
  out.lerp(BELLY, smooth(-0.15, -0.65, n.y));
  out.lerp(CREAM, smooth(-0.46, -0.5, p.z));
};

const NECK: V3 = [0, 0.94, 0.36];
const HEAD: V3 = [0, 1.3, 0.62];
const FORE_HIP: V3 = [0, 0.72, 0.3];
const HIND_HIP: V3 = [0, 0.74, -0.36];
const TAIL: V3 = [0, 0.87, -0.49];
const BODY: V3 = [0, 0.78, 0];

function torsoGeometry() {
  const parts = [
    paint(
      tube(
        [[0, 0.77, -0.5], [0, 0.8, -0.42], [0, 0.805, -0.2], [0, 0.78, 0.05], [0, 0.78, 0.3], [0, 0.82, 0.42], [0, 0.86, 0.5]],
        [0.008, 0.16, 0.195, 0.215, 0.225, 0.17, 0.05],
        { flat: 0.78, sides: 20, density: 9 },
      ),
      coat,
    ),
  ];
  parts.push(paint(blob([0.15, 0.19, 0.14], [0, 0.77, 0.38]), coat));
  for (const s of [-1, 1]) {
    parts.push(paint(blob([0.07, 0.15, 0.15], [s * 0.075, 0.71, -0.34]), coat));
    parts.push(paint(blob([0.06, 0.14, 0.12], [s * 0.08, 0.74, 0.28]), coat));
  }
  return merge(parts);
}

function neckGeometry() {
  const throat: Paint = (p, n, out) => {
    coat(p, n, out);
    out.lerp(CREAM, smooth(0.55, 0.75, -n.y * 0.8 + n.z * 0.5) * smooth(1.08, 1.16, p.y) * smooth(0.62, 0.55, Math.abs(p.x) + 0.5));
  };
  return paint(
    tube([[0, 0.84, 0.2], [0, 0.95, 0.35], [0, 1.1, 0.48], [0, 1.22, 0.57], [0, 1.3, 0.62]], [0.12, 0.1, 0.085, 0.07, 0.066], { flat: 0.85, sides: 14 }),
    throat,
  );
}

function headGeometry() {
  const face: Paint = (p, n, out) => {
    coat(p, n, out);
    out.lerp(CREAM, smooth(-0.3, -0.7, n.y) * smooth(0.8, 0.88, p.z) * 0.6);
    out.lerp(NOSE, smooth(0.9, 0.925, p.z));
  };
  const parts = [
    paint(
      tube([[0, 1.312, 0.6], [0, 1.305, 0.69], [0, 1.255, 0.8], [0, 1.215, 0.885], [0, 1.208, 0.94]], [0.066, 0.07, 0.052, 0.036, 0.001], {
        flat: 0.85,
        sides: 14,
      }),
      face,
    ),
  ];
  for (const s of [-1, 1]) {
    parts.push(paint(blob([0.016, 0.016, 0.014], [s * 0.056, 1.337, 0.725], [0, 0, 0], 10), (_p, _n, out) => out.copy(EYE)));
  }
  return merge(parts);
}

function earGeometry(side: number) {
  const turn: V3 = [-0.2, 0, -side * 0.85];
  const dir = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(turn[0], turn[1], turn[2], 'YXZ')).multiplyScalar(0.085);
  const g = blob([0.017, 0.1, 0.05], [dir.x, dir.y, dir.z], turn, 12);
  return paint(g, (_p, n, out) => {
    out.copy(TAWNY).lerp(BACK, 0.4);
    out.lerp(EAR_INNER, smooth(0.15, 0.6, n.z));
  });
}

function tailGeometry() {
  return paint(blob([0.04, 0.11, 0.03], [0, -0.1, -0.015], [-0.25, 0, 0], 12), (p, n, out) => {
    out.copy(CREAM);
    out.lerp(TAWNY, smooth(-0.1, -0.7, n.z) * smooth(-0.2, -0.05, p.y));
  });
}

function legsGeometry(joints: (s: number) => V3[], radii: number[]) {
  const legs: Paint = (p, n, out) => {
    coat(p, n, out);
    out.lerp(LOWER_LEG, smooth(0.42, 0.28, p.y));
    out.lerp(HOOF, smooth(0.05, 0.03, p.y));
  };
  return merge([-1, 1].map((s) => paint(tube(joints(s), radii, { sides: 9 }), legs)));
}

export function deer(): Rig {
  const mat = material(0.82);
  const root = new THREE.Group();
  const body = part(torsoGeometry(), mat, BODY);
  const neck = part(neckGeometry(), mat, NECK);
  const head = within(part(headGeometry(), mat, HEAD), NECK, HEAD);
  const ears = [-1, 1].map((s) => {
    const ear = part(earGeometry(s), mat);
    return within(ear, HEAD, [s * 0.05, 1.36, 0.635]);
  });
  const tail = part(tailGeometry(), mat, [0, 0, 0]);
  tail.position.set(TAIL[0], TAIL[1], TAIL[2]);
  const front = part(
    legsGeometry(
      (s) => [[s * 0.09, 0.72, 0.3], [s * 0.09, 0.55, 0.28], [s * 0.085, 0.3, 0.31], [s * 0.085, 0.07, 0.32], [s * 0.085, 0.02, 0.335], [s * 0.085, 0.003, 0.345]],
      [0.075, 0.055, 0.032, 0.024, 0.027, 0.01],
    ),
    mat,
    FORE_HIP,
  );
  const hind = part(
    legsGeometry(
      (s) => [[s * 0.095, 0.74, -0.36], [s * 0.1, 0.52, -0.26], [s * 0.085, 0.3, -0.4], [s * 0.085, 0.07, -0.375], [s * 0.085, 0.02, -0.355], [s * 0.085, 0.003, -0.345]],
      [0.1, 0.062, 0.034, 0.022, 0.026, 0.01],
    ),
    mat,
    HIND_HIP,
  );
  head.add(...ears);
  neck.add(head);
  root.add(body, neck, tail, front, hind);

  const [earL, earR] = ears as [THREE.Object3D, THREE.Object3D];
  return {
    root,
    baseY: 0,
    tick(t, _dt, fx) {
      const breath = Math.sin(t * 1.7);
      body.scale.set(1 + 0.008 * breath, 1 + 0.014 * breath, 1);
      // grazing glance; head lifts when glad or calling; shakes at the wrong voice
      neck.rotation.x = 0.12 + Math.sin(t * 0.4) * 0.07 - fx.calling * 0.5 - fx.glad * 0.3 + fx.confused * 0.1;
      neck.rotation.y = Math.sin(t * 0.23) * 0.3 * (1 - fx.calling);
      head.rotation.y = Math.sin(t * 0.7) * 0.12 + Math.sin(t * 22) * 0.55 * fx.confused;
      head.rotation.x = -fx.calling * 0.2;
      const throat = fx.calling * Math.abs(Math.sin(t * 13));
      neck.scale.set(1 + 0.08 * throat, 1, 1 + 0.08 * throat);
      // an ear flick every few seconds, each ear on its own beat
      const flickL = Math.max(0, Math.sin(t * 0.9 + 1.3) * Math.sin(t * 0.37) - 0.7) / 0.3;
      const flickR = Math.max(0, Math.sin(t * 0.8 + 4.1) * Math.sin(t * 0.43 + 2) - 0.7) / 0.3;
      earL.rotation.z = 0.12 + Math.sin(t * 38) * 0.3 * flickL + fx.calling * 0.15;
      earR.rotation.z = -0.12 - Math.sin(t * 41) * 0.3 * flickR - fx.calling * 0.15;
      earL.rotation.x = earR.rotation.x = -fx.glad * 0.2;
      // tail twitch, and the white flag raised in a flick when glad
      const twitch = Math.max(0, Math.sin(t * 0.6 + 0.5) * Math.sin(t * 0.21) - 0.75) / 0.25;
      tail.rotation.x = 0.15 * Math.sin(t * 30) * twitch + fx.glad * (1.9 + Math.sin(t * 16) * 0.25);
      // one bound: up and over, legs tucking
      const hop = fx.glad;
      root.position.y += hop * 0.42;
      front.rotation.x = hop * 0.8;
      hind.rotation.x = -hop * 0.7;
    },
  };
}
