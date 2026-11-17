// Runs inside headless Chrome for rocketbox-to-glb.mts. Plain JS on purpose: it is served raw, never compiled.
import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

window.convert = async ({ name, height, inspect }) => {
  const manager = new THREE.LoadingManager();
  // the FBX names .tga files; we load PNG copies ourselves and ignore the embedded references
  manager.setURLModifier((url) => (/\.tga$/i.test(url) ? 'data:,' : url));
  const fbx = await new FBXLoader(manager).loadAsync(`/avatar/Export/${name}.fbx`);
  const meshes = [];
  fbx.traverse((o) => {
    if (o.isMesh) meshes.push({ name: o.name, faces: o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3, mats: (Array.isArray(o.material) ? o.material : [o.material]).map((m) => m.name) });
  });
  const box = new THREE.Box3().setFromObject(fbx);
  if (inspect) return { meshes, size: box.getSize(new THREE.Vector3()).toArray(), animations: fbx.animations.length };

  const keep = meshes.find((m) => /hipoly/i.test(m.name)) ?? meshes.reduce((a, b) => (b.faces > a.faces ? b : a));
  const drop = [];
  fbx.traverse((o) => o.isMesh && o.name !== keep.name && drop.push(o));
  fbx.traverse((o) => (o.isLight || o.isCamera) && drop.push(o));
  for (const o of drop) o.removeFromParent();

  const tex = async (file, color) => {
    const t = await new THREE.TextureLoader().loadAsync(`/avatar/png/${file}`);
    t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.name = file.replace('.png', '');
    return t;
  };
  const prefix = await (await fetch('/avatar/png/index.json')).json();
  const body = new THREE.MeshStandardMaterial({ name: `${prefix}_body`, map: await tex(`${prefix}_body_color.png`, true), normalMap: await tex(`${prefix}_body_normal.png`, false), roughness: 0.85 });
  const head = new THREE.MeshStandardMaterial({ name: `${prefix}_head`, map: await tex(`${prefix}_head_color.png`, true), normalMap: await tex(`${prefix}_head_normal.png`, false), roughness: 0.6 });
  const hair = new THREE.MeshStandardMaterial({ name: `${prefix}_opacity`, map: await tex(`${prefix}_opacity_color.png`, true), alphaTest: 0.5, transparent: false, side: THREE.DoubleSide, roughness: 0.6 });
  fbx.traverse((o) => {
    if (!o.isMesh) return;
    const pick = (m) => (/head/i.test(m.name) ? head : /opacity|hair|lash/i.test(m.name) ? hair : body);
    o.material = Array.isArray(o.material) ? o.material.map(pick) : pick(o.material);
  });

  const s = height / box.getSize(new THREE.Vector3()).y;
  fbx.scale.multiplyScalar(s);
  fbx.updateMatrixWorld(true);
  const glb = (await new GLTFExporter().parseAsync(fbx, { binary: true, animations: [], onlyVisible: false }));
  const bytes = new Uint8Array(glb);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { meshes, kept: keep.name, scale: s, glb: btoa(bin) };
};
window.convertReady = true;
