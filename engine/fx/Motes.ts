/**
 * Small drifting lights (DESIGN_SYSTEM §4: ember gold and rhododendron pink are the only magic colours).
 * Two motions: `flow` carries motes from one point to another along arcs (her words going to the water), and
 * `swirl` spirals them up around a point (the transformation).
 */
import * as THREE from 'three/webgpu';
import { uv, vec3 } from 'three/tsl';
import { mulberry32 } from '../core/random';

type Mote = { sprite: THREE.Sprite; life: number; seconds: number; delay: number; size: number; path(k: number, out: THREE.Vector3): void };

export const MOTE_COLORS = { ember: 0xf2c46d, rhodo: 0xd98bb0 } as const;
export type MoteColor = keyof typeof MOTE_COLORS;
/** lights in the stream from every other jar as the memories are let go (each mote is a draw: the rest send one) */
const RELEASE_STREAM = 3;

export class Motes {
  readonly group = new THREE.Group();
  private readonly live: Mote[] = [];
  private readonly materials: Record<MoteColor, THREE.SpriteNodeMaterial>;
  private readonly rand = mulberry32(99);

  constructor() {
    this.group.name = 'motes';
    const make = (hex: number) => {
      const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      const c = new THREE.Color(hex);
      const soft = uv().sub(0.5).length().mul(2).oneMinus().clamp(0, 1);
      m.colorNode = vec3(c.r, c.g, c.b).mul(2.2);
      m.opacityNode = soft.mul(soft);
      return m;
    };
    this.materials = { ember: make(MOTE_COLORS.ember), rhodo: make(MOTE_COLORS.rhodo) };
  }

  private spawn(color: MoteColor, seconds: number, delay: number, size: number, path: Mote['path']) {
    const sprite = new THREE.Sprite(this.materials[color]);
    sprite.scale.setScalar(size);
    sprite.visible = false;
    this.group.add(sprite);
    this.live.push({ sprite, life: 0, seconds, delay, size, path });
  }

  /** `count` motes leave `from` over `spread` seconds and arc to `to` */
  flow(from: THREE.Vector3, to: THREE.Vector3, count: number, seconds: number, color: MoteColor = 'ember') {
    for (let i = 0; i < count; i++) {
      const r = this.rand;
      const lift = 0.6 + r() * 1.2;
      const side = new THREE.Vector3((r() - 0.5) * 1.6, 0, (r() - 0.5) * 1.6);
      const end = to.clone().add(new THREE.Vector3((r() - 0.5) * 2.4, 0, (r() - 0.5) * 2.4));
      const start = from.clone().add(new THREE.Vector3((r() - 0.5) * 0.3, (r() - 0.5) * 0.3, (r() - 0.5) * 0.3));
      this.spawn(color, seconds * (0.7 + r() * 0.3), r() * seconds * 0.5, 0.08, (k, out) => {
        out.lerpVectors(start, end, k).addScaledVector(side, Math.sin(k * Math.PI));
        out.y += Math.sin(k * Math.PI) * lift;
      });
    }
  }

  /** `count` motes spiral upward around a moving centre */
  swirl(center: () => THREE.Vector3, count: number, seconds: number, color: MoteColor = 'rhodo') {
    for (let i = 0; i < count; i++) {
      const r = this.rand;
      const phase = r() * Math.PI * 2;
      const radius = 0.5 + r() * 0.5;
      const turns = 1.5 + r() * 1.5;
      const top = 1.6 + r() * 0.8;
      this.spawn(color, seconds * (0.6 + r() * 0.4), r() * seconds * 0.4, 0.08, (k, out) => {
        const a = phase + k * turns * Math.PI * 2;
        const c = center();
        out.set(c.x + Math.cos(a) * radius * (1 - k * 0.4), c.y + k * top, c.z + Math.sin(a) * radius * (1 - k * 0.4));
      });
    }
  }

