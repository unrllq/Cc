// post.mjs in.glb out.glb '{"max":2048,"remove":["Icosphere"],"norm":{"h":1.7}|{"scale":1}|null,"alphaMask":["matname"],"quality":82}'
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { textureCompress, dedup, prune, getBounds, unpartition, metalRough, simplify, weld } from '@gltf-transform/functions';
import sharp from 'sharp';
import { MeshoptSimplifier } from 'meshoptimizer';

const [inp, out, optsJson] = process.argv.slice(2);
const o = JSON.parse(optsJson || '{}');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(inp);
const root = doc.getRoot();

for (const n of root.listNodes()) {
  if ((o.remove || []).some(r => n.getName() === r || n.getName().startsWith(r + '.'))) n.dispose();
}
for (const m of root.listMaterials()) {
  if ((o.alphaMask || []).includes(m.getName()) || (o.alphaMask || []).includes('*')) { m.setAlphaMode('MASK'); m.setAlphaCutoff(0.5); }
  if ((o.blend || []).includes(m.getName())) m.setAlphaMode('BLEND');
  if ((o.doubleSided || []).includes(m.getName()) || (o.doubleSided || []).includes('*')) m.setDoubleSided(true);
}

// normalize: wrap scene roots into one node, base on y=0, centered xz, scaled to meters
if (o.norm) {
  const scene = root.listScenes()[0];
  const kids = scene.listChildren();
  const wrap = doc.createNode(o.id || 'ROOT');
  for (const k of kids) { scene.removeChild(k); wrap.addChild(k); }
  scene.addChild(wrap);
  let b = getBounds(scene);
  let d = [0, 1, 2].map(i => b.max[i] - b.min[i]);
  let s = o.norm.scale ?? (o.norm.h ? o.norm.h / d[1] : o.norm.max ? o.norm.max / Math.max(...d) : 1);
  wrap.setScale([s, s, s]);
  b = getBounds(scene);
  wrap.setTranslation([-(b.min[0] + b.max[0]) / 2, -b.min[1], -(b.min[2] + b.max[2]) / 2]);
  b = getBounds(scene);
  d = [0, 1, 2].map(i => +(b.max[i] - b.min[i]).toFixed(3));
  console.log('@@DIMS', JSON.stringify({ w: d[0], h: d[1], d: d[2] }));
} else if (o.dims !== false) {
  const b = getBounds(root.listScenes()[0]);
  const d = [0, 1, 2].map(i => +(b.max[i] - b.min[i]).toFixed(3));
  console.log('@@DIMS', JSON.stringify({ w: d[0], h: d[1], d: d[2] }));
}

if (root.listExtensionsUsed().some(e => e.extensionName === 'KHR_materials_pbrSpecularGlossiness')) { await doc.transform(metalRough()); console.log('@@specgloss->metalrough'); }
if (o.simplify) { await MeshoptSimplifier.ready; await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: o.simplify, error: 0.002 })); }
await doc.transform(
  dedup(),
  prune({ keepLeaves: false }),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [o.max || 2048, o.max || 2048], quality: o.quality || 82 }),
  unpartition(),
);
await io.write(out, doc);
const verts = root.listMeshes().reduce((a, m) => a + m.listPrimitives().reduce((x, p) => x + (p.getAttribute('POSITION')?.getCount() || 0), 0), 0);
console.log('@@INFO', JSON.stringify({ verts, anims: root.listAnimations().map(a => a.getName()), skins: root.listSkins().length, nodes: root.listNodes().length }));
