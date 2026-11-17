/**
 * Copies animation clips from one Rocketbox-rigged GLB onto another by bone name, then optimizes the result.
 * Every Rocketbox adult shares the 3ds Max Biped skeleton, so local bone rotations transfer directly; only the
 * pelvis translation is rescaled to the target's hip height. Source clips: Quaternius UAL (CC0) already retargeted
 * onto Rocketbox by the Island project (MIT).
 *
 *   pnpm tsx tools/char/attach-clips.mts <target.glb> <clips-source.glb> <out.glb> [--maxtex=1024]
 *     [--clips=a,b]       only these clips (to add clips to a finished character)
 *     [--keep-textures]   leave textures as they are (a finished character's are already compressed)
 */
import { NodeIO, type Document, type Node as GNode } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, textureCompress, meshopt, resample } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { Quaternion, Vector3 } from 'three';

const [targetPath, sourcePath, outPath] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!targetPath || !sourcePath || !outPath) throw new Error('usage: attach-clips.mts <target.glb> <clips.glb> <out.glb>');
const maxTex = Number(process.argv.find((a) => a.startsWith('--maxtex='))?.slice(9) ?? 1024);

export const CLIPS = ['idle', 'walk', 'jog', 'sprint', 'interact', 'sit', 'crouch', 'idle_arms', 'walk_carry', 'jump_start', 'fall', 'land'];
const only = process.argv.find((a) => a.startsWith('--clips='))?.slice(8).split(',');
const wanted = only ?? CLIPS;
const keepTextures = process.argv.includes('--keep-textures');
const PELVIS = 'Bip01_Pelvis';

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

const key = (name: string) => name.replace(/[\s.]/g, '_');
const nodesByName = (doc: Document) => new Map(doc.getRoot().listNodes().map((n) => [key(n.getName()), n]));

const target = await io.read(targetPath);
const source = await io.read(sourcePath);
const targetNodes = nodesByName(target);
const sourceNodes = nodesByName(source);

const need = (nodes: Map<string, GNode>, name: string) => {
  const n = nodes.get(name);
  if (!n) throw new Error(`no ${name}`);
  return n;
};
// The two exports orient Bip01 and the pelvis differently (Blender vs three's FBXLoader). Keeping each frame's
// world-space pelvis pose means rewriting its local rotation as q' = Sp * inverse(Hp) * q, with Sp / Hp the target /
// source pelvis rest rotations; children use the shared Biped convention and transfer unchanged.
const quat = (q: number[]) => new Quaternion(q[0], q[1], q[2], q[3]);
const pelvisFix = quat(need(targetNodes, PELVIS).getRotation()).multiply(quat(need(sourceNodes, PELVIS).getRotation()).invert());
// hip bob is in Bip01 units (cm on both rigs); scale it by the hip-height ratio
const hipRatio = need(targetNodes, 'Bip01').getTranslation()[1]! / (need(sourceNodes, 'Bip01').getTranslation()[1]! * 100);
console.log(`hip ratio ${hipRatio.toFixed(3)}`);
const tmpQ = new Quaternion();
const tmpV = new Vector3();

// lights and cameras from the FBX scene have no place in a character file
for (const n of target.getRoot().listNodes()) {
  if (n.getExtension('KHR_lights_punctual') || n.getCamera()) n.dispose();
}

const buffer = target.getRoot().listBuffers()[0] ?? target.createBuffer();
const missing = new Set<string>();
for (const anim of source.getRoot().listAnimations()) {
  if (!wanted.includes(anim.getName())) continue;
  if (target.getRoot().listAnimations().some((a) => a.getName() === anim.getName())) throw new Error(`target already has "${anim.getName()}"`);
  const out = target.createAnimation(anim.getName());
  for (const ch of anim.listChannels()) {
    const srcNode = ch.getTargetNode();
    const path = ch.getTargetPath();
    const sampler = ch.getSampler();
    if (!srcNode || !path || !sampler) continue;
    const name = key(srcNode.getName());
    const dst = targetNodes.get(name);
    if (!dst) {
      missing.add(name);
      continue;
    }
    if (path === 'translation' && name !== PELVIS) continue;
    const input = sampler.getInput()!;
    const output = sampler.getOutput()!;
    const times = new Float32Array(input.getCount());
    for (let i = 0; i < times.length; i++) times[i] = input.getScalar(i);
    const size = output.getElementSize();
    const values = new Float32Array(output.getCount() * size);
    const el: number[] = [];
    for (let i = 0; i < output.getCount(); i++) {
      output.getElement(i, el);
      if (name === PELVIS && path === 'rotation') {
        tmpQ.set(el[0]!, el[1]!, el[2]!, el[3]!).premultiply(pelvisFix).normalize();
        values.set([tmpQ.x, tmpQ.y, tmpQ.z, tmpQ.w], i * 4);
      } else if (name === PELVIS && path === 'translation') {
        tmpV.set(el[0]!, el[1]!, el[2]!).applyQuaternion(pelvisFix).multiplyScalar(hipRatio);
        values.set([tmpV.x, tmpV.y, tmpV.z], i * 3);
      } else {
        for (let k = 0; k < size; k++) values[i * size + k] = el[k] ?? 0;
      }
    }
    const tIn = target.createAccessor().setArray(times).setType('SCALAR').setBuffer(buffer);
    const tOut = target.createAccessor().setArray(values).setType(output.getType()).setBuffer(buffer);
    const s = target.createAnimationSampler().setInput(tIn).setOutput(tOut).setInterpolation(sampler.getInterpolation());
    out.addSampler(s).addChannel(target.createAnimationChannel().setTargetNode(dst).setTargetPath(path).setSampler(s));
  }
  console.log(`clip ${anim.getName()}: ${out.listChannels().length} channels`);
}
if (missing.size) console.log(`bones missing on target: ${[...missing].join(', ')}`);

await target.transform(
  resample(),
  dedup(),
  prune(),
  ...(keepTextures ? [] : [textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [maxTex, maxTex], quality: 88 })]),
  meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
);
await io.write(outPath, target);
console.log(`wrote ${outPath}`);
