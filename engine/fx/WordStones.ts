/**
 * The river's lost words (DECISIONS E17): five small glowing stones on the bank, each with its word above it, and a
 * line of five stepping stones at the bend where they belong, in the verse's order. A stone is lifted, carried in her
 * palm with its word over it, and set on its own stepping stone; while she carries one, the stepping stone the next
 * word belongs on glows.
 */
import * as THREE from 'three/webgpu';
import { mix, mx_noise_float, normalWorld, positionLocal, positionWorld, smoothstep, uv, vec3 } from 'three/tsl';
import type { WordStoneLayout } from '@/game/EngineApi';
import { mulberry32 } from '../core/random';
import type { FloatNode, Vec3Node } from '../core/tsl';
import { drainedBy } from '../veg/materials';
import { BEND_HOLLOW, underCanopy } from '../world/valley/groundMap';

export const WORD_STONE_SLOTS = 5;
const EMBER = 0xf2c46d;
const SET_SECONDS = 1.1;
/** how far a lying stone's middle sits above the ground, and a set stone's above its stepping stone */
const STONE_HALF_HEIGHT = 0.09;
const HELD_SCALE = 0.45;

type Point = { x: number; y: number; z: number };
type Stone = {
  mesh: THREE.Mesh;
  glow: THREE.Sprite;
  label: THREE.Sprite;
  ink: CanvasRenderingContext2D;
  words: THREE.CanvasTexture;
  step: THREE.Mesh;
  /** where it lies on the bank, and where it belongs on its stepping stone */
  rest: THREE.Vector3;
  home: THREE.Vector3;
  from: THREE.Vector3;
  /** a stone in flight: where it is going and what it is once there (set on its stepping stone, or back on the bank) */
  to: THREE.Vector3;
  then: 'lying' | 'set';
  word: string;
  state: 'lying' | 'held' | 'moving' | 'set';
  t: number;
  phase: number;
};

const smooth = (t: number) => t * t * (3 - 2 * t);

/** a soft round sprite that adds its light to whatever is behind it */
function softLight(strength: number): THREE.SpriteNodeMaterial {
  const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const soft = uv().sub(0.5).length().mul(2).oneMinus().clamp(0, 1);
  m.colorNode = vec3(0.95, 0.77, 0.43);
  m.opacityNode = soft.mul(soft).mul(strength);
  return m;
}

/** how far below its flat top a stepping stone's widest point lies, in its own units (it is 1 unit across the middle) */
const STEP_DEPTH = 0.55;

/**
 * A water-worn creek stone: a flat, lumpy slab of granite whose crown has been worn down to a level place a smaller
 * stone can sit on. Its outline is never a circle (a long side, a blunt end, a notch), the crown rounds over into the
 * sides with no cut rim, and no two are the same shape. The top is at y = 0.
 */
function steppingStone(seed: number): THREE.BufferGeometry {
  // an indexed sphere, so the worn top and the sides share vertices and the shading stays round
  const g = new THREE.SphereGeometry(1, 40, 22);
  const p = g.getAttribute('position');
  const rand = mulberry32(seed);
  // slow waves of different headings: bulges and hollows the size of a hand
  const waves = Array.from({ length: 5 }, () => ({ dir: new THREE.Vector3(rand() - 0.5, (rand() - 0.5) * 0.6, rand() - 0.5).normalize(), turns: 1.2 + rand() * 2.4, phase: rand() * 6.28, depth: 0.05 + rand() * 0.07 }));
  // the outline seen from above: a few broad lobes, so it reads as a broken stone and not a puck
  const lobes = [2, 3, 5].map((k) => ({ k, phase: rand() * 6.28, depth: (0.16 / k) * (0.6 + rand() * 0.8) }));
  // the worn place leans a finger or two one way, as a stone settles in the bed
  const lean = { x: (rand() - 0.5) * 0.09, z: (rand() - 0.5) * 0.09 };
  const at = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    at.fromBufferAttribute(p, i);
    const heading = Math.atan2(at.z, at.x);
    let outline = 1;
    for (const l of lobes) outline += Math.sin(heading * l.k + l.phase) * l.depth;
    at.x *= outline;
    at.z *= outline;
    let swell = 1;
    for (const w of waves) swell += Math.sin(at.dot(w.dir) * w.turns + w.phase) * w.depth;
    at.multiplyScalar(swell);
    at.y += at.x * lean.x + at.z * lean.z;
    // worn level on top: a soft ceiling, so the edge of the crown is a curve and never a crease
    const over = (at.y - STEP_DEPTH) / 0.09;
    const worn = at.y - 0.09 * Math.log1p(Math.exp(over));
    // the level place is not quite level: it dips and tilts a finger's width
    p.setXYZ(i, at.x, worn + Math.sin(at.x * 2.3 + seed) * 0.014 + Math.sin(at.z * 3.1 + seed * 2) * 0.012, at.z);
  }
  g.translate(0, -STEP_DEPTH, 0);
  g.computeVertexNormals();
  return g;
}

