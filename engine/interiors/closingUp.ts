/**
 * The bookstore's closing-up props (DECISIONS E12): the returns cart and the books Sage carries back to their gaps,
 * the door sign, the light switch, and a soft ember light that shows the one thing to do next.
 */
import * as THREE from 'three/webgpu';
import type { ShopTarget } from '@/game/EngineApi';
import type { ClosingTask } from '@/game/story/state';
import { BOOKCASES, CART, CASE_DEPTH, CLOSING_SPOTS, DONATION_BOX, ORIGIN, RETURNS } from './layout';
import { box, std, titledBook, WOOD, WOOD_DARK } from './shopMeshes';

export type ShopLamp = { light: THREE.PointLight; shade: THREE.MeshStandardNodeMaterial; level: number; target: number };
type Hand = { x: number; y: number; z: number; heading: number };
type Returned = { mesh: THREE.Mesh; rest: THREE.Vector3; shelf: THREE.Vector3; shelfYaw: number; held: boolean; t: number; from: THREE.Vector3; fromYaw: number; moving: boolean };

/** which bookcase each returned book belongs to (RETURNS order) */
const RETURN_CASES = [0, 3, 1] as const;
/** the reading lamp is the first lamp; the ceiling lights are the last two; the counter lamp stays on */
const READING_LAMP = 0;
const CEILING_LAMPS = [2, 3];
const SHELVE_SECONDS = 0.9;
const HELD_SCALE = 1.3;
const EMBER = 0xf2c46d;

