/**
 * Listen's memory traces (SCOPE_PLAN §3): places in the world that remember something, which glow ember only while
 * she listens and is near. Each trace is a soft glow on the ground, a thin upright wisp, and three motes rising
 * through it. Three instanced meshes carry every trace, so a hundred of them cost three draw calls.
 */
import * as THREE from 'three/webgpu';
import type { ListenApi, ThreadPiece, TraceKind } from '@/game/EngineApi';
import { crossedPlanes, crossedRibbon, glowBall, glowDisc, glowStrand, glowWisp } from './glow';
import { listenFlicker, traceGlow } from './rules';

type Trace = { id: string; kind: TraceKind; at: THREE.Vector3; phase: number; glow: number; thread: ThreadPiece | null };

const CAPACITY = 96;
const MOTES_PER_TRACE = 4;
/** how high a mote rises through its wisp before it starts again (m), and how long that takes (s) */
const MOTE_RISE = { metres: 1.9, seconds: 2.6 };
/** a trace counts as revealed once it is this bright */
const REVEALED = 0.5;
/** a thread floats this high over the ground (m), each piece this long (m): longer than their spacing, so they overlap */
const THREAD = { height: 0.38, length: 0.62, width: 0.075, pulseSpeed: 2.6, pulseWave: 1.8 };

export class ListenTraces implements ListenApi {
  readonly group = new THREE.Group();
  private readonly traces = new Map<string, Trace>();
  private readonly discs: THREE.InstancedMesh;
  private readonly wisps: THREE.InstancedMesh;
  private readonly motes: THREE.InstancedMesh;
  private readonly strands: THREE.InstancedMesh;
  private listening = false;
  private readonly matrix = new THREE.Matrix4();
  private readonly position = new THREE.Vector3();
  private readonly scale = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly color = new THREE.Color();
  private static readonly UP = new THREE.Vector3(0, 1, 0);

  constructor(private readonly groundAt: (x: number, z: number) => number) {
    this.group.name = 'listen-traces';
    // the glow lies a hand above the ground so grass and litter do not swallow it
    const disc = new THREE.PlaneGeometry(1.9, 1.9).rotateX(-Math.PI / 2).translate(0, 0.14, 0);
    this.discs = this.instanced(disc, glowDisc('ember', 3, 0.9), CAPACITY);
    this.wisps = this.instanced(crossedPlanes(0.62, 2.1), glowWisp('ember', 3.2), CAPACITY);
    this.motes = this.instanced(new THREE.IcosahedronGeometry(0.06, 1), glowBall('ember', 5), CAPACITY * MOTES_PER_TRACE);
    this.strands = this.instanced(crossedRibbon(THREAD.width, THREAD.length), glowStrand('ember', 2.1), CAPACITY);
  }

