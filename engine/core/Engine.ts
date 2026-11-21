/**
 * Renderer, post pipeline and the frame loop. WebGPU first; three falls back to WebGL 2 on its own, and
 * `forceWebGL` makes the fallback testable. Pattern follows Island's core/Engine.ts (MIT).
 */
import * as THREE from 'three/webgpu';
import { mix, pass, renderOutput, screenUV, smoothstep, vec4 } from 'three/tsl';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { sharpen } from 'three/addons/tsl/display/SharpenNode.js';
import { graded } from './grade';
import { FramePacer, PAUSED_FPS, ResolutionGovernor, drawRatio } from './pacing';
import { VIEW } from './view';
import type { Knobs } from './quality';
import type { Vec3Node } from './tsl';

export type Updater = (dt: number, elapsed: number) => void;

export type FrameStats = {
  backend: 'webgpu' | 'webgl2';
  fps: number;
  frameMsP95: number;
  drawCalls: number;
  triangles: number;
  /** frames rendered since start */
  frames: number;
  /** pixels in the drawing buffer: what every full-screen pass pays for */
  pixels: number;
  /** geometries and textures alive on the GPU */
  geometries: number;
  textures: number;
};

const MAX_DT = 1 / 15;
const FRAME_WINDOW = 240;

export class Engine {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 2000);
  private readonly pipeline: THREE.RenderPipeline;
  private readonly updaters: Updater[] = [];
  private readonly frameMs: number[] = [];
  private readonly resizeObserver: ResizeObserver;
  private readonly lookDirection = new THREE.Vector3();
  private readonly pacer = new FramePacer();
  private readonly governor = new ResolutionGovernor();
  private lastTime = -1;
  private drawCalls = 0;
  private triangles = 0;
  /** something opaque covers the whole picture (a film): the world keeps its time but nothing is drawn */
  covered = false;
  /** the world is paused behind a menu: the picture is still, so it is drawn only a few times a second */
  still = false;
  elapsed = 0;
  frames = 0;
  /** main-thread ms spent in the last frame's updates and render submission */
  cpuMs = 0;
  /** stops world time for deterministic captures; rendering continues */
  frozen = false;

  private constructor(
    readonly renderer: THREE.WebGPURenderer,
    private readonly container: HTMLElement,
    private readonly knobs: Knobs,
  ) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.9;
    renderer.shadowMap.enabled = knobs.shadows;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';

    this.pipeline = new THREE.RenderPipeline(renderer);
    const scenePass = pass(this.scene, this.camera);
    const color = scenePass.getTextureNode('output');
    let image: THREE.Node = color;
    if (knobs.ao) {
      // occlusion from the scene's own depth (no second geometry pass): it settles plants and stones onto the ground
      const occlusion = ao(scenePass.getTextureNode('depth'), null as unknown as THREE.Node, this.camera); // the types omit the documented null: normals come from depth
      occlusion.resolutionScale = 0.5;
      occlusion.samples.value = knobs.aoSamples;
      occlusion.radius.value = 0.55;
      occlusion.distanceExponent.value = 1.4;
      // occlusion belongs in the shade: on bright mist and sky it only shows as grain
      const brightness = color.r.mul(0.3).add(color.g.mul(0.59)).add(color.b.mul(0.11));
      image = color.mul(mix(1, occlusion.getTextureNode().r, smoothstep(1.1, 0.35, brightness).mul(0.8)));
    }
    const hdr = image as typeof color;
    const glow = knobs.bloom ? bloom(hdr, 0.18, 0.35, 0.9) : null;
    glow?.setResolutionScale(knobs.bloomScale);
    const lit = glow ? hdr.add(glow) : hdr;
    // a lens's soft falloff toward the corners
    const vignette = smoothstep(0.92, 0.38, screenUV.sub(0.5).length());
    // tone mapping and the display transfer happen here and not after the chain, so the grade works on the picture
    // as it will be seen; it is a few instructions in this same pass, on every tier
    this.pipeline.outputColorTransform = false;
    const display = renderOutput(lit.mul(mix(0.78, 1, vignette)));
    const finished = vec4(graded(display.rgb as unknown as Vec3Node), display.a);
    // the picture is drawn smaller than a Retina screen and stretched to it: sharpening gives its edges back
    this.pipeline.outputNode = knobs.sharpness === null ? finished : sharpen(finished, knobs.sharpness);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
  }

  static async create(container: HTMLElement, knobs: Knobs, forceWebGL: boolean): Promise<Engine> {
    const renderer = new THREE.WebGPURenderer({ antialias: knobs.antialias, forceWebGL, powerPreference: 'high-performance' });
    await renderer.init();
    return new Engine(renderer, container, knobs);
  }

  get backend(): FrameStats['backend'] {
    const b = this.renderer.backend as unknown as { isWebGPUBackend?: boolean };
    return b.isWebGPUBackend ? 'webgpu' : 'webgl2';
  }

  onUpdate(fn: Updater) {
    this.updaters.push(fn);
  }

  /** draw one frame through the whole chain without running the world: builds every pipeline that frame needs */
  renderOnce() {
    this.pipeline.render();
  }

  start() {
    void this.renderer.setAnimationLoop((now: number) => this.frame(now));
  }

  private frame(nowMs: number) {
    // a paused world is a still picture, and a 120 Hz display asks for twice the frames the game needs
    this.pacer.setRate(this.still ? PAUSED_FPS : this.knobs.frameCap);
    if (!this.pacer.due(nowMs)) return;
    const now = nowMs / 1000;
    const rawDt = this.lastTime < 0 ? 1 / 60 : now - this.lastTime;
    this.lastTime = now;
    const dt = Math.min(rawDt, MAX_DT);
    if (!this.frozen) this.elapsed += dt;
    const t0 = performance.now();
    for (const fn of this.updaters) fn(this.frozen ? 0 : dt, this.elapsed);
    VIEW.pitch = Math.asin(THREE.MathUtils.clamp(this.camera.getWorldDirection(this.lookDirection).y, -1, 1));
    if (!this.covered) {
      this.pipeline.render();
      // read here: the counts are cleared on display ticks that draw nothing
      this.drawCalls = this.renderer.info.render.drawCalls;
      this.triangles = this.renderer.info.render.triangles;
    }
    this.frames++;
    if (this.knobs.governor && !this.still && !this.covered && this.governor.sample(rawDt * 1000) !== null) this.resize();
    this.frameMs.push(rawDt * 1000);
    if (this.frameMs.length > FRAME_WINDOW) this.frameMs.shift();
    this.cpuMs = performance.now() - t0;
  }

  stats(): FrameStats {
    const sorted = [...this.frameMs].sort((a, b) => a - b);
    const mean = sorted.reduce((s, v) => s + v, 0) / Math.max(1, sorted.length);
    return {
      backend: this.backend,
      fps: mean > 0 ? 1000 / mean : 0,
      frameMsP95: sorted[Math.floor(sorted.length * 0.95)] ?? 0,
      drawCalls: this.drawCalls,
      triangles: this.triangles,
      frames: this.frames,
      pixels: this.renderer.domElement.width * this.renderer.domElement.height,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
    };
  }

  private resize() {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setPixelRatio(drawRatio(w, h, window.devicePixelRatio, this.knobs, this.governor.scale));
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  dispose() {
    void this.renderer.setAnimationLoop(null);
    this.resizeObserver.disconnect();
    this.pipeline.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