function signTexture(word: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const g = canvas.getContext('2d')!; // a fresh canvas always has a 2d context
  g.fillStyle = '#2f4a3a';
  g.fillRect(0, 0, 512, 256);
  g.strokeStyle = '#e9d7a8';
  g.lineWidth = 8;
  g.strokeRect(18, 18, 476, 220);
  g.fillStyle = '#f5eedd';
  g.font = 'italic 600 112px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(word, 256, 134);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

export function buildClosingProps(group: THREE.Group, lamps: ShopLamp[]) {
  // the cart: two shelves on legs, a step from where she starts
  const cx = (CART.x0 + CART.x1) / 2;
  const cz = (CART.z0 + CART.z1) / 2;
  const w = CART.x1 - CART.x0;
  const d = CART.z1 - CART.z0;
  const wood = std(WOOD, 0.7);
  group.add(box(w, 0.04, d, wood, cx, 0.32, cz), box(w, 0.04, d, wood, cx, 0.78, cz));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) group.add(box(0.04, 0.8, 0.04, std(WOOD_DARK), cx + sx * (w / 2 - 0.03), 0.4, cz + sz * (d / 2 - 0.03), false));
  for (let i = 0; i < 5; i++) group.add(box(0.2, 0.05, 0.28, std([0x6b2d2a, 0x2f4a3a, 0x7a5a2a, 0x283a5a, 0x4a2f4a][i]!), cx + (i % 2 ? 0.05 : -0.04), 0.36 + i * 0.05, cz + 0.2, false));

  // the three returns, standing on the cart's top shelf with their spines toward her
  const returned: Returned[] = RETURNS.map((r, i) => {
    const c = BOOKCASES[RETURN_CASES[i]!]!;
    const mesh = titledBook(r.title, i + 3, c.face);
    const shelf = new THREE.Vector3(r.shelf.x, r.shelf.y + 0.15, r.shelf.z);
    const inset = CASE_DEPTH / 2 - 0.02;
    if (c.face === 'x+') shelf.x -= inset;
    if (c.face === 'x-') shelf.x += inset;
    if (c.face === 'z+') shelf.z -= inset;
    const rest = new THREE.Vector3(cx, 0.8 + 0.15, cz - 0.25 + i * 0.07);
    const shelfYaw = mesh.rotation.y;
    mesh.position.copy(rest);
    mesh.rotation.y = Math.PI / 2;
    group.add(mesh);
    return { mesh, rest, shelf, shelfYaw, held: false, t: 0, from: new THREE.Vector3(), fromYaw: 0, moving: false };
  });

  // the sign hangs inside the door; it turns over on its cord
  const sign = new THREE.Group();
  const spot = CLOSING_SPOTS.sign.at;
  sign.position.set(spot.x, spot.y, spot.z);
  const face = (word: string, yaw: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.2), new THREE.MeshStandardNodeMaterial({ map: signTexture(word), roughness: 0.8 }));
    m.rotation.y = yaw;
    return m;
  };
  sign.add(face('Open', Math.PI), face('Closed', 0));
  sign.children[1]!.position.z = 0.004;
  sign.children[0]!.position.z = -0.004;
  const cord = box(0.005, 0.22, 0.005, std(0x2a2018), 0, 0.2, 0, false);
  sign.add(cord);
  group.add(sign);
  let signTurn = { t: 1, from: 0, to: 0 };

  // the switch plate by the door, for the ceiling lights
  const sw = CLOSING_SPOTS.lights.at;
  group.add(box(0.1, 0.16, 0.02, std(0xd8cbb0, 0.5), sw.x, sw.y, sw.z - 0.01, false));
  const toggle = box(0.025, 0.05, 0.02, std(0x8a7a5a, 0.4), sw.x, sw.y + 0.015, sw.z - 0.025, false);
  group.add(toggle);

  // one soft ember light that sits by whatever comes next; the gap glows from within when she holds its book
  const halo = new THREE.PointLight(EMBER, 0, 1.6, 1.4);
  group.add(halo);
  const gapGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.26), new THREE.MeshBasicNodeMaterial({ color: EMBER, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  group.add(gapGlow);
  let target: ShopTarget | null = null;

  const local = new THREE.Vector3();
  return {
    takeBook(index: number) {
      const r = returned[index];
      if (r) r.held = true;
    },
    shelve(index: number, instant = false) {
      const r = returned[index];
      if (!r) return;
      r.held = false;
      r.from.copy(r.mesh.position);
      r.fromYaw = r.mesh.rotation.y;
      r.t = instant ? 1 : 0;
      r.moving = true;
      if (instant) {
        r.mesh.position.copy(r.shelf);
        r.mesh.rotation.set(0, r.shelfYaw, 0);
      }
    },
    closeUp(task: ClosingTask, instant = false) {
      if (task === 'sign') signTurn = { t: instant ? 1 : 0, from: sign.rotation.y, to: Math.PI };
      const off = task === 'readingLamp' ? [READING_LAMP] : task === 'lights' ? CEILING_LAMPS : [];
      for (const i of off) {
        const lamp = lamps[i];
        if (!lamp) continue;
        lamp.target = 0;
        if (instant) lamp.level = 0;
      }
      if (task === 'lights') toggle.position.y = sw.y - 0.015;
    },
    /** lights the next thing and returns where it is, in room coordinates, for the camera to keep in view */
    highlight(next: ShopTarget | null): { x: number; z: number } | null {
      target = next;
      const at = (() => {
        if (!next) return null;
        switch (next.kind) {
          case 'cart':
            return new THREE.Vector3(cx + 0.4, 1.2, cz);
          case 'gap':
            return returned[next.book]?.shelf.clone() ?? null;
          case 'close':
            return new THREE.Vector3().copy(CLOSING_SPOTS[next.task].at).add(new THREE.Vector3(0, 0.2, -0.35));
          case 'donationBox':
            return new THREE.Vector3(DONATION_BOX.x, 1.0, DONATION_BOX.z + 0.3);
        }
      })();
      if (at) halo.position.copy(at);
      const gap = next?.kind === 'gap' ? returned[next.book] : undefined;
      gapGlow.visible = !!gap;
      if (gap) {
        gapGlow.position.copy(gap.shelf);
        gapGlow.rotation.y = gap.shelfYaw;
        // just in front of the back panel, behind where the spine will sit
        gapGlow.translateZ(-0.09);
      }
      return at ? { x: at.x, z: at.z } : null;
    },
    update(dt: number, time: number, hand: Hand) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 2.4);
      halo.intensity += ((target ? 0.5 + pulse * 0.9 : 0) - halo.intensity) * (1 - Math.exp(-dt * 5));
      (gapGlow.material as THREE.MeshBasicNodeMaterial).opacity = 0.25 + pulse * 0.45;
      if (signTurn.t < 1) {
        signTurn.t = Math.min(1, signTurn.t + dt / 0.8);
        // a turn and a little sway as it settles
        const k = smooth(signTurn.t);
        sign.rotation.y = signTurn.from + (signTurn.to - signTurn.from) * k;
        sign.rotation.x = Math.sin(signTurn.t * Math.PI * 3) * 0.12 * (1 - signTurn.t);
      } else sign.rotation.y = signTurn.to;
      for (const r of returned) {
        // a carried book grows a little so its cover colour reads from the follow camera
        const size = r.mesh.scale.x + ((r.held ? HELD_SCALE : 1) - r.mesh.scale.x) * (1 - Math.exp(-dt * 8));
        r.mesh.scale.setScalar(size);
        if (r.held) {
          // carried out to her right and a little ahead, at hip height, spine toward the camera behind her
          const fx = Math.sin(hand.heading);
          const fz = Math.cos(hand.heading);
          local.set(hand.x - ORIGIN.x + fx * 0.22 - fz * 0.34, hand.y - ORIGIN.y + 1.05, hand.z - ORIGIN.z + fz * 0.22 + fx * 0.34);
          r.mesh.position.lerp(local, 1 - Math.exp(-dt * 14));
          r.mesh.rotation.set(0, hand.heading + Math.PI, 0.2);
          continue;
        }
        if (!r.moving || r.t >= 1) continue;
        r.t = Math.min(1, r.t + dt / SHELVE_SECONDS);
        const k = smooth(r.t);
        r.mesh.position.lerpVectors(r.from, r.shelf, k);
        r.mesh.rotation.set(0, r.fromYaw + (r.shelfYaw - r.fromYaw) * k, 0.15 * (1 - k));
      }
    },
  };
}
