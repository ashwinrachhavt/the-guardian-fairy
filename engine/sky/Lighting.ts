/** Sun, sky dome, ambient and fog, driven by a time-of-day preset. The sun's shadow box follows the player. */
import * as THREE from 'three/webgpu';
import { SkyMesh } from 'three/addons/objects/SkyMesh.js';
import { cameraPosition, densityFogFactor, dot, exp, fog, max, mix, positionWorld, positionWorldDirection, pow, smoothstep, uniform } from 'three/tsl';
import { GRADE } from '../core/grade';
import type { Vec3Node } from '../core/tsl';
import type { TimeOfDay } from '../core/params';
import { SunriseSky } from './SunriseSky';
import { SHADOW_ONLY_LAYER, SUNLIGHT } from './sunlight';
import { LIGHT_PRESETS, type LightPreset } from './timeOfDay';

const SHADOW_HALF = 28;
const SUN_DISTANCE = 60;

export class Lighting {
  readonly sun = new THREE.DirectionalLight(0xffffff, 2);
  readonly hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  readonly sky = new SkyMesh();
  private readonly sunrise = new SunriseSky();
  private readonly fogColor = uniform(new THREE.Color());
  private readonly fogDensity = uniform(0.01);
  private readonly sunGlow = uniform(0);
  /** world z of the wall of mist across the valley (she walks toward −z); far below the valley = no wall */
  readonly mistFront = uniform(-1e6);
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
    // the shadow pass also draws the stand-ins that only cast (veg/InstancedLod)
    cam.layers.enable(SHADOW_ONLY_LAYER);
    this.sky.scale.setScalar(1500);
    scene.add(this.sun, this.sun.target, this.hemi, this.sky, this.sunrise.mesh);
    // mist pools low in the valley: full density near the floor, a third of it 10 m up (the floor rises toward the falls)
    const floorY = positionWorld.z.negate().add(200).mul(0.045);
    const height = max(positionWorld.y.sub(floorY), 0);
    const valleyMist = densityFogFactor(this.fogDensity).mul(mix(0.35, 1, exp(height.div(-6))));
    // up the valley from the mist front the forest has not been remembered yet: everything there is lost in mist
    const wall = smoothstep(this.mistFront.add(16), this.mistFront.sub(4), positionWorld.z).mul(0.97);
    // mist catches the light: toward the sun it takes the sun's colour, wide and soft, with a brighter heart
    const lit = (toward: Vec3Node) => {
      const facing = dot(toward, SUNLIGHT.direction).max(0);
      const glow = pow(facing, 3).mul(0.6).add(pow(facing, 24).mul(0.4)).mul(this.sunGlow);
      return mix(this.fogColor, mix(this.fogColor, SUNLIGHT.color, 0.75).mul(1.25), glow);
    };
    scene.fogNode = fog(lit(positionWorld.sub(cameraPosition).normalize() as unknown as Vec3Node), max(valleyMist, wall));
    // the flat backdrop is the same mist, so far trees fade into it without an edge
    scene.backgroundNode = lit(positionWorldDirection as unknown as Vec3Node);
    scene.background = this.background;
  }

  apply(tod: TimeOfDay, renderer: THREE.WebGPURenderer) {
    this.show(LIGHT_PRESETS[tod], renderer);
  }

  /** a preset part-way between two times of day (k: 0 = from, 1 = to); the backdrop switches at the midpoint */
  blend(from: LightPreset, to: TimeOfDay, k: number, renderer: THREE.WebGPURenderer) {
    const b = LIGHT_PRESETS[to];
    const n = (x: number, y: number) => x + (y - x) * k;
    const c = (x: number, y: number) => new THREE.Color(x).lerp(new THREE.Color(y), k).getHex();
    this.show(
      {
        sunElevation: n(from.sunElevation, b.sunElevation), sunAzimuth: n(from.sunAzimuth, b.sunAzimuth), sunColor: c(from.sunColor, b.sunColor),
        sunIntensity: n(from.sunIntensity, b.sunIntensity), skyColor: c(from.skyColor, b.skyColor), groundColor: c(from.groundColor, b.groundColor),
        hemiIntensity: n(from.hemiIntensity, b.hemiIntensity), fogColor: c(from.fogColor, b.fogColor), fogDensity: n(from.fogDensity, b.fogDensity),
        exposure: n(from.exposure, b.exposure), turbidity: n(from.turbidity, b.turbidity), rayleigh: n(from.rayleigh, b.rayleigh),
        backdrop: k < 0.5 ? from.backdrop : b.backdrop,
        grade: { saturation: n(from.grade.saturation, b.grade.saturation), contrast: n(from.grade.contrast, b.grade.contrast), split: n(from.grade.split, b.grade.split) },
        sunGlow: n(from.sunGlow, b.sunGlow), leafGlow: n(from.leafGlow, b.leafGlow), canopyLeak: n(from.canopyLeak, b.canopyLeak), shadowBlur: n(from.shadowBlur, b.shadowBlur),
        moonFloor: n(from.moonFloor, b.moonFloor),
      },
      renderer,
    );
  }

  private show(p: LightPreset, renderer: THREE.WebGPURenderer) {
    this.preset = p;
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
    this.sunrise.mesh.visible = p.backdrop === 'sunrise';
    this.sunrise.aim(this.sunDir);
    this.background.setHex(p.fogColor);
    this.sunGlow.value = p.sunGlow;
    SUNLIGHT.direction.value.copy(this.sunDir);
    SUNLIGHT.color.value.setHex(p.sunColor);
    SUNLIGHT.leafGlow.value = p.leafGlow;
    SUNLIGHT.canopyLeak.value = p.canopyLeak;
    SUNLIGHT.moonFloor.value = p.moonFloor;
    this.sun.shadow.radius = p.shadowBlur;
    GRADE.saturation.value = p.grade.saturation;
    GRADE.contrast.value = p.grade.contrast;
    GRADE.split.value = p.grade.split;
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