  private instanced(geometry: THREE.BufferGeometry, material: THREE.Material, count: number) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // every instance starts dark; the colour is how bright it shows
    for (let i = 0; i < count; i++) mesh.setColorAt(i, new THREE.Color(0, 0, 0));
    mesh.instanceColor?.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    this.group.add(mesh);
    return mesh;
  }

  addTrace(id: string, position: { x: number; z: number; y?: number; thread?: ThreadPiece }, kind: TraceKind) {
    const existing = this.traces.get(id);
    if (!existing && this.traces.size >= CAPACITY) throw new Error(`ListenTraces: more than ${CAPACITY} traces`);
    const at = new THREE.Vector3(position.x, position.y ?? this.groundAt(position.x, position.z) + 0.04, position.z);
    // a stable phase per id, so a trace moved by its mission keeps its rhythm
    const phase = existing?.phase ?? [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 997, 7) / 997 * Math.PI * 2;
    if (kind === 'thread' && !position.thread) throw new Error(`ListenTraces: thread piece ${id} has no direction`);
    if (kind === 'thread') at.y = (position.y ?? this.groundAt(position.x, position.z)) + THREAD.height;
    this.traces.set(id, { id, kind, at, phase, glow: existing?.glow ?? 0, thread: kind === 'thread' ? { ...position.thread! } : null });
  }

  removeTrace(id: string) {
    this.traces.delete(id);
  }

  isRevealed(id: string) {
    return (this.traces.get(id)?.glow ?? 0) >= REVEALED;
  }

  isListening() {
    return this.listening;
  }

  /** every trace and whether it shows now (debug) */
  list() {
    return [...this.traces.values()].map((t) => ({ id: t.id, kind: t.kind, x: t.at.x, z: t.at.z, revealed: t.glow >= REVEALED }));
  }

  /**
   * `level` is how far Listen has come in (0..1), `reach` how far it carries, `transformed` whether it is the steady
   * Listen of after the transformation. `stillMotes` keeps the motes in place (reduced motion).
   */
  update(dt: number, elapsed: number, sage: THREE.Vector3, level: number, reach: number, transformed: boolean, stillMotes: boolean) {
    this.listening = level > 0.5;
    let n = 0;
    let strand = 0;
    for (const t of this.traces.values()) {
      const target = traceGlow(Math.hypot(t.at.x - sage.x, t.at.z - sage.z), reach, level);
      // a trace comes up softly and goes as the world comes back
      t.glow += (target - t.glow) * (1 - Math.exp(-dt * 6));
      if (t.glow < 0.01) continue;
      const shown = t.glow * listenFlicker(elapsed, transformed, t.phase);
      if (t.thread) {
        // a slow swell runs along the thread toward the owner, the only sign of which way it goes
        const along = t.at.x * Math.sin(t.thread.yaw) + t.at.z * Math.cos(t.thread.yaw);
        const swell = stillMotes ? 1 : 0.75 + 0.25 * Math.sin(along * THREAD.pulseWave - elapsed * THREAD.pulseSpeed);
        this.place(this.strands, strand, t.at, this.scale.set(1, 1, 1), t.thread.yaw);
        this.strands.setColorAt(strand, this.color.setScalar(shown * t.thread.fade * swell));
        strand++;
        continue;
      }
      this.color.setScalar(shown);
      const breath = 1 + Math.sin(elapsed * 1.6 + t.phase) * 0.08;
      this.place(this.discs, n, t.at, this.scale.set(breath, 1, breath), 0);
      this.discs.setColorAt(n, this.color);
      this.place(this.wisps, n, t.at, this.scale.set(1, 0.85 + 0.15 * shown, 1), t.phase);
      this.wisps.setColorAt(n, this.color);
      for (let m = 0; m < MOTES_PER_TRACE; m++) {
        const k = stillMotes ? (m + 1) / (MOTES_PER_TRACE + 1) : ((elapsed / MOTE_RISE.seconds + m / MOTES_PER_TRACE + t.phase) % 1);
        const swing = t.phase + m * 2.1;
        this.position.set(t.at.x + Math.cos(swing + k * 2) * 0.18, t.at.y + 0.15 + k * MOTE_RISE.metres, t.at.z + Math.sin(swing + k * 2) * 0.18);
        this.matrix.makeTranslation(this.position);
        const i = n * MOTES_PER_TRACE + m;
        this.motes.setMatrixAt(i, this.matrix);
        // each mote fades in at the bottom and out at the top
        this.color.setScalar(shown * Math.sin(k * Math.PI));
        this.motes.setColorAt(i, this.color);
      }
      n++;
    }
    this.discs.count = this.wisps.count = n;
    this.motes.count = n * MOTES_PER_TRACE;
    this.strands.count = strand;
    this.group.visible = n + strand > 0;
    if (n + strand === 0) return;
    for (const mesh of [this.discs, this.wisps, this.motes, this.strands]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  /**
   * Behind the loading screen: show one faint copy of each mesh at `at` so its shader is built before the first
   * Listen, not during it; null puts them away again.
   */
  warmUp(at: THREE.Vector3 | null) {
    this.group.visible = at !== null;
    for (const mesh of [this.discs, this.wisps, this.motes, this.strands]) {
      mesh.count = at ? 1 : 0;
      if (!at) continue;
      this.matrix.makeTranslation(at);
      mesh.setMatrixAt(0, this.matrix);
      mesh.setColorAt(0, this.color.setScalar(0.001));
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  private place(mesh: THREE.InstancedMesh, index: number, at: THREE.Vector3, scale: THREE.Vector3, yaw: number) {
    this.turn.setFromAxisAngle(ListenTraces.UP, yaw);
    this.matrix.compose(at, this.turn, scale);
    mesh.setMatrixAt(index, this.matrix);
  }
}