/**
 * The valley's creek-rock look without a scan: grey granite with darker grain and pale flecks, moss on what faces the
 * sky (thickest in the hollows of the crown's edge), dark where the water wets it. It drains and returns with the
 * Hollowing like every other stone.
 */
function creekRock(): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.9 });
  const at = positionWorld;
  const grain = mx_noise_float(at.mul(9)).mul(0.5).add(0.5);
  const mottle = mx_noise_float(at.mul(2.3).add(7)).mul(0.5).add(0.5);
  const fleck = smoothstep(0.72, 0.9, mx_noise_float(at.mul(34)));
  const granite = mix(vec3(0.2, 0.21, 0.2), vec3(0.43, 0.44, 0.42), mottle.mul(0.6).add(grain.mul(0.4))).add(fleck.mul(0.1));
  // moss keeps to the top and breaks up toward the sides
  const mossy = smoothstep(0.6, 0.95, normalWorld.y.add(mx_noise_float(at.mul(4.5)).mul(0.55)).add(mx_noise_float(at.mul(17)).mul(0.15)));
  const moss = mix(vec3(0.05, 0.1, 0.03), vec3(0.14, 0.21, 0.06), mx_noise_float(at.mul(14)).mul(0.5).add(0.5));
  // the stone's own depth below its top (its scale is about a half): wet and dark toward the water
  const wet = smoothstep(-0.08, -0.3, positionLocal.y);
  const dry = mix(granite, moss, mossy.mul(0.85));
  const color = mix(dry, dry.mul(vec3(0.42, 0.46, 0.48)), wet) as unknown as Vec3Node;
  m.colorNode = drainedBy(color, BEND_HOLLOW as unknown as FloatNode);
  m.roughnessNode = mix(mix(0.92, 0.98, mossy), 0.35, wet);
  underCanopy(m);
  return m;
}

/** the verse's own face (the card above the world sets it in the display serif), with Georgia while it loads */
const verseFont = () => {
  const family = typeof document === 'undefined' ? '' : getComputedStyle(document.documentElement).getPropertyValue('--font-display').trim();
  return `500 62px ${family ? `${family}, ` : ''}Georgia, serif`;
};

function writeWord(ink: CanvasRenderingContext2D, word: string) {
  ink.clearRect(0, 0, 256, 96);
  ink.font = verseFont();
  ink.textAlign = 'center';
  ink.textBaseline = 'middle';
  // a dark edge keeps the word readable against pale mist and bright water alike
  ink.lineWidth = 7;
  ink.strokeStyle = 'rgba(31, 42, 28, 0.85)';
  ink.strokeText(word, 128, 50);
  ink.fillStyle = '#ffe9b8';
  ink.fillText(word, 128, 50);
}

export class WordStones {
  readonly group = new THREE.Group();
  /** the light a carried stone throws on her and the ground */
  readonly light = new THREE.PointLight(EMBER, 0, 5, 1.6);
  private readonly stones: Stone[] = [];
  private readonly ring: THREE.Mesh;
  private readonly pillar: THREE.Sprite;
  private readonly carry = new THREE.Vector3();
  private time = 0;
  /** the stepping stone whose gap the next word fills, lit while she carries a word */
  private waiting: number | null = null;
  /** a stone on the bank glowing to show her it comes next */
  private beckoned: number | null = null;
  private readonly beacon: THREE.Sprite;
  /** seconds left of the held stone's shiver as it is refused */
  private shiver = 0;

