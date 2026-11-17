/** Small mesh and texture helpers shared by the bookstore room and its closing-up props. */
import * as THREE from 'three/webgpu';
import type { Bookcase } from './layout';

export const WOOD = 0x5a3d28;
export const WOOD_DARK = 0x3e2a1c;
export const PLASTER = 0xe9dfca;
export const SHELF_HEIGHTS = [0.22, 0.62, 1.02, 1.42, 1.82, 2.22];
export const BOOK_COLORS = [0x6b2d2a, 0x2f4a3a, 0x283a5a, 0x7a5a2a, 0x4a2f4a, 0x8a7a5a, 0x3a3a3a, 0x9a4a3a, 0x556b4a, 0xb9a47a, 0x2d5560, 0x70384a];

export const std = (color: number, roughness = 0.8) => new THREE.MeshStandardNodeMaterial({ color, roughness });

export function box(w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number, shadow = true): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}

/** a book's spine or cover drawn on a canvas: real titles, generic design */
export function titleTexture(title: string, author: string | null, bg: string, fg: string, cover: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = cover ? 512 : 128;
  canvas.height = cover ? 768 : 768;
  const g = canvas.getContext('2d')!;
  g.fillStyle = bg;
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.strokeStyle = fg;
  g.lineWidth = cover ? 6 : 3;
  g.strokeRect(cover ? 28 : 10, cover ? 28 : 16, canvas.width - (cover ? 56 : 20), canvas.height - (cover ? 56 : 32));
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (cover) {
    const words = title.split(' ');
    g.font = '600 64px Georgia, serif';
    words.forEach((w, i) => g.fillText(w, 256, 250 + i * 78));
    g.font = 'italic 34px Georgia, serif';
    if (author) g.fillText(author, 256, 640);
  } else {
    g.translate(64, 384);
    g.rotate(Math.PI / 2);
    g.font = `600 ${title.length > 18 ? 44 : 54}px Georgia, serif`;
    g.fillText(title, 0, 4);
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const SPINE_STYLES: [string, string][] = [['#6b2d2a', '#e9d7a8'], ['#2f4a3a', '#e9d7a8'], ['#283a5a', '#e6e0cc'], ['#7a5a2a', '#f3e8c8'], ['#4a2f4a', '#e9d7a8'], ['#22302a', '#d8c690']];

/** a titled book standing on a shelf, spine toward `face` */
export function titledBook(title: string, style: number, face: Bookcase['face']): THREE.Mesh {
  const [bg, fg] = SPINE_STYLES[style % SPINE_STYLES.length]!;
  const spine = new THREE.MeshStandardNodeMaterial({ map: titleTexture(title, null, bg, fg, false), roughness: 0.7 });
  const plain = std(new THREE.Color(bg).getHex(), 0.7);
  // box: x = thickness, y = height, z = depth; +z face is the spine
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.3, 0.2), [plain, plain, plain, plain, spine, plain]);
  m.rotation.y = { 'z+': 0, 'z-': Math.PI, 'x+': Math.PI / 2, 'x-': -Math.PI / 2 }[face];
  m.castShadow = true;
  return m;
}

export function titleTextureCard(text: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 200;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#f5eedd';
  g.fillRect(0, 0, 512, 200);
  g.fillStyle = '#2b2118';
  g.font = 'italic 56px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 256, 104);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

