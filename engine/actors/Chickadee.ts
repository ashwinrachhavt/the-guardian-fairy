/**
 * The Carolina chickadee, Granny's messenger and the player's guide (DECISIONS S12, E4). It perches a few metres
 * ahead of Sage on the way to wherever the story points, and flits on when she catches up. With no guide target it
 * stays near her. Built from primitives: grey back, black cap and bib, white cheeks, buff flanks.
 */
import * as THREE from 'three/webgpu';

const LEAD_METRES = 7;
const HOP_WHEN_WITHIN = 3.6;
const FLIGHT_SPEED = 6.5;
const SCALE = 1.6;
/** an orb landing this near startles it (m); it flits this far off and keeps away this long (s) before coming back */
const STARTLE = { reach: 5, flee: 5.5, seconds: 2.4 };

type Mode = { kind: 'perched' } | { kind: 'flying'; from: THREE.Vector3; to: THREE.Vector3; t: number; seconds: number };

function buildBird(): { root: THREE.Group; wings: THREE.Mesh[] } {
  const mat = (color: number) => new THREE.MeshStandardNodeMaterial({ color, roughness: 0.85 });
  const root = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), mat(0x8d9096));
  body.scale.set(1, 0.95, 1.35);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.031, 12, 10), mat(0xe9dcc6));
  belly.position.set(0, -0.008, 0.004);
  belly.scale.set(1, 0.9, 1.3);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), mat(0xf2f0ea));
  head.position.set(0, 0.03, 0.035);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.0245, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.45), mat(0x15161a));
  cap.position.copy(head.position);
  const bib = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), mat(0x15161a));
  bib.position.set(0, 0.014, 0.05);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.005, 0.014, 6), mat(0x1c1c1c));
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.03, 0.062);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.004, 0.06), mat(0x5d6068));
  tail.position.set(0, 0.006, -0.07);
  tail.rotation.x = -0.25;
  const wing = (side: number) => {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.004, 0.045), mat(0x6c7078));
    w.geometry.translate(0.025 * side, 0, 0);
    w.position.set(0.02 * side, 0.012, 0);
    return w;
  };
  const wings = [wing(-1), wing(1)];
  root.add(body, belly, head, cap, bib, beak, tail, ...wings);
  root.traverse((o) => {
    (o as THREE.Mesh).castShadow = true;
  });
  root.scale.setScalar(SCALE);
  return { root, wings };
}

export class Chickadee {
  readonly root: THREE.Group;
  private readonly wings: THREE.Mesh[];
  private mode: Mode = { kind: 'perched' };
  private target: { x: number; z: number } | null = null;
  private time = 0;
  private hopIn = 0;
  private pinned = false;
  /** how far ahead of her it perches (m): shorter where she should be able to watch it go */
  leadMetres = LEAD_METRES;
  /** flying off: it vanishes when it gets there */
  private leaving = false;
  /** startled: seconds it keeps its distance before it comes back to lead */
  private wary = 0;

  constructor(private readonly groundAt: (x: number, z: number) => number) {
    const bird = buildBird();
    this.root = bird.root;
    this.wings = bird.wings;
    this.root.name = 'chickadee';
    this.root.visible = false;
  }

  /** null: stay with her instead of leading */
  setGuide(target: { x: number; z: number } | null) {
    this.target = target;
  }

  /** bring the bird into the world beside her (it arrives when the river heals) */
  appear(near: THREE.Vector3) {
    if (this.root.visible && !this.pinned && !this.leaving) return;
    this.pinned = false;
    this.leaving = false;
    this.wary = 0;
    this.root.visible = true;
    this.root.position.set(near.x + 6, near.y + 5, near.z - 6);
    this.flyTo(this.perchFor(near));
  }

  /** land on a fixed perch and stay there (the bookstore window) */
  perchAt(point: THREE.Vector3) {
    this.root.visible = true;
    this.pinned = true;
    this.root.position.set(point.x + 0.2, point.y + 1.2, point.z + 2.5);
    this.flyTo(point);
  }

  /** leave any fixed perch and vanish until the story brings it back */
  hide() {
    this.wary = 0;
    this.root.visible = false;
    this.pinned = false;
    this.leaving = false;
  }

  /** up over the trees and gone (the Hollow has nothing moving in it); `appear` brings it back */
  leave() {
    if (!this.root.visible || this.leaving) return;
    this.leaving = true;
    const here = this.root.position;
    this.flyTo(new THREE.Vector3(here.x + 16, here.y + 13, here.z + 22));
  }

  /** an authored flight from one point to another (a level opening); it goes back to leading once it lands */
  flyThrough(from: THREE.Vector3, to: THREE.Vector3, seconds: number) {
    this.root.visible = true;
    this.pinned = false;
    this.leaving = false;
    this.wary = 0;
    this.root.position.copy(from);
    this.mode = { kind: 'flying', from: from.clone(), to: to.clone(), t: 0, seconds };
  }

