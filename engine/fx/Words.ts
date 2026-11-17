/**
 * Her own words as light (PRODUCT_SPEC §5.4.4): what she wrote appears in her handwriting in front of her, as if
 * lifted off the page, then word by word rises, drifts down to the water and sinks into the creek bed.
 * Each word is a camera-facing sprite drawn once on a canvas; nothing is allocated per frame.
 */
import * as THREE from 'three/webgpu';
import { mulberry32 } from '../core/random';
import { wordPieces } from './wordPieces';

const EMBER = '#f2c46d';
const INK = '#fff3d6';
/** the page: lines no wider than this, in metres */
const LINE_METRES = 1.5;
const WORD_HEIGHT = 0.2;
const ROW_METRES = 0.22;
const SPACE_METRES = 0.06;
const APPEAR_SECONDS = 0.6;
const HOLD_SECONDS = 1.1;
const RISE_SECONDS = 0.8;
const TRAVEL_SECONDS = 2.2;
const SINK_SECONDS = 0.7;

type Word = {
  sprite: THREE.Sprite;
  material: THREE.SpriteNodeMaterial;
  page: THREE.Vector3;
  lifted: THREE.Vector3;
  water: THREE.Vector3;
  bed: THREE.Vector3;
  leaveAt: number;
  sway: number;
};

/** the handwriting font the page uses (next/font exposes its family as a CSS variable) */
function handFamily(): string {
  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-hand').trim();
  return family ? `${family}, Georgia, serif` : 'Georgia, serif';
}

/** `aspect` is the whole canvas (with its glow margin); `inkAspect` is the letters alone, for spacing */
function wordTexture(text: string, family: string): { texture: THREE.CanvasTexture; aspect: number; inkAspect: number } {
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d')!; // a fresh canvas always has a 2d context
  const font = `500 84px ${family}`;
  g.font = font;
  const ink = Math.ceil(g.measureText(text).width);
  const width = ink + 48;
  canvas.width = width;
  canvas.height = 128;
  g.font = font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = EMBER;
  g.shadowBlur = 22;
  g.fillStyle = INK;
  g.fillText(text, width / 2, 66);
  g.shadowBlur = 6;
  g.fillText(text, width / 2, 66);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return { texture, aspect: width / 128, inkAspect: ink / 128 };
}

const smooth = (t: number) => {
  const k = THREE.MathUtils.clamp(t, 0, 1);
  return k * k * (3 - 2 * k);
};

export class Words {
  readonly group = new THREE.Group();
  private words: Word[] = [];
  private clock = 0;
  private readonly rand = mulberry32(7);
  private readonly tmp = new THREE.Vector3();

  constructor() {
    this.group.name = 'words';
  }

