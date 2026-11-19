/**
 * The river's lost words (DECISIONS E17): five small glowing stones on the bank, each with its word above it, and a
 * line of five stepping stones at the bend where they belong. A stone is lifted, carried at her side like a book from
 * the returns cart, and set on its own stepping stone, which glows while she carries its word.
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
 * A water-worn creek stone: a lumpy boulder whose crown has been worn down to a level place a smaller stone can sit
 * on. The crown rounds over into the sides (no cut rim), and no two are the same shape. The top is at y = 0.
 */
function steppingStone(seed: number): THREE.BufferGeometry {
  // an indexed sphere, so the worn top and the sides share vertices and the shading stays round
  const g = new THREE.SphereGeometry(1, 32, 20);
  const p = g.getAttribute('position');
  const rand = mulberry32(seed);
  // three slow waves of different headings: bulges and hollows the size of a hand
  const waves = Array.from({ length: 4 }, () => ({ dir: new THREE.Vector3(rand() - 0.5, (rand() - 0.5) * 0.6, rand() - 0.5).normalize(), turns: 1.6 + rand() * 2.2, phase: rand() * 6.28, depth: 0.05 + rand() * 0.06 }));
  const at = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    at.fromBufferAttribute(p, i);
    let swell = 1;
    for (const w of waves) swell += Math.sin(at.dot(w.dir) * w.turns + w.phase) * w.depth;
    at.multiplyScalar(swell);
    // worn level on top: a soft ceiling, so the edge of the crown is a curve and never a crease
    const over = (at.y - STEP_DEPTH) / 0.09;
    const worn = at.y - 0.09 * Math.log1p(Math.exp(over));
    // the level place is not quite level: it dips and tilts a finger's width
    p.setXYZ(i, at.x, worn + Math.sin(at.x * 2.3 + seed) * 0.012 + Math.sin(at.z * 3.1 + seed * 2) * 0.01, at.z);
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

function writeWord(ink: CanvasRenderingContext2D, word: string) {
  ink.clearRect(0, 0, 256, 96);
  ink.font = 'italic 600 56px Georgia, serif';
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
      // no two stepping stones quite alike
      slab.scale.set(0.5 + (i % 3) * 0.035, 0.62, 0.44 + ((i + 1) % 2) * 0.05);
      slab.rotation.y = i * 2.3;
      this.group.add(mesh, glow, label, slab);
      this.stones.push({ mesh, glow, label, ink, words, step: slab, rest: new THREE.Vector3(), home: new THREE.Vector3(), from: new THREE.Vector3(), state: 'lying', t: 0, phase: i * 1.7 });
    }
    // the place that is waiting for the word she carries: a ring of light on the stepping stone and a soft column over it
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.36, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicNodeMaterial({ color: EMBER, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    this.pillar = new THREE.Sprite(softLight(0.75));
    this.ring.visible = this.pillar.visible = false;
    this.group.add(this.ring, this.pillar);
  }

  /**
   * Lay the stones out, all lying on the bank. `stones` and `places` are ground points (y is the top of whatever she
   * would see there: earth for a word-stone, the flat top for a stepping stone). null takes everything away.
   */
  set(layout: WordStoneLayout | null, stones: readonly Point[], places: readonly Point[]) {
    this.group.visible = layout !== null;
    this.light.intensity = 0;
    this.ring.visible = this.pillar.visible = false;
    if (!layout) return;
    this.stones.forEach((s, i) => {
      const lie = stones[i];
      const place = places[i];
      const shown = !!lie && !!place;
      s.mesh.visible = s.glow.visible = s.label.visible = s.step.visible = shown;
      if (!shown) return;
      writeWord(s.ink, layout.stones[i]?.word ?? '');
      s.words.needsUpdate = true;
      s.rest.set(lie.x, lie.y + STONE_HALF_HEIGHT, lie.z);
      s.home.set(place.x, place.y + STONE_HALF_HEIGHT, place.z);
      s.step.position.set(place.x, place.y, place.z);
      s.state = 'lying';
      s.mesh.position.copy(s.rest);
      s.mesh.scale.setScalar(1);
    });
  }

  lift(index: number) {
    const s = this.stones[index];
    if (s && s.state === 'lying') s.state = 'held';
  }

  /** from her hands (or wherever it is) onto its stepping stone; `instant` for a save that already had it there */
  place(index: number, instant = false) {
    const s = this.stones[index];
    if (!s) return;
    s.from.copy(s.mesh.position);
    s.t = 0;
    s.state = instant ? 'set' : 'moving';
    if (instant) s.mesh.position.copy(s.home);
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
      } else if (s.state === 'moving') {
        s.t = Math.min(1, s.t + dt / SET_SECONDS);
        const k = smooth(s.t);
        // a low arc out over the water and down
        s.mesh.position.lerpVectors(s.from, s.home, k);
        s.mesh.position.y += Math.sin(k * Math.PI) * 0.7;
        if (s.t >= 1) s.state = 'set';
      }
      const size = s.mesh.scale.x + ((s.state === 'held' ? HELD_SCALE : 1) - s.mesh.scale.x) * (1 - Math.exp(-dt * 8));
      s.mesh.scale.setScalar(size);
      // a lying stone calls from the ferns; a carried one burns; a set one rests
      const reach = s.state === 'lying' ? 1.5 + pulse * 0.5 : s.state === 'set' ? 0.9 + pulse * 0.2 : 1.2 + pulse * 0.3;
      s.glow.scale.setScalar(reach);
      s.glow.position.copy(s.mesh.position);
      s.glow.position.y += s.state === 'lying' ? 0.3 : 0.05;
      s.label.position.copy(s.mesh.position);
      s.label.position.y += s.state === 'lying' ? 0.55 + Math.sin(this.time * 1.1 + s.phase) * 0.03 : 0.34;
    }
    this.light.intensity += ((held ? 2.6 : 0) - this.light.intensity) * (1 - Math.exp(-dt * 6));
    this.ring.visible = this.pillar.visible = held !== null;
    if (!held) return;
    this.light.position.copy(held.mesh.position);
    const beat = 0.5 + 0.5 * Math.sin(this.time * 2.4);
    this.ring.position.set(held.home.x, held.home.y - STONE_HALF_HEIGHT + 0.02, held.home.z);
    this.ring.scale.setScalar(1 + beat * 0.12);
    (this.ring.material as THREE.MeshBasicNodeMaterial).opacity = 0.45 + beat * 0.45;
    this.pillar.position.set(held.home.x, held.home.y + 0.75, held.home.z);
    this.pillar.scale.set(0.9 + beat * 0.15, 2.1, 1);
  }
}
