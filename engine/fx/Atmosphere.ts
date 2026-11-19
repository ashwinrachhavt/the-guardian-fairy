/**
 * What hangs in the air, everywhere she walks, and changes with the story (DESIGN_SYSTEM §2). Each mote reads the
 * Hollowing at its own place: where the forest is alive, ember pollen rises and rhododendron petals fall; in the
 * Hollow nothing rises and only pale ash comes down. One instanced sprite, wrapped around the camera on the GPU.
 */
import * as THREE from 'three/webgpu';
import { cameraPosition, hash, instanceIndex, mix, sin, smoothstep, step, time, uniform, uv, vec3 } from 'three/tsl';
import type { WorldState } from '../world/WorldState';
import type { Vec3Node } from '../core/tsl';

/** the box of air the motes live in (m): it travels with the camera and motes wrap from one side to the other */
const BOX = new THREE.Vector3(38, 13, 38);
const EMBER = vec3(0.95, 0.77, 0.43);
const RHODO = vec3(0.85, 0.55, 0.69);
const ASH = vec3(0.8, 0.87, 0.92);
/** a firefly's light: deep ember, so it stays gold through the night's exposure and does not burn out to white */
const FIREFLY = vec3(1.0, 0.56, 0.13);
/** more motes than the tier's base count: the storybook air is full of drifting light (V1a) */
const FULLNESS = 1.4;

export class Atmosphere {
  readonly sprite: THREE.Sprite;
  private readonly center = uniform(new THREE.Vector3());
  /** how bright the motes burn: low in daylight, high at night when the pollen become fireflies */
  readonly glow = uniform(1);
  /** 0 = day, 1 = night: rising motes blink like fireflies */
  readonly night = uniform(0);

  constructor(world: WorldState, count: number) {
    const material = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false });
    const seed = vec3(hash(instanceIndex), hash(instanceIndex.add(1013)), hash(instanceIndex.add(2027)));
    const phase = hash(instanceIndex.add(4057)).mul(6.283);
    const falls = step(0.58, hash(instanceIndex.add(3041)));
    const box = vec3(BOX.x, BOX.y, BOX.z);
    const drift = mix(vec3(0.1, 0.09, 0.06), vec3(0.22, -0.42, 0.13), falls);
    const wander = vec3(sin(time.mul(0.7).add(phase)), sin(time.mul(0.45).add(phase.mul(2.1))).mul(0.4), sin(time.mul(0.6).add(phase.mul(1.3)))).mul(0.4);
    const free = seed.mul(box).add(drift.mul(time)).add(wander);
    const local = free.sub(this.center).div(box).fract().sub(0.5).mul(box);
    const position = this.center.add(local);
    const alive = world.hollowAt(position as unknown as Vec3Node).oneMinus();

    const blink = sin(time.mul(1.7).add(phase.mul(7))).mul(0.5).add(0.5);
    const firefly = this.night.mul(falls.oneMinus());
    const twinkle = mix(sin(time.mul(2.3).add(phase)).mul(0.25).add(0.75), blink.mul(blink), firefly);
    // in the Hollow the rising motes go out, and what falls is thin and pale
    const present = mix(falls.mul(0.45), 1, alive);
    const edge = smoothstep(0.5, 0.36, local.xz.length().div(BOX.x));
    const near = smoothstep(1.2, 3.5, position.sub(cameraPosition).length());
    const soft = uv().sub(0.5).length().mul(2).oneMinus().clamp(0, 1);

    material.positionNode = position;
    material.scaleNode = mix(mix(0.085, 0.13, falls), 0.07, alive.oneMinus()).mul(hash(instanceIndex.add(5081)).mul(0.6).add(0.7)).mul(firefly.mul(0.9).add(1));
    material.colorNode = mix(ASH, mix(mix(EMBER, FIREFLY, firefly), RHODO, falls), alive).mul(this.glow).mul(mix(1, 0.34, firefly));
    material.opacityNode = soft.mul(soft).mul(twinkle).mul(present).mul(edge).mul(near);

    this.sprite = new THREE.Sprite(material);
    this.sprite.count = Math.round(count * FULLNESS);
    this.sprite.frustumCulled = false;
    this.sprite.name = 'atmosphere';
  }

  /** keep the box of air a little ahead of the camera, where she is looking */
  follow(camera: THREE.Vector3, forward: THREE.Vector3) {
    this.center.value.set(camera.x + forward.x * 9, camera.y + 2.5, camera.z + forward.z * 9);
  }
}
