/** Prints a GLB's meshes, textures, clips and skeleton: `pnpm tsx tools/char/inspect-glb.mts <file.glb>`. */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(process.argv[2]!);
const root = doc.getRoot();
console.log('meshes', root.listMeshes().length, 'skins', root.listSkins().length);
for (const m of root.listMeshes()) for (const p of m.listPrimitives()) console.log(' prim verts', p.getAttribute('POSITION')?.getCount(), 'tris', (p.getIndices()?.getCount() ?? 0) / 3, 'attrs', p.listSemantics().join(','));
for (const t of root.listTextures()) console.log(' tex', t.getName(), t.getMimeType(), t.getSize(), t.getImage()?.byteLength);
for (const a of root.listAnimations()) console.log(' anim', a.getName(), 'channels', a.listChannels().length, 'dur', Math.max(...a.listSamplers().map((s) => { const i = s.getInput()!; return i.getMax([])[0]!; })));
for (const s of root.listSkins()) console.log(' joints', s.listJoints().map((j) => j.getName()).join(' '));
const scene = root.listScenes()[0]!;
const walk = (n: any, d = 0) => { if (d < 3) console.log('  '.repeat(d) + n.getName(), 't', n.getTranslation().map((v: number) => +v.toFixed(2)), 's', n.getScale().map((v: number) => +v.toFixed(3))); for (const c of n.listChildren()) walk(c, d + 1); };
for (const n of scene.listChildren()) walk(n);
for (const a of root.listAnimations()) {
  for (const c of a.listChannels()) {
    const node = c.getTargetNode()!.getName();
    if (!['Hips', 'Spine02', 'LeftUpLeg', 'LeftLeg', 'Armature', 'char1'].includes(node)) continue;
    const out = c.getSampler()!.getOutput()!;
    console.log('  first key', node, c.getTargetPath(), Array.from(out.getElement(0, [])).map((v) => +(v as number).toFixed(3)));
  }
}
for (const n of root.listNodes()) if (['Armature', 'char1', 'Hips', 'LeftUpLeg', 'LeftLeg'].includes(n.getName())) console.log('  rest', n.getName(), 't', n.getTranslation().map((v) => +v.toFixed(2)), 'r', n.getRotation().map((v) => +v.toFixed(3)), 's', n.getScale().map((v) => +v.toFixed(3)));