  /**
   * A column of light around her whole body (the transformation): motes start anywhere from her feet to her waist,
   * spiral up past her head, and keep coming for the whole of `seconds`, so the column stands from ground to crown.
   */
  column(center: () => THREE.Vector3, count: number, seconds: number, color: MoteColor = 'rhodo') {
    for (let i = 0; i < count; i++) {
      const r = this.rand;
      const phase = r() * Math.PI * 2;
      const radius = 0.55 + r() * 0.45;
      const turns = 0.8 + r() * 1.2;
      const from = r() * 1.1;
      const top = 2.6 + r() * 1.2;
      this.spawn(color, 2.2 + r() * 1.8, r() * Math.max(0, seconds - 2.5), 0.1, (k, out) => {
        const a = phase + k * turns * Math.PI * 2;
        const c = center();
        // the column flares a little as it rises, like a held breath let out
        const w = radius * (0.9 + k * 0.35);
        out.set(c.x + Math.cos(a) * w, c.y + from + k * (top - from), c.z + Math.sin(a) * w);
      });
    }
  }

  /** slow wandering lights around a moving centre (fireflies); call again to keep them coming */
  drift(center: () => THREE.Vector3, count: number, seconds: number, color: MoteColor = 'ember') {
    for (let i = 0; i < count; i++) {
      const r = this.rand;
      const c = center().clone();
      const start = new THREE.Vector3(c.x + (r() - 0.5) * 22, c.y + 0.4 + r() * 2.2, c.z + (r() - 0.5) * 22);
      const sway = new THREE.Vector3((r() - 0.5) * 3, (r() - 0.5) * 0.8, (r() - 0.5) * 3);
      const blink = 2 + r() * 3;
      this.spawn(color, seconds * (0.6 + r() * 0.4), r() * seconds * 0.5, 0.08, (k, out) => {
        out.copy(start).addScaledVector(sway, k);
        out.y += Math.sin(k * blink * Math.PI) * 0.25;
      });
    }
  }

  /**
   * Every held memory leaves its jar: a short stream of lights from each, rising first and then curving out over the
   * valley, so the eye can follow a ribbon from the jar to the sky.
   */
  release(sources: THREE.Vector3[], seconds: number) {
    for (const [i, from] of sources.entries()) {
      const r = this.rand;
      const out3 = new THREE.Vector3((r() - 0.5) * 30, 9 + r() * 14, 20 + r() * 70);
      const curl = new THREE.Vector3((r() - 0.5) * 6, 0, (r() - 0.5) * 6);
      // a low first lift and a late climb: they leave the cave by its mouth before they go up over the valley
      const rise = 1.2 + r() * 1.2;
      const life = seconds * (0.6 + r() * 0.4);
      const leave = r() * seconds * 0.45;
      const color = i % 3 === 0 ? 'rhodo' : 'ember';
      for (let j = 0; j < (i % 2 === 0 ? RELEASE_STREAM : 1); j++) {
        this.spawn(color, life, leave + j * 0.14, j === 0 ? 0.3 : 0.2, (k, out) => {
          out.copy(from).addScaledVector(out3, k * k).addScaledVector(curl, Math.sin(k * Math.PI));
          out.y -= out3.y * k * k * (1 - k);
          out.y += Math.sin(Math.min(1, k * 2.5) * Math.PI * 0.5) * rise;
        });
      }
    }
  }

  update(dt: number) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const m = this.live[i]!;
      m.life += dt;
      const k = (m.life - m.delay) / m.seconds;
      if (k < 0) continue;
      if (k >= 1) {
        this.group.remove(m.sprite);
        this.live.splice(i, 1);
        continue;
      }
      m.sprite.visible = true;
      m.path(k, m.sprite.position);
      const fade = Math.min(1, k * 6) * Math.min(1, (1 - k) * 4);
      // each twinkles about its own size: most are specks, a released memory is a lamp seen across the pool
      m.sprite.scale.setScalar(m.size * (1 + 0.6 * Math.sin(m.life * 9 + i)) * fade + 0.01);
    }
  }
}
