/**
 * Granny at dawn (author, 2026-11-17): a vast spirit of the forest, many times Sage's height, made of thousands of
 * small soft lights the colour of rhododendron and ember. She gathers out of rising petals, bows her head in a cloud
 * of curls, raises one hand with a light in it and cups a great rhododendron bloom in the other. No features are
 * drawn on her face (DECISIONS S14): she is a presence, not a portrait. The shape lives in grannyShape.ts.
 */
import * as THREE from 'three/webgpu';
import { cos, float, hash, instanceIndex, instancedBufferAttribute, mix, sin, smoothstep, time, uniform, uv, vec3 } from 'three/tsl';
import type { Vec4Node } from '../core/tsl';
import { buildSpiritLights } from './grannyShape';

export { SPIRIT_HEIGHT } from './grannyShape';

const EMBER = vec3(1.0, 0.68, 0.28);
const RHODO = vec3(0.92, 0.42, 0.64);
const WARM_WHITE = vec3(1, 0.88, 0.7);

export class GrannySpirit {
  readonly group = new THREE.Group();
  /** 0 = not there, 1 = fully gathered */
  readonly presence = uniform(0);
  private readonly lamp = new THREE.PointLight(0xf2c46d, 0, 60);
  private readonly bloomLamp = new THREE.PointLight(0xd98bb0, 0, 30);
  private target = 0;

  constructor() {
    this.group.name = 'granny-spirit';
    this.group.visible = false;
    const { count, data } = buildSpiritLights();
    // two vec4 streams: place and size, then weight, tone, kind and gather delay
    const place = new Float32Array(count * 4);
    const info = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      place.set(data.subarray(i * 8, i * 8 + 4), i * 4);
      info.set(data.subarray(i * 8 + 4, i * 8 + 8), i * 4);
    }
    const aPlace = instancedBufferAttribute(new THREE.InstancedBufferAttribute(place, 4), 'vec4') as unknown as Vec4Node;
    const aInfo = instancedBufferAttribute(new THREE.InstancedBufferAttribute(info, 4), 'vec4') as unknown as Vec4Node;

    const seed = hash(instanceIndex);
    const seed2 = hash(instanceIndex.add(977));
    const phase = seed.mul(6.283);
    const weight = aInfo.x;
    const tone = aInfo.y;
    const isPetal = aInfo.z;
    const delay = aInfo.w;
    // each light gathers at its own moment, from the heart outward, so she forms out of the air and does not switch on
    const here = smoothstep(delay.mul(0.62), delay.mul(0.62).add(0.38), this.presence);
    const arrive = here.oneMinus().pow(2).oneMinus();

    // her body: a slow sway that grows toward the hem, a little drift, and a swirl in from the ground while she gathers
    const base = aPlace.xyz;
    const hem = float(9.5).sub(base.y).div(9.5).clamp(0, 1);
    const sway = vec3(
      sin(time.mul(0.55).add(base.y.mul(0.45)).add(phase)).mul(hem).mul(0.28),
      sin(time.mul(0.8).add(phase)).mul(0.05),
      sin(time.mul(0.4).add(base.y.mul(0.3)).add(phase.mul(2))).mul(hem).mul(0.14),
    );
    const lift = sin(time.mul(0.3).add(phase.mul(3))).mul(0.12);
    const comeFrom = seed.mul(6.283).add(here.oneMinus().mul(2.4));
    const startRadius = seed2.mul(4).add(3);
    const start = vec3(cos(comeFrom).mul(startRadius), seed2.mul(2.5).sub(0.2), sin(comeFrom).mul(startRadius));
    const bodyPlace = mix(start, base.add(sway).add(vec3(0, lift, 0)), arrive);

    // petals: they rise from the ground in a slow spiral and fade at both ends
    const life = time.mul(seed2.mul(0.025).add(0.035)).add(seed).fract();
    const spiral = aPlace.z.add(life.mul(1.6));
    const radius = aPlace.x.mul(life.mul(-0.3).add(1));
    // they stay about her feet and the hem, so they never smudge her outline into a column
    const petalPlace = vec3(cos(spiral).mul(radius), life.mul(3.6), sin(spiral).mul(radius).mul(0.75));
    const petalFade = sin(life.mul(3.1416)).pow(0.7);

    const material = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    material.positionNode = mix(bodyPlace, petalPlace, isPetal);
    material.scaleNode = aPlace.w.mul(1.4).mul(mix(here.sqrt(), petalFade, isPetal));

    const breathe = sin(time.mul(0.9).sub(base.y.mul(0.18)).add(base.z.mul(0.3))).mul(0.16).add(0.84);
    const twinkle = sin(time.mul(seed.mul(1.4).add(0.8)).add(phase.mul(5))).mul(0.2).add(0.8);
    const lower = smoothstep(-0.2, 2.6, base.y);
    const toneColor = mix(mix(EMBER, WARM_WHITE, tone.mul(2).clamp(0, 1)), RHODO, tone.sub(0.5).mul(2).clamp(0, 1));
    const disc = uv().sub(0.5).length().mul(2).oneMinus().clamp(0, 1);
    const soft = disc.mul(disc).mul(disc.mul(0.6).add(0.4));
    const lit = mix(here.mul(breathe).mul(twinkle).mul(mix(lower, 1, isPetal)), petalFade.mul(this.presence), isPetal);
    material.colorNode = toneColor.mul(weight).mul(0.8);
    material.opacityNode = soft.mul(lit);

    const lights = new THREE.Sprite(material);
    lights.count = count;
    lights.frustumCulled = false;
    lights.renderOrder = 3;

    // a faint warm veil behind her, so the lights read against a bright sky
    const veilMaterial = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false });
    const veilDisc = uv().sub(0.5).length().mul(2).oneMinus().clamp(0, 1);
    veilMaterial.colorNode = vec3(0.22, 0.1, 0.12);
    veilMaterial.opacityNode = veilDisc.pow(1.3).mul(this.presence).mul(0.7);
    const veil = new THREE.Sprite(veilMaterial);
    veil.scale.set(17, 20, 1);
    veil.position.set(0, 7.2, -1.8);
    veil.frustumCulled = false;
    veil.renderOrder = 2;

    this.lamp.position.set(0, 8, 3);
    this.bloomLamp.position.set(-1.35, 7.9, 3.4);
    this.group.add(veil, lights, this.lamp, this.bloomLamp);
  }

  /** stand her at a point on the ground, turned to face `toward` */
  appear(at: THREE.Vector3, toward: THREE.Vector3) {
    this.group.position.copy(at);
    this.group.rotation.y = Math.atan2(toward.x - at.x, toward.z - at.z);
    this.group.visible = true;
    this.target = 1;
  }

  leave() {
    this.target = 0;
  }

  update(dt: number) {
    if (!this.group.visible) return;
    // she gathers over a few seconds and lets go a little faster
    const rate = this.target > this.presence.value ? 0.22 : 0.4;
    this.presence.value = THREE.MathUtils.clamp(this.presence.value + Math.sign(this.target - this.presence.value) * rate * dt, 0, 1);
    this.lamp.intensity = this.presence.value * 25;
    this.bloomLamp.intensity = this.presence.value * 18;
    if (this.target === 0 && this.presence.value === 0) this.group.visible = false;
  }
}
