/**
 * The bookstore at closing time (PRODUCT_SPEC §5.1, DESIGN_SYSTEM §7): wood shelves full of books, readable Austen
 * spines, the staff pick face-out, a counter with the donation box, a reading nook, and low golden light through the
 * windows. Built from primitives and canvas-drawn spines; no downloaded assets.
 */
import * as THREE from 'three/webgpu';
import { mulberry32 } from '../core/random';
import { BOOK_COLORS, box, PLASTER, SHELF_HEIGHTS, std, titledBook, titleTexture, titleTextureCard, WOOD, WOOD_DARK, grannyCoverTexture } from './shopMeshes';
import { buildClosingProps, type ShopLamp } from './closingUp';
import type { ClosingTask } from '@/game/story/state';
import type { ShopTarget } from '@/game/EngineApi';
import { ARMCHAIR, AUSTEN, BOOKCASES, CASE_DEPTH, COUNTER, DISPLAY_TABLE, DONATION_BOX, ORIGIN, RETURNS, ROOM, STAFF_PICK, WINDOWS, type Bookcase, type Rect } from './layout';

function bookcase(group: THREE.Group, c: Bookcase, rand: () => number, books: { matrix: THREE.Matrix4; color: THREE.Color }[]) {
  const r = c.rect;
  const cx = (r.x0 + r.x1) / 2;
  const cz = (r.z0 + r.z1) / 2;
  const w = r.x1 - r.x0;
  const d = r.z1 - r.z0;
  const alongX = c.face.startsWith('z');
  const length = alongX ? w : d;
  const wood = std(WOOD, 0.75);
  // back panel, sides, shelves
  const sign = c.face.endsWith('+') ? 1 : -1;
  const back = alongX ? box(w, 2.6, 0.03, std(WOOD_DARK), cx, 1.3, cz - sign * (d / 2 - 0.015)) : box(0.03, 2.6, d, std(WOOD_DARK), cx - sign * (w / 2 - 0.015), 1.3, cz);
  group.add(back);
  for (const end of [-1, 1]) group.add(alongX ? box(0.05, 2.6, d, wood, cx + end * (w / 2 - 0.025), 1.3, cz) : box(w, 2.6, 0.05, wood, cx, 1.3, cz + end * (d / 2 - 0.025)));
  for (const y of [...SHELF_HEIGHTS.map((h) => h - 0.02), 2.6]) group.add(alongX ? box(w, 0.035, d, wood, cx, y, cz) : box(w, 0.035, d, wood, cx, y, cz));
  // books: a run of varied spines per shelf, with the odd gap and leaning book
  const q = new THREE.Quaternion();
  for (const y of SHELF_HEIGHTS) {
    let t = -length / 2 + 0.09;
    while (t < length / 2 - 0.1) {
      const thick = 0.025 + rand() * 0.035;
      const tall = 0.2 + rand() * 0.1;
      const deep = 0.15 + rand() * 0.06;
      if (rand() < 0.06) {
        t += 0.06 + rand() * 0.1;
        continue;
      }
      // leave room for the titled Austen row at eye level beside each return spot
      const wx = alongX ? cx + t : cx;
      const wz = alongX ? cz : cz + t;
      if (Math.abs(y - 1.42) < 0.01 && RETURNS.some((r) => Math.hypot(r.shelf.x - wx, r.shelf.z - wz) < 0.62)) {
        t += thick;
        continue;
      }
      const lean = rand() < 0.05 ? (rand() - 0.5) * 0.35 : 0;
      const inset = sign * (CASE_DEPTH / 2 - deep / 2 - 0.02);
      const px = alongX ? cx + t + thick / 2 : cx + inset - sign * 0.0;
      const pz = alongX ? cz + inset : cz + t + thick / 2;
      q.setFromEuler(new THREE.Euler(alongX ? 0 : lean, 0, alongX ? lean : 0));
      const scale = alongX ? new THREE.Vector3(thick, tall, deep) : new THREE.Vector3(deep, tall, thick);
      books.push({ matrix: new THREE.Matrix4().compose(new THREE.Vector3(px, y + tall / 2, pz), q, scale), color: new THREE.Color(BOOK_COLORS[Math.floor(rand() * BOOK_COLORS.length)]!).multiplyScalar(0.75 + rand() * 0.4) });
      t += thick + 0.003;
    }
  }
}

