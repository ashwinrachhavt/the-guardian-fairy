// Runs inside headless Chrome for bake-trees.mts. Plain JS on purpose: it is served raw, never compiled.
import * as THREE from 'three';
import { Tree, TreePreset } from '@dgreenheck/ez-tree';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

const merge = (target, src) => {
  for (const [k, v] of Object.entries(src)) {
    if (v && typeof v === 'object' && !Array.isArray(v) && typeof target[k] === 'object') merge(target[k], v);
    else target[k] = v;
  }
};

const tris = (mesh) => (mesh.geometry.index ? mesh.geometry.index.count : mesh.geometry.attributes.position.count) / 3;

window.inspectPresets = () => {
  const out = {};
  for (const name of Object.keys(TreePreset)) {
    const t = new Tree();
    t.loadPreset(name);
    t.generate();
    const box = new THREE.Box3().setFromObject(t);
    out[name] = { branches: tris(t.branchesMesh), leaves: tris(t.leavesMesh), height: box.max.y - box.min.y, width: box.max.x - box.min.x, bark: t.options.bark.type, leaf: t.options.leaves.type, count: t.options.leaves.count, levels: t.options.branch.levels };
  }
  return out;
};

/** spec: { preset, overrides, height } -> GLB (base64) plus stats; also renders a preview PNG */
window.bakeTree = async ({ preset, overrides, height }) => {
  const t = new Tree();
  t.loadPreset(preset);
  merge(t.options, overrides);
  t.generate();
  const box = new THREE.Box3().setFromObject(t);
  const s = height / (box.max.y - box.min.y);
  t.scale.setScalar(s);
  t.updateMatrixWorld(true);
  // plain standard materials: the exporter writes them, and the game rebuilds node materials anyway
  const swap = (mesh, alpha) => {
    const m = mesh.material;
    mesh.material = new THREE.MeshStandardMaterial({ name: mesh === t.leavesMesh ? 'leaves' : 'bark', map: m.map, normalMap: m.normalMap ?? null, color: m.color, alphaTest: alpha ? 0.5 : 0, side: alpha ? THREE.DoubleSide : THREE.FrontSide, roughness: 0.9 });
  };
  swap(t.branchesMesh, false);
  swap(t.leavesMesh, true);
  const stats = { branches: tris(t.branchesMesh), leaves: tris(t.leavesMesh), scale: s };

  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(400, 600);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xcfd9de);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x445533, 1.6), t);
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.position.set(5, 10, 7);
  scene.add(sun);
  const cam = new THREE.PerspectiveCamera(40, 400 / 600, 0.1, 500);
  cam.position.set(0, height * 0.45, height * 1.6);
  cam.lookAt(0, height * 0.5, 0);
  renderer.render(scene, cam);
  const preview = renderer.domElement.toDataURL('image/png');
  renderer.dispose();

  const glb = await new GLTFExporter().parseAsync(t, { binary: true });
  const bytes = new Uint8Array(glb);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { stats, preview, glb: btoa(bin) };
};
window.treeReady = true;
