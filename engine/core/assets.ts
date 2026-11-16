/**
 * Asset loading: meshopt-compressed glTF with KTX2 textures, and plain image textures.
 * Adapted from Island's core/Assets.ts (MIT, github.com/starknightt/island).
 */
import * as THREE from 'three/webgpu';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/** maps that hold data, not colour: sampled raw, never sRGB-decoded */
const DATA_MAPS = ['normalMap', 'roughnessMap', 'metalnessMap', 'aoMap'] as const;

export class Assets {
  private readonly gltf: GLTFLoader;
  private readonly ktx2: KTX2Loader;
  private readonly textures = new THREE.TextureLoader();
  private readonly cache = new Map<string, Promise<GLTF>>();

  constructor(renderer: THREE.WebGPURenderer) {
    const workers = Math.max(2, Math.min(4, Math.floor((navigator.hardwareConcurrency || 4) / 2)));
    this.ktx2 = new KTX2Loader().setTranscoderPath('/basis/').setWorkerLimit(workers);
    this.ktx2.detectSupport(renderer);
    this.gltf = new GLTFLoader().setKTX2Loader(this.ktx2).setMeshoptDecoder(MeshoptDecoder);
  }

  loadGLTF(url: string): Promise<GLTF> {
    let p = this.cache.get(url);
    if (!p) {
      p = this.gltf.loadAsync(url).then((g) => {
        // our KTX2 encodes flag every map sRGB; KTX2Loader picks the GPU format from that flag, which bends normals
        g.scene.traverse((o) => {
          const mats = (o as THREE.Mesh).material;
          if (!mats) return;
          for (const m of Array.isArray(mats) ? mats : [mats]) {
            for (const key of DATA_MAPS) {
              const t = (m as unknown as Record<string, THREE.Texture | null | undefined>)[key];
              if (t && t.colorSpace !== THREE.NoColorSpace) {
                t.colorSpace = THREE.NoColorSpace;
                t.needsUpdate = true;
              }
            }
          }
        });
        return g;
      });
      this.cache.set(url, p);
    }
    return p;
  }

  async loadTexture(url: string, { color, repeat }: { color: boolean; repeat: number }): Promise<THREE.Texture> {
    const t = await this.textures.loadAsync(url);
    t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.anisotropy = 8;
    return t;
  }

  dispose() {
    this.ktx2.dispose();
  }
}
