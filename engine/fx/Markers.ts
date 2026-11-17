/** Things to find: a sheet of paper lying on the ground with a soft ember glow above it, pulsing gently. */
import * as THREE from 'three/webgpu';
import { uv, vec3 } from 'three/tsl';

type Marker = { group: THREE.Group; glow: THREE.Sprite; phase: number };

export class Markers {
  readonly group = new THREE.Group();
  private readonly live = new Map<string, Marker>();
  private readonly paper = new THREE.MeshStandardNodeMaterial({ color: 0xf5eedd, roughness: 0.9, side: THREE.DoubleSide, emissive: 0x6b5a3a });
  private readonly glow: THREE.SpriteNodeMaterial;
  private readonly sheet = new THREE.PlaneGeometry(0.22, 0.3).rotateX(-Math.PI / 2);
  private time = 0;

  constructor(private readonly groundAt: (x: number, z: number) => number) {
    this.group.name = 'markers';
    this.glow = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const soft = uv().sub(0.5).length().mul(2).oneMinus().clamp(0, 1);
    this.glow.colorNode = vec3(0.95, 0.77, 0.43);
    this.glow.opacityNode = soft.mul(soft).mul(0.55);
  }

  set(markers: { id: string; x: number; z: number }[]) {
    for (const id of [...this.live.keys()]) this.remove(id);
    markers.forEach((m, i) => {
      const group = new THREE.Group();
      group.position.set(m.x, this.groundAt(m.x, m.z) + 0.06, m.z);
      const sheet = new THREE.Mesh(this.sheet, this.paper);
      sheet.rotation.set(0.08, i * 1.3, -0.05);
      const glow = new THREE.Sprite(this.glow);
      glow.position.y = 0.35;
      group.add(sheet, glow);
      this.group.add(group);
      this.live.set(m.id, { group, glow, phase: i * 1.7 });
    });
  }

  remove(id: string) {
    const m = this.live.get(id);
    if (!m) return;
    this.group.remove(m.group);
    this.live.delete(id);
  }

  update(dt: number) {
    this.time += dt;
    for (const m of this.live.values()) m.glow.scale.setScalar(1.1 + Math.sin(this.time * 1.8 + m.phase) * 0.25);
  }
}
