/** Sun, sky dome, ambient and fog, driven by a time-of-day preset. The sun's shadow box follows the player. */
import * as THREE from 'three/webgpu';
import { SkyMesh } from 'three/addons/objects/SkyMesh.js';
import { densityFogFactor, exp, fog, max, mix, positionWorld, uniform } from 'three/tsl';
import type { TimeOfDay } from '../core/params';
import { LIGHT_PRESETS, type LightPreset } from './timeOfDay';

const SHADOW_HALF = 28;
const SUN_DISTANCE = 60;

export class Lighting {
  readonly sun = new THREE.DirectionalLight(0xffffff, 2);
  readonly hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  readonly sky = new SkyMesh();
  private readonly fogColor = uniform(new THREE.Color());
  private readonly fogDensity = uniform(0.01);
  private readonly sunDir = new THREE.Vector3();
  private readonly background = new THREE.Color();
  private preset: LightPreset = LIGHT_PRESETS.morning;

  constructor(scene: THREE.Scene, shadowMapSize: number, castShadows: boolean) {
    this.sun.castShadow = castShadows;
    this.sun.shadow.mapSize.set(shadowMapSize, shadowMapSize);
    const cam = this.sun.shadow.camera;
    cam.left = cam.bottom = -SHADOW_HALF;
    cam.right = cam.top = SHADOW_HALF;
    cam.near = 1;
    cam.far = SUN_DISTANCE * 2.5;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    this.sky.scale.setScalar(1500);
    scene.add(this.sun, this.sun.target, this.hemi, this.sky);
    // mist pools low in the valley: full density near the floor, a third of it 10 m up (the floor rises toward the falls)
    const floorY = positionWorld.z.negate().add(200).mul(0.045);
    const height = max(positionWorld.y.sub(floorY), 0);
    scene.fogNode = fog(this.fogColor, densityFogFactor(this.fogDensity).mul(mix(0.35, 1, exp(height.div(-6)))));
    scene.background = this.background;
  }

  apply(tod: TimeOfDay, renderer: THREE.WebGPURenderer) {
    const p = (this.preset = LIGHT_PRESETS[tod]);
    const elev = THREE.MathUtils.degToRad(p.sunElevation);
    const azim = THREE.MathUtils.degToRad(p.sunAzimuth);
    this.sunDir.set(Math.cos(elev) * Math.sin(azim), Math.sin(elev), Math.cos(elev) * Math.cos(azim));
    this.sun.color.setHex(p.sunColor);
    this.sun.intensity = p.sunIntensity;
    this.hemi.color.setHex(p.skyColor);
    this.hemi.groundColor.setHex(p.groundColor);
    this.hemi.intensity = p.hemiIntensity;
    this.fogColor.value.setHex(p.fogColor);
    this.fogDensity.value = p.fogDensity;
    this.sky.sunPosition.value.copy(this.sunDir);
    this.sky.turbidity.value = p.turbidity;
    this.sky.rayleigh.value = p.rayleigh;
    renderer.toneMappingExposure = p.exposure;
    this.sky.visible = p.backdrop === 'sky';
    this.background.setHex(p.fogColor);
  }

  /** keep the shadow box centred on the player, snapped to texels so shadows don't shimmer */
  follow(target: THREE.Vector3) {
    const texel = (SHADOW_HALF * 2) / this.sun.shadow.mapSize.x;
    const cx = Math.round(target.x / texel) * texel;
    const cz = Math.round(target.z / texel) * texel;
    this.sun.target.position.set(cx, target.y, cz);
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.sunDir, SUN_DISTANCE);
  }

  get current(): LightPreset {
    return this.preset;
  }
}
