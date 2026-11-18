/** A ruby-throated hummingbird, hovering: emerald back, ruby throat, long thin bill, blurred wings, a soft glint. */
import * as THREE from 'three/webgpu';
import { blob, hex, merge, paint, smooth, tube, type Paint } from './animalGeometry';
import { ease, material, part, type Rig } from './animalRig';

const EMERALD = hex(0x2f9a56);
const CROWN = hex(0x3fae5c);
const BELLY = hex(0xdcdbd0);
const RUBY = hex(0xd0183a);
const BILL = hex(0x1b1b1b);
const TAIL = hex(0x2b4a2a);
const TAIL_TIP = hex(0xe6e6dc);
const EYE = hex(0x080808);
const SCALE = 2.6;
const HOVER_HEIGHT = 1.3;
const LEAN = -0.65;

const plumage: Paint = (p, n, out) => {
  out.lerpColors(BELLY, EMERALD, smooth(-0.15, 0.25, n.y));
  out.lerp(CROWN, smooth(0.025, 0.04, p.z) * smooth(0.3, 0.8, n.y));
  // the gorget wraps the throat and upper chest
  out.lerp(RUBY, smooth(0.013, 0.02, p.z) * smooth(0.2, -0.2, n.y));
};
const feathered = (g: THREE.BufferGeometry) => paint(g, plumage);

function bodyGeometry() {
  const parts: THREE.BufferGeometry[] = [
    feathered(tube([[0, 0, -0.035], [0, 0, -0.022], [0, 0, 0], [0, 0.001, 0.02], [0, 0.002, 0.03]], [0.003, 0.01, 0.0125, 0.011, 0.006], { sides: 12 })),
    feathered(blob([0.0095, 0.0095, 0.011], [0, 0.004, 0.035], [0, 0, 0], 12)),
    paint(tube([[0, 0.002, 0.044], [0, 0.001, 0.062], [0, -0.002, 0.082]], [0.003, 0.002, 0.0006], { sides: 6, density: 4 }), (_p, _n, out) => out.copy(BILL)),
  ];
  const tail: Paint = (p, _n, out) => out.copy(TAIL).lerp(TAIL_TIP, smooth(-0.056, -0.064, p.z));
  for (const s of [-1, 1]) {
    parts.push(paint(blob([0.0022, 0.0022, 0.0022], [s * 0.0075, 0.007, 0.037], [0, 0, 0], 6), (_p, _n, out) => out.copy(EYE)));
    parts.push(paint(tube([[0, -0.001, -0.028], [s * 0.004, -0.002, -0.05], [s * 0.007, -0.004, -0.068]], [0.006, 0.005, 0.0015], { flat: 2.5, sides: 6, density: 3 }), tail));
  }
  parts.push(paint(tube([[0, 0, -0.03], [0, -0.002, -0.058]], [0.006, 0.001], { flat: 2.5, sides: 6, density: 3 }), tail));
  return merge(parts);
}

/** a fan of faint colour across the wing's sweep, brightest at the root and fading at the edges */
function wingBlur() {
  const rings = [0.006, 0.03, 0.058];
  const steps = 9;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < rings.length; i++) {
    for (let j = 0; j < steps; j++) {
      const sweep = (j / (steps - 1) - 0.5) * 1.5;
      const r = rings[i] ?? 0;
      positions.push(Math.cos(sweep) * r, Math.sin(sweep) * r, -0.012 * (r / 0.058));
      const alpha = (1 - Math.abs(sweep) / 0.8) * (i === 0 ? 0.35 : i === 1 ? 0.28 : 0.06);
      colors.push(0.86, 0.9, 0.86, Math.max(0, alpha));
    }
  }
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < steps - 1; j++) {
      const a = i * steps + j;
      indices.push(a, a + 1, a + steps, a + 1, a + steps + 1, a + steps);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geo.setIndex(indices);
  return geo;
}

function glintTexture() {
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - size / 2 + 0.5, y - size / 2 + 0.5) / (size / 2);
      const a = Math.pow(Math.max(0, 1 - d), 2.2);
      data.set([255, 236, 190, Math.round(a * 255)], (y * size + x) * 4);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function hummingbird(): Rig {
  const mat = material(0.35);
  const root = new THREE.Group();
  root.scale.setScalar(SCALE);
  const pitch = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const body = part(bodyGeometry(), mat);
  bodyGroup.add(body);
  const blurMat = new THREE.MeshBasicNodeMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const blurGeo = wingBlur();
  const wing = (s: number) => {
    const w = new THREE.Mesh(blurGeo, blurMat);
    w.position.set(s * 0.008, 0.01, 0.006);
    w.scale.x = s;
    bodyGroup.add(w);
    return w;
  };
  const wingL = wing(-1);
  const wingR = wing(1);
  const glint = new THREE.Sprite(
    new THREE.SpriteNodeMaterial({ map: glintTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffe2a0 }),
  );
  glint.scale.setScalar(0.12);
  glint.position.set(0, 0.0, 0.02);
  bodyGroup.add(glint);
  pitch.add(bodyGroup);
  root.add(pitch);

  return {
    root,
    baseY: HOVER_HEIGHT,
    tick(t, _dt, fx) {
      // hovers in a slow figure of eight; backs away from the wrong voice; loops when glad
      const yaw = root.rotation.y;
      const back = fx.confused * 1.2;
      root.position.x += Math.sin(t * 0.9) * 0.35 - Math.sin(yaw) * back;
      root.position.z += Math.sin(t * 1.8) * 0.18 - Math.cos(yaw) * back;
      const bob = Math.sin(t * 2.3) * 0.06;
      const e = fx.glad > 0 ? ease(fx.progress) : 0;
      const loop = fx.glad > 0.001 ? 2 * Math.PI * e : 0;
      const radius = 0.4;
      root.position.y += (bob + radius * (1 - Math.cos(loop)) * (fx.glad > 0.001 ? 1 : 0));
      root.position.x += Math.sin(yaw) * radius * Math.sin(loop) * (fx.glad > 0.001 ? 1 : 0);
      root.position.z += Math.cos(yaw) * radius * Math.sin(loop) * (fx.glad > 0.001 ? 1 : 0);
      pitch.rotation.x = -loop;
      bodyGroup.rotation.x = LEAN + Math.sin(t * 1.7) * 0.05 - fx.confused * 0.25 - fx.calling * 0.15;
      // wing blur: the sweep shimmers rather than flaps, which at frame rate would only strobe
      const shimmer = 0.15 * Math.sin(t * 61);
      wingL.rotation.z = -(0.45 + shimmer);
      wingR.rotation.z = 0.45 + shimmer;
      const quiver = 1 + fx.calling * 0.07 * Math.abs(Math.sin(t * 30));
      body.scale.set(quiver, quiver, quiver);
      glint.material.opacity = 0.22 + 0.18 * Math.sin(t * 2.7) + fx.calling * 0.35 + fx.glad * 0.3;
    },
  };
}
