/**
 * Bigfoot's den (PRODUCT_SPEC §5.7): the old keeper sitting hunched at the foot of the cliff among the memories he
 * hoarded, each a small light held in glass. A primitive stand-in until a real model exists. He never threatens:
 * he turns to look, and at the end he opens his hands.
 */
import * as THREE from 'three/webgpu';
import { mix, texture, uniform, vec3 } from 'three/tsl';
import { mulberry32 } from '../core/random';
import { DEN } from '../world/valley/layout';

export type KeeperPose = 'hunched' | 'turned' | 'open';
const JARS = 110;

export class Den {
  readonly group = new THREE.Group();
  /** 0..1: how brightly the held memories glow (0 after he lets them go) */
  readonly glow = uniform(1);
  readonly jarPositions: THREE.Vector3[] = [];
  private readonly head: THREE.Group;
  private readonly arms: THREE.Group[] = [];
  private pose: KeeperPose = 'hunched';
  private amount = { turned: 0, open: 0 };
  private time = 0;
  private readonly keeper = new THREE.Group();
  /** the painted keeper, once his portraits have loaded: a tall card that always turns to face her */
  private portrait: THREE.Mesh | null = null;
  private readonly portraitMix = { turned: uniform(0), open: uniform(0) };

  constructor(groundAt: (x: number, z: number) => number) {
    this.group.name = 'den';
    const y = groundAt(DEN.x, DEN.z);
    const fur = new THREE.MeshStandardNodeMaterial({ color: 0x3a2a1e, roughness: 1 });
    const moss = new THREE.MeshStandardNodeMaterial({ color: 0x4d5f33, roughness: 1 });
    const part = (geo: THREE.BufferGeometry, m = fur) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.castShadow = true;
      return mesh;
    };
    const keeper = this.keeper;
    keeper.position.set(DEN.x, y, DEN.z);
    // he faces down the valley, toward whoever comes up the trail
    keeper.rotation.y = 0.35;
    const torso = part(new THREE.CapsuleGeometry(0.62, 0.9, 8, 16));
    torso.position.set(0, 1.15, 0);
    torso.rotation.x = 0.45;
    const shoulders = part(new THREE.SphereGeometry(0.7, 14, 12).scale(1.25, 0.7, 0.9), moss);
    shoulders.position.set(0, 1.78, 0.12);
    this.head = new THREE.Group();
    this.head.position.set(0, 2.0, 0.42);
    this.head.add(part(new THREE.SphereGeometry(0.36, 14, 12).scale(1, 1.15, 1)));
    const brow = part(new THREE.SphereGeometry(0.2, 10, 8).scale(1.5, 0.5, 0.8));
    brow.position.set(0, 0.1, 0.27);
    this.head.add(brow);
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), new THREE.MeshStandardNodeMaterial({ color: 0x1a120c, roughness: 0.2, emissive: 0x2a2014 }));
      eye.position.set(s * 0.13, 0.02, 0.33);
      this.head.add(eye);
      const arm = new THREE.Group();
      arm.position.set(s * 0.78, 1.7, 0.15);
      const upper = part(new THREE.CapsuleGeometry(0.2, 1.0, 6, 10));
      upper.position.y = -0.55;
      const hand = part(new THREE.SphereGeometry(0.24, 10, 10).scale(1, 0.7, 1.2));
      hand.position.set(0, -1.2, 0.1);
      arm.add(upper, hand);
      this.arms.push(arm);
      keeper.add(arm);
      const leg = part(new THREE.CapsuleGeometry(0.27, 0.8, 6, 10).rotateX(Math.PI / 2));
      leg.position.set(s * 0.42, 0.3, 0.75);
      keeper.add(leg);
    }
    keeper.add(torso, shoulders, this.head);
    this.group.add(keeper);

    // the hoard: jars and shards around him, more of them close in
    const rand = mulberry32(17);
    const glass = new THREE.MeshStandardNodeMaterial({ roughness: 0.15, transparent: true, opacity: 0.9 });
    const ember = vec3(0.95, 0.77, 0.43);
    const rhodo = vec3(0.85, 0.55, 0.69);
    glass.colorNode = vec3(0.72, 0.8, 0.82);
    glass.emissiveNode = ember.mul(this.glow.mul(0.22));
    const pink = glass.clone();
    pink.emissiveNode = rhodo.mul(this.glow.mul(0.22));
    const geo = new THREE.SphereGeometry(0.11, 10, 8).scale(1, 1.25, 1);
    for (const [material, count] of [[glass, 75], [pink, JARS - 75]] as const) {
      const jars = new THREE.InstancedMesh(geo, material, count);
      const m = new THREE.Matrix4();
      for (let i = 0; i < count; i++) {
        const a = rand() * Math.PI * 2;
        const r = 1.6 + rand() * rand() * 6.5;
        const x = DEN.x + Math.cos(a) * r;
        const z = DEN.z + Math.sin(a) * r * 0.8 + 1.5;
        const stack = rand() < 0.25 ? 0.26 : 0;
        const s = 0.7 + rand() * 0.9;
        const p = new THREE.Vector3(x, groundAt(x, z) + 0.12 * s + stack, z);
        m.compose(p, new THREE.Quaternion(), new THREE.Vector3(s, s, s));
        jars.setMatrixAt(i, m);
        this.jarPositions.push(p);
      }
      this.group.add(jars);
    }
    const hoardLight = new THREE.PointLight(0xf2c46d, 3, 16);
    hoardLight.position.set(DEN.x, y + 1.2, DEN.z + 2);
    hoardLight.name = 'hoard-light';
    this.group.add(hoardLight);
  }

  /**
   * Replace the stand-in with the keeper as the author's reference sheet shows him: three portraits of the same
   * seated figure (hunched, turned to look, hands open), cross-faded as his pose changes.
   */
  setPortraits(maps: Record<KeeperPose, THREE.Texture>) {
    // seated he is still taller than she is standing
    const height = 3.1;
    const material = new THREE.MeshStandardNodeMaterial({ roughness: 1, alphaTest: 0.5, side: THREE.DoubleSide });
    const { turned, open } = this.portraitMix;
    const [h, t, o] = [texture(maps.hunched), texture(maps.turned), texture(maps.open)];
    material.colorNode = mix(mix(h.rgb, t.rgb, turned), o.rgb, open);
    material.opacityNode = mix(mix(h.a, t.a, turned), o.a, open);
    const card = new THREE.Mesh(new THREE.PlaneGeometry(height, height).translate(0, height / 2 - 0.06, 0), material);
    card.position.copy(this.keeper.position);
    card.castShadow = true;
    card.name = 'keeper-portrait';
    this.portrait = card;
    this.group.add(card);
    this.keeper.visible = false;
  }

  setPose(pose: KeeperPose) {
    this.pose = pose;
  }

  update(dt: number, viewer?: THREE.Vector3) {
    this.time += dt;
    const ease = (current: number, target: number) => current + (target - current) * (1 - Math.exp(-dt * 1.6));
    this.amount.turned = ease(this.amount.turned, this.pose === 'hunched' ? 0 : 1);
    this.amount.open = ease(this.amount.open, this.pose === 'open' ? 1 : 0);
    // slow breathing; head down until he notices her, then lifted
    this.head.rotation.x = 0.55 - this.amount.turned * 0.6 + Math.sin(this.time * 0.8) * 0.03;
    this.head.rotation.y = this.amount.turned * -0.25;
    this.arms.forEach((arm, i) => {
      const s = i === 0 ? -1 : 1;
      arm.rotation.x = -0.5 - this.amount.open * 0.7;
      arm.rotation.z = s * (0.12 + this.amount.open * 0.85);
    });
    this.portraitMix.turned.value = this.amount.turned;
    this.portraitMix.open.value = this.amount.open;
    if (this.portrait && viewer) this.portrait.rotation.y = Math.atan2(viewer.x - this.portrait.position.x, viewer.z - this.portrait.position.z);
    const light = this.group.getObjectByName('hoard-light') as THREE.PointLight;
    light.intensity = 3 * this.glow.value;
  }
}