  /**
   * Her text appears as a page in front of her (`page` centre, `right` along the lines), then goes to the water
   * around `water` (a point on the surface), spread `spread` metres along `along`, finishing within `seconds`.
   */
  async release(text: string, page: THREE.Vector3, right: THREE.Vector3, water: THREE.Vector3, along: THREE.Vector3, spread: number, seconds: number) {
    this.clear();
    const family = handFamily();
    // the font is usually loaded by the journal already; wait briefly if not, and draw with the fallback otherwise
    await Promise.race([document.fonts.load(`500 84px ${family}`), new Promise((r) => setTimeout(r, 400))]).catch(() => undefined);
    const pieces = wordPieces(text);
    const travel = RISE_SECONDS + TRAVEL_SECONDS + SINK_SECONDS;
    const stagger = Math.min(0.2, Math.max(0.04, (seconds - APPEAR_SECONDS - HOLD_SECONDS - travel) / Math.max(1, pieces.length)));
    this.clock = 0;
    // set the words like a page: fill each line up to LINE_METRES, then centre every line
    const drawn = pieces.map((piece) => {
      const { texture, aspect, inkAspect } = wordTexture(piece, family);
      return { texture, size: WORD_HEIGHT * aspect, width: WORD_HEIGHT * inkAspect };
    });
    const lines: number[][] = [[]];
    let used = 0;
    drawn.forEach((d, i) => {
      const line = lines[lines.length - 1]!;
      if (line.length && used + d.width > LINE_METRES) {
        lines.push([i]);
        used = d.width + SPACE_METRES;
      } else {
        line.push(i);
        used += d.width + SPACE_METRES;
      }
    });
    const pagePoints: THREE.Vector3[] = [];
    lines.forEach((line, row) => {
      const width = line.reduce((sum, i) => sum + drawn[i]!.width, 0) + SPACE_METRES * (line.length - 1);
      let x = -width / 2;
      for (const i of line) {
        const w = drawn[i]!.width;
        pagePoints[i] = page
          .clone()
          .addScaledVector(right, x + w / 2)
          .setY(page.y + ((lines.length - 1) / 2 - row) * ROW_METRES);
        x += w + SPACE_METRES;
      }
    });
    drawn.forEach(({ texture, size }, i) => {
      const material = new THREE.SpriteNodeMaterial({ map: texture, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
      const sprite = new THREE.Sprite(material);
      sprite.scale.set(size, WORD_HEIGHT, 1);
      const r = this.rand;
      const pagePoint = pagePoints[i]!;
      const lifted = pagePoint.clone().add(new THREE.Vector3((r() - 0.5) * 0.6, 0.4 + r() * 0.5, (r() - 0.5) * 0.6));
      const waterPoint = water.clone().addScaledVector(along, (i / Math.max(1, drawn.length - 1) - 0.5) * spread + (r() - 0.5) * 0.8);
      waterPoint.x += (r() - 0.5) * 0.8;
      const bed = waterPoint.clone().setY(waterPoint.y - 0.45);
      sprite.position.copy(pagePoint);
      this.group.add(sprite);
      this.words.push({ sprite, material, page: pagePoint, lifted, water: waterPoint, bed, leaveAt: APPEAR_SECONDS + HOLD_SECONDS + i * stagger, sway: r() * Math.PI * 2 });
    });
  }

  update(dt: number) {
    if (!this.words.length) return;
    this.clock += dt;
    const t = this.clock;
    let alive = 0;
    for (const w of this.words) {
      const local = t - w.leaveAt;
      const p = w.sprite.position;
      let opacity = smooth(t / APPEAR_SECONDS);
      if (local <= 0) {
        // on the page, breathing a little
        p.copy(w.page).setY(w.page.y + Math.sin(t * 2 + w.sway) * 0.006);
      } else if (local < RISE_SECONDS) {
        p.lerpVectors(w.page, w.lifted, smooth(local / RISE_SECONDS));
      } else if (local < RISE_SECONDS + TRAVEL_SECONDS) {
        // an arc that hangs over the water, then lowers onto it
        const k = smooth((local - RISE_SECONDS) / TRAVEL_SECONDS);
        p.lerpVectors(w.lifted, w.water, k);
        p.y += Math.sin(k * Math.PI) * 0.6;
        this.tmp.set(Math.sin(t * 1.7 + w.sway), 0, Math.cos(t * 1.3 + w.sway)).multiplyScalar(0.08 * Math.sin(k * Math.PI));
        p.add(this.tmp);
      } else {
        // into the creek bed, dimming as it goes
        const k = (local - RISE_SECONDS - TRAVEL_SECONDS) / SINK_SECONDS;
        p.lerpVectors(w.water, w.bed, smooth(k));
        opacity *= 1 - smooth(k);
      }
      w.material.opacity = opacity;
      w.sprite.visible = opacity > 0.001;
      if (local < RISE_SECONDS + TRAVEL_SECONDS + SINK_SECONDS) alive++;
    }
    if (!alive) this.clear();
  }

  private clear() {
    for (const w of this.words) {
      this.group.remove(w.sprite);
      w.material.map?.dispose();
      w.material.dispose();
    }
    this.words = [];
  }
}