  constructor() {
    this.group.name = 'word-stones';
    this.group.visible = false;
    const pebble = new THREE.SphereGeometry(0.17, 20, 14).scale(1.2, 0.55, 0.95);
    const stoneLook = new THREE.MeshStandardNodeMaterial({ color: 0xb9b3a4, roughness: 0.7, emissive: 0x8a6420 });
    const stepLook = creekRock();
    const glowLook = softLight(0.6);
    for (let i = 0; i < WORD_STONE_SLOTS; i++) {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 96;
      const ink = canvas.getContext('2d')!; // a fresh canvas always has a 2d context
      const words = new THREE.CanvasTexture(canvas);
      words.colorSpace = THREE.SRGBColorSpace;
      const mesh = new THREE.Mesh(pebble, stoneLook);
      mesh.castShadow = true;
      mesh.rotation.y = i * 1.9;
      const glow = new THREE.Sprite(glowLook);
      const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: words, transparent: true, depthWrite: false }));
      label.scale.set(0.95, 0.36, 1);
      const slab = new THREE.Mesh(steppingStone(31 + i * 17), stepLook);
      slab.castShadow = slab.receiveShadow = true;
      // no two stepping stones alike: long ones and squat ones, each turned its own way across the current
      const shape = mulberry32(97 + i * 13);
      slab.scale.set(0.5 + shape() * 0.24, 0.5 + shape() * 0.2, 0.36 + shape() * 0.14);
      slab.rotation.y = i * 2.3 + shape() * 0.8;
      this.group.add(mesh, glow, label, slab);
      this.stones.push({ mesh, glow, label, ink, words, step: slab, rest: new THREE.Vector3(), home: new THREE.Vector3(), from: new THREE.Vector3(), to: new THREE.Vector3(), then: 'set', word: '', state: 'lying', t: 0, phase: i * 1.7 });
    }
    // the place that is waiting for the word she carries: a ring of light on the stepping stone and a soft column over it
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.36, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicNodeMaterial({ color: EMBER, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    this.pillar = new THREE.Sprite(softLight(0.75));
    this.ring.visible = this.pillar.visible = false;
    this.beacon = new THREE.Sprite(softLight(0.9));
    this.beacon.visible = false;
    this.group.add(this.ring, this.pillar, this.beacon);
  }

  /**
   * Lay the stones out, all lying on the bank. `stones` and `places` are ground points (y is the top of whatever she
   * would see there: earth for a word-stone, the flat top for a stepping stone). null takes everything away.
   */
  set(layout: WordStoneLayout | null, stones: readonly Point[], places: readonly Point[]) {
    this.group.visible = layout !== null;
    this.light.intensity = 0;
    this.ring.visible = this.pillar.visible = false;
    this.waiting = this.beckoned = null;
    this.shiver = 0;
    if (!layout) return;
    this.stones.forEach((s, i) => {
      const lie = stones[i];
      const place = places[i];
      const shown = !!lie && !!place;
      s.mesh.visible = s.glow.visible = s.label.visible = s.step.visible = shown;
      if (!shown) return;
      s.word = layout.stones[i]?.word ?? '';
      writeWord(s.ink, s.word);
      s.words.needsUpdate = true;
      s.rest.set(lie.x, lie.y + STONE_HALF_HEIGHT, lie.z);
      s.home.set(place.x, place.y + STONE_HALF_HEIGHT, place.z);
      s.step.position.set(place.x, place.y, place.z);
      s.state = 'lying';
      s.mesh.position.copy(s.rest);
      s.mesh.scale.setScalar(1);
    });
    // the page font may still be loading: write the words again once it is in
    void document.fonts
      ?.load(verseFont())
      .then(() => {
        for (const s of this.stones) {
          writeWord(s.ink, s.word);
          s.words.needsUpdate = true;
        }
      })
      .catch(() => {});
  }

  /** into her hands; one already there goes back to where it lay on the bank */
  lift(index: number) {
    const s = this.stones[index];
    if (!s || s.state !== 'lying') return;
    for (const other of this.stones) if (other.state === 'held') this.fly(other, other.rest, 'lying');
    s.state = 'held';
    this.shiver = 0;
  }

  /** from her hands (or wherever it is) onto its stepping stone; `instant` for a save that already had it there */
  place(index: number, instant = false) {
    const s = this.stones[index];
    if (!s) return;
    if (instant) {
      s.state = 'set';
      s.mesh.position.copy(s.home);
      return;
    }
    this.fly(s, s.home, 'set');
  }

  /** the stepping stone waiting for the next word (lit while she carries one), or none */
  setWaiting(index: number | null) {
    this.waiting = index;
  }

  /** a stone on the bank glows tall and bright to show her its word comes next, or none */
  beckon(index: number | null) {
    this.beckoned = index;
  }

  /** the river will not take the word she holds yet: it shivers in her palm */
  refuse() {
    this.shiver = 0.6;
  }

  private fly(s: Stone, to: THREE.Vector3, then: 'lying' | 'set') {
    s.from.copy(s.mesh.position);
    s.to.copy(to);
    s.then = then;
    s.t = 0;
    s.state = 'moving';
  }

  /** where a stone's stepping stone is (for a burst of light as the word lands) */
  placeOf(index: number): THREE.Vector3 | null {
    return this.stones[index]?.home ?? null;
  }

  update(dt: number, hand: Point, heading: number) {
    if (!this.group.visible) return;
    this.time += dt;
    let held: Stone | null = null;
    for (const s of this.stones) {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 1.8 + s.phase);
      if (s.state === 'held') {
        held = s;
        // resting in her cupped palm
        this.carry.set(hand.x, hand.y + 0.09, hand.z);
        s.mesh.position.lerp(this.carry, 1 - Math.exp(-dt * 14));
        // refused: a small quick shake side to side, dying away
        if (this.shiver > 0) {
          this.shiver = Math.max(0, this.shiver - dt);
          const sway = Math.sin(this.shiver * 48) * 0.035 * (this.shiver / 0.6);
          s.mesh.position.x += Math.cos(heading) * sway;
          s.mesh.position.z -= Math.sin(heading) * sway;
        }
      } else if (s.state === 'moving') {
        s.t = Math.min(1, s.t + dt / SET_SECONDS);
        const k = smooth(s.t);
        // a low arc out over the water and down (or back to the bank)
        s.mesh.position.lerpVectors(s.from, s.to, k);
        s.mesh.position.y += Math.sin(k * Math.PI) * (s.then === 'set' ? 0.7 : 0.4);
        if (s.t >= 1) s.state = s.then;
      }
      const size = s.mesh.scale.x + ((s.state === 'held' ? HELD_SCALE : 1) - s.mesh.scale.x) * (1 - Math.exp(-dt * 8));
      s.mesh.scale.setScalar(size);
      // a lying stone calls from the ferns; a carried one burns; a set one rests
      const reach = s.state === 'lying' ? 1.5 + pulse * 0.5 : s.state === 'set' ? 0.9 + pulse * 0.2 : 1.2 + pulse * 0.3;
      s.glow.scale.setScalar(reach);
      s.glow.position.copy(s.mesh.position);
      s.glow.position.y += s.state === 'lying' ? 0.3 : 0.05;
      s.label.position.copy(s.mesh.position);
      s.label.position.y += s.state === 'lying' ? 0.55 + Math.sin(this.time * 1.1 + s.phase) * 0.03 : s.state === 'held' ? 0.42 : 0.34;
      // in her hand the word rises off the stone beside her shoulder, clear of her hair from the follow camera, and
      // is drawn over the world so nothing she walks past hides it
      if (s.state === 'held') {
        s.label.position.x += Math.cos(heading) * 0.3;
        s.label.position.z -= Math.sin(heading) * 0.3;
      }
      const labelLook = s.label.material as THREE.SpriteMaterial;
      labelLook.depthTest = s.state !== 'held';
      s.label.renderOrder = s.state === 'held' ? 3 : 0;
      const labelSize = s.state === 'held' ? 0.85 : 1;
      s.label.scale.set(0.95 * labelSize, 0.36 * labelSize, 1);
    }
    const beckoned = this.beckoned === null ? undefined : this.stones[this.beckoned];
    this.beacon.visible = !!beckoned && beckoned.state === 'lying';
    if (beckoned && this.beacon.visible) {
      const beat = 0.5 + 0.5 * Math.sin(this.time * 2.4);
      beckoned.glow.scale.setScalar(2.4 + beat * 0.6);
      this.beacon.position.set(beckoned.rest.x, beckoned.rest.y + 1.1, beckoned.rest.z);
      this.beacon.scale.set(0.8 + beat * 0.15, 2.6, 1);
    }
    this.light.intensity += ((held ? 2.6 : 0) - this.light.intensity) * (1 - Math.exp(-dt * 6));
    const waiting = held && this.waiting !== null ? this.stones[this.waiting] : undefined;
    this.ring.visible = this.pillar.visible = !!waiting;
    if (!held) return;
    this.light.position.copy(held.mesh.position);
    if (!waiting) return;
    const beat = 0.5 + 0.5 * Math.sin(this.time * 2.4);
    this.ring.position.set(waiting.home.x, waiting.home.y - STONE_HALF_HEIGHT + 0.02, waiting.home.z);
    this.ring.scale.setScalar(1 + beat * 0.12);
    (this.ring.material as THREE.MeshBasicNodeMaterial).opacity = 0.45 + beat * 0.45;
    this.pillar.position.set(waiting.home.x, waiting.home.y + 0.75, waiting.home.z);
    this.pillar.scale.set(0.9 + beat * 0.15, 2.1, 1);
  }
}