/** where Sage's hands are, in world space, for the book she carries */
export type Hand = { x: number; y: number; z: number; heading: number };

export type Bookstore = {
  group: THREE.Group;
  takeBook(index: number): void;
  /** slide a returned book into its gap on the shelf */
  shelve(index: number, instant?: boolean): void;
  closeUp(task: ClosingTask, instant?: boolean): void;
  /** returns where the target is (room coordinates), or null */
  highlight(target: ShopTarget | null): { x: number; z: number } | null;
  /** show or hide Granny's book on top of the donation box */
  setGrannyBook(visible: boolean): void;
  update(dt: number, hand: Hand): void;
};

export function buildBookstore(): Bookstore {
  const group = new THREE.Group();
  group.name = 'bookstore';
  group.position.set(ORIGIN.x, ORIGIN.y, ORIGIN.z);
  const rand = mulberry32(2026);
  const { halfX, halfZ, height } = ROOM;
  const plaster = std(PLASTER, 0.95);

  // floor: planks drawn once on a canvas
  const planks = document.createElement('canvas');
  planks.width = planks.height = 512;
  const g = planks.getContext('2d')!;
  for (let i = 0; i < 8; i++) {
    const l = 92 + Math.floor(rand() * 26);
    g.fillStyle = `rgb(${l + 30}, ${l - 8}, ${l - 44})`;
    g.fillRect(i * 64, 0, 62, 512);
    g.fillStyle = 'rgba(40, 24, 12, 0.5)';
    g.fillRect(i * 64 + 62, 0, 2, 512);
    g.fillRect(i * 64, Math.floor(rand() * 480), 62, 2);
  }
  const plankTex = new THREE.CanvasTexture(planks);
  plankTex.colorSpace = THREE.SRGBColorSpace;
  plankTex.wrapS = plankTex.wrapT = THREE.RepeatWrapping;
  plankTex.repeat.set(3, 4);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(halfX * 2, halfZ * 2).rotateX(-Math.PI / 2), new THREE.MeshStandardNodeMaterial({ map: plankTex, roughness: 0.55 }));
  floor.receiveShadow = true;
  group.add(floor);
  group.add(box(halfX * 2 + 0.4, 0.2, halfZ * 2 + 0.4, plaster, 0, height + 0.1, 0));
  for (let z = -halfZ + 1.5; z < halfZ; z += 3) group.add(box(halfX * 2, 0.16, 0.2, std(WOOD_DARK), 0, height - 0.08, z));

  // walls; the +x wall has two windows that let the low sun in
  group.add(box(0.2, height, halfZ * 2, plaster, -halfX - 0.1, height / 2, 0));
  group.add(box(halfX * 2, height, 0.2, plaster, 0, height / 2, -halfZ - 0.1));
  group.add(box(halfX * 2, height, 0.2, plaster, 0, height / 2, halfZ + 0.1));
  const sill = 0.95;
  const top = 2.45;
  let from = -halfZ;
  for (const w of [...WINDOWS, null]) {
    const to = w ? w.z - w.width / 2 : halfZ;
    group.add(box(0.2, height, to - from, plaster, halfX + 0.1, height / 2, (from + to) / 2));
    if (!w) break;
    group.add(box(0.2, sill, w.width, plaster, halfX + 0.1, sill / 2, w.z));
    group.add(box(0.2, height - top, w.width, plaster, halfX + 0.1, (height + top) / 2, w.z));
    const frame = std(WOOD_DARK);
    group.add(box(0.1, 0.06, w.width, frame, halfX + 0.02, sill, w.z), box(0.1, 0.06, w.width, frame, halfX + 0.02, top, w.z), box(0.08, top - sill, 0.05, frame, halfX + 0.02, (sill + top) / 2, w.z));
    from = w.z + w.width / 2;
  }
  // the door she will lock behind her, and a rug inside it
  group.add(box(1.0, 2.2, 0.06, std(0x4a3524), 0.4, 1.1, halfZ - 0.03, false));
  group.add(box(2.2, 0.012, 3.0, std(0x7a3b34, 0.95), 0.4, 0.008, 3.2, false));

  const books: { matrix: THREE.Matrix4; color: THREE.Color }[] = [];
  for (const c of BOOKCASES) bookcase(group, c, rand, books);
  const shelfBooks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardNodeMaterial({ roughness: 0.75 }), books.length);
  books.forEach((b, i) => {
    shelfBooks.setMatrixAt(i, b.matrix);
    shelfBooks.setColorAt(i, b.color);
  });
  shelfBooks.castShadow = shelfBooks.receiveShadow = true;
  group.add(shelfBooks);

  // Austen at eye level beside each return spot; the gap between them waits for the returned book
  RETURNS.forEach((r, i) => {
    const c = BOOKCASES[[0, 3, 1][i]!]!;
    const alongX = c.face.startsWith('z');
    const others = AUSTEN.filter((t) => t !== r.title);
    others.forEach((title, k) => {
      const b = titledBook(title, k + i, c.face);
      const off = (k < 2 ? k - 2.6 : k - 1.4) * 0.058;
      b.position.set(r.shelf.x + (alongX ? off : 0), r.shelf.y + 0.15, r.shelf.z + (alongX ? 0 : off));
      b.scale.set(1, 0.92 + ((k * 7) % 3) * 0.04, 1);
      const inset = CASE_DEPTH / 2 - 0.02;
      if (c.face === 'x+') b.position.x -= inset;
      if (c.face === 'x-') b.position.x += inset;
      if (c.face === 'z+') b.position.z -= inset;
      group.add(b);
    });
  });

  // counter, till lamp, donation box with Granny's book on top
  const cc = COUNTER;
  group.add(box(cc.x1 - cc.x0, 0.95, cc.z1 - cc.z0, std(WOOD, 0.6), (cc.x0 + cc.x1) / 2, 0.475, (cc.z0 + cc.z1) / 2));
  group.add(box(cc.x1 - cc.x0 + 0.1, 0.05, cc.z1 - cc.z0 + 0.1, std(WOOD_DARK, 0.4), (cc.x0 + cc.x1) / 2, 0.975, (cc.z0 + cc.z1) / 2));
  group.add(box(0.6, 0.42, 0.45, std(0x8a6a44, 0.9), DONATION_BOX.x, 0.21, DONATION_BOX.z));
  for (let i = 0; i < 4; i++) group.add(box(0.2, 0.05, 0.28, std(BOOK_COLORS[(i * 5) % BOOK_COLORS.length]!), DONATION_BOX.x - 0.12 + (i % 2) * 0.22, 0.45 + Math.floor(i / 2) * 0.05, DONATION_BOX.z, false));
  // box faces: +x, -x, +y (the cover, facing up), -y, +z, -z
  const cloth = std(0x3a281b, 0.9);
  const pages = std(0xe8dcc0, 0.95);
  const grannyCover = new THREE.MeshStandardNodeMaterial({ map: grannyCoverTexture(), roughness: 0.85, emissive: 0x2a1a0c, emissiveIntensity: 0.6 });
  const granny = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.32), [pages, cloth, grannyCover, cloth, pages, pages]);
  granny.position.set(DONATION_BOX.x, 0.57, DONATION_BOX.z + 0.04);
  granny.rotation.x = -0.12;
  granny.castShadow = true;
  granny.rotation.y = 0.3;
  granny.visible = false;
  group.add(granny);

  // the staff pick, face-out on its own table
  const dt = DISPLAY_TABLE;
  group.add(box(dt.x1 - dt.x0, 0.72, dt.z1 - dt.z0, std(WOOD, 0.6), (dt.x0 + dt.x1) / 2, 0.36, (dt.z0 + dt.z1) / 2));
  const cover = new THREE.MeshStandardNodeMaterial({ map: titleTexture(STAFF_PICK.title, STAFF_PICK.author, '#2f4a3a', '#e9d7a8', true), roughness: 0.6 });
  const pick = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.44, 0.045), [std(0x2f4a3a), std(0x2f4a3a), std(0x2f4a3a), std(0x2f4a3a), cover, std(0x2f4a3a)]);
  pick.position.set((dt.x0 + dt.x1) / 2, 0.72 + 0.23, (dt.z0 + dt.z1) / 2);
  pick.rotation.set(-0.2, -0.5, 0);
  pick.castShadow = true;
  group.add(pick);
  const card = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.1), new THREE.MeshStandardNodeMaterial({ map: titleTextureCard('Staff pick: Sage'), roughness: 0.9 }));
  card.position.set((dt.x0 + dt.x1) / 2 - 0.05, 0.78, (dt.z0 + dt.z1) / 2 + 0.3);
  card.rotation.set(-0.5, -0.5, 0);
  group.add(card);

  // reading nook: armchair with a quilt, side lamp, a plant
  const ac = ARMCHAIR;
  const ax = (ac.x0 + ac.x1) / 2;
  const az = (ac.z0 + ac.z1) / 2;
  group.add(box(0.9, 0.42, 0.85, std(0x6a4a3a, 0.95), ax, 0.21, az), box(0.9, 0.62, 0.2, std(0x6a4a3a, 0.95), ax, 0.7, az - 0.35), box(0.7, 0.03, 0.6, std(0xb8607a, 0.95), ax, 0.44, az + 0.05, false));
  const lamps: ShopLamp[] = [];
  for (const [x, y, z] of [[ax - 0.9, 1.45, az], [-2.7, 1.5, 3.9], [-1.5, 2.7, -1.5], [2.6, 2.7, 3.2]] as const) {
    const shadeMaterial = new THREE.MeshStandardNodeMaterial({ color: 0xf2d9a0, emissive: 0xf2b866, emissiveIntensity: 1.3, side: THREE.DoubleSide });
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.2, 14, 1, true), shadeMaterial);
    shade.position.set(x, y, z);
    group.add(shade);
    if (y < 2) group.add(box(0.03, y - 0.1, 0.03, std(0x2a2018), x, (y - 0.1) / 2, z, false));
    const light = new THREE.PointLight(0xffc98a, 5, 7.5, 1.6);
    light.position.set(x, y - 0.1, z);
    group.add(light);
    lamps.push({ light, shade: shadeMaterial, level: 1, target: 1 });
  }
  for (const [x, z] of [[3.9, -5.3], [-3.9, 5.3]] as const) {
    group.add(box(0.3, 0.3, 0.3, std(0x9a5a3a), x, 0.15, z));
    const leaves = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8).scale(1, 1.3, 1), std(0x4a6a3c, 0.9));
    leaves.position.set(x, 0.72, z);
    leaves.castShadow = true;
    group.add(leaves);
  }

  const props = buildClosingProps(group, lamps);
  let time = 0;
  return {
    group,
    takeBook: props.takeBook,
    shelve: props.shelve,
    closeUp: props.closeUp,
    highlight: props.highlight,
    setGrannyBook(visible) {
      granny.visible = visible;
    },
    update(dt, hand) {
      time += dt;
      lamps.forEach((l, i) => {
        l.level += (l.target - l.level) * (1 - Math.exp(-dt * 6));
        l.light.intensity = (5 + Math.sin(time * 1.3 + i) * 0.12) * l.level;
        l.shade.emissiveIntensity = 0.06 + 1.24 * l.level;
      });
      props.update(dt, time, hand);
    },
  };
}

export type { Rect };