  /**
   * an orb landed at `at`: if it was near and perched, it flits away, waits, and comes back; true if it went. While it
   * is leading her somewhere it holds its perch: a guide that flees every orb is no guide.
   */
  startle(at: THREE.Vector3): boolean {
    if (!this.root.visible || this.pinned || this.leaving || this.target !== null || this.mode.kind !== 'perched') return false;
    const here = this.root.position;
    const dx = here.x - at.x;
    const dz = here.z - at.z;
    const d = Math.hypot(dx, dz);
    if (d > STARTLE.reach) return false;
    // straight away from the landing, turned a little to one side so it does not fly back over her
    const away = d > 0.05 ? Math.atan2(dx, dz) : this.root.rotation.y;
    const turn = away + (Math.sin(this.time * 7) > 0 ? 0.5 : -0.5);
    const x = here.x + Math.sin(turn) * STARTLE.flee;
    const z = here.z + Math.cos(turn) * STARTLE.flee;
    this.flyTo(new THREE.Vector3(x, this.groundAt(x, z) + 0.075, z));
    this.wary = STARTLE.seconds;
    return true;
  }

  get visible(): boolean {
    return this.root.visible;
  }

  /** where it is, for the compass */
  get position(): THREE.Vector3 {
    return this.root.position;
  }

  private perchFor(player: THREE.Vector3): THREE.Vector3 {
    let x = player.x + 2.2;
    let z = player.z - 2.2;
    if (this.target) {
      const dx = this.target.x - player.x;
      const dz = this.target.z - player.z;
      const d = Math.hypot(dx, dz);
      const lead = Math.min(this.leadMetres, d);
      x = d < 0.01 ? this.target.x : player.x + (dx / d) * lead;
      z = d < 0.01 ? this.target.z : player.z + (dz / d) * lead;
    }
    return new THREE.Vector3(x, this.groundAt(x, z) + 0.075, z);
  }

  private flyTo(to: THREE.Vector3) {
    const from = this.root.position.clone();
    this.mode = { kind: 'flying', from, to, t: 0, seconds: Math.max(0.5, from.distanceTo(to) / FLIGHT_SPEED) };
  }

  update(dt: number, player: THREE.Vector3) {
    if (!this.root.visible) return;
    this.time += dt;
    const mode = this.mode;
    if (mode.kind === 'flying') {
      mode.t = Math.min(1, mode.t + dt / mode.seconds);
      const k = mode.t * mode.t * (3 - 2 * mode.t);
      const arc = Math.sin(mode.t * Math.PI) * Math.min(2.2, 0.6 + mode.from.distanceTo(mode.to) * 0.18);
      this.root.position.lerpVectors(mode.from, mode.to, k);
      this.root.position.y += arc;
      const heading = Math.atan2(mode.to.x - mode.from.x, mode.to.z - mode.from.z);
      this.root.rotation.set(0, heading, 0);
      // chickadees fly in bursts: a few fast beats, then a short glide
      const beating = Math.sin(this.time * 9) > -0.3;
      const flap = beating ? Math.sin(this.time * 60) * 1.1 : 0.15;
      for (const w of this.wings) w.scale.set(1, 1, 1);
      this.wings[0]!.rotation.z = -flap;
      this.wings[1]!.rotation.z = flap;
      if (mode.t >= 1) {
        this.mode = { kind: 'perched' };
        if (this.leaving) this.hide();
      }
      return;
    }
    // folded: wings lie along the flanks
    this.wings[0]!.rotation.z = 1.35;
    this.wings[1]!.rotation.z = -1.35;
    for (const w of this.wings) w.scale.set(0.55, 1, 1.1);
    // perched: look around in little jerks, hop now and then
    this.root.rotation.y += Math.sin(this.time * 2.3) > 0.96 ? 0.5 : 0;
    this.hopIn -= dt;
    if (this.pinned) return;
    if (this.wary > 0) {
      this.wary -= dt;
      if (this.wary <= 0) this.flyTo(this.perchFor(player));
      return;
    }
    const perch = this.perchFor(player);
    const here = this.root.position;
    const playerNear = Math.hypot(player.x - here.x, player.z - here.z) < Math.min(HOP_WHEN_WITHIN, this.leadMetres * 0.6);
    const strayed = Math.hypot(perch.x - here.x, perch.z - here.z) > LEAD_METRES * 1.8;
    const atGoal = this.target && Math.hypot(this.target.x - here.x, this.target.z - here.z) < 0.6;
    if ((playerNear && !atGoal) || strayed) this.flyTo(perch);
  }
}
