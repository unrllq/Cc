// kit glb + body packs -> one GLB with every move as a named animation (Godot, Blender, Unreal via Blender)
// node moves.mjs model.glb body.json out.glb [only,names]
import fs from 'fs'; import { createRequire } from 'module';
const req = createRequire(process.env.STUDIO_NODE_MODULES + '/x.js'), { NodeIO } = req('@gltf-transform/core'), { ALL_EXTENSIONS } = req('@gltf-transform/extensions'), { dequantize } = req('@gltf-transform/functions'), { MeshoptDecoder } = req('meshoptimizer');
const [,, glb, bodyF, out, only] = process.argv; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }), d = await io.read(glb); await d.transform(dequantize());
const R = d.getRoot(), buf = R.listBuffers()[0], body = JSON.parse(fs.readFileSync(bodyF)), by = Object.fromEntries(R.listNodes().map(n => [n.getName(), n]));
R.listAnimations().forEach(a => a.dispose()); R.listMeshes().forEach(m => m.listPrimitives().forEach(p => { if (/Occlusion|Scalp/.test(p.getMaterial()?.getName() || '')) R.listNodes().filter(n => n.getMesh() === m).forEach(n => n.setMesh(null)); }));
let k = 0; const B = body.bones.length;
for (const [name, c] of Object.entries(body.clips)) {
  if (only && !only.split(',').includes(name)) continue; k++;
  const u = Buffer.from(c.q, 'base64'), q = new Int16Array(u.buffer.slice(u.byteOffset, u.byteOffset + u.length)), A = d.createAnimation(name);
  const T = d.createAccessor().setType('SCALAR').setArray(Float32Array.from({ length: c.n }, (_, i) => i / (c.n - 1) * c.dur)).setBuffer(buf);
  const add = (node, path, type, arr) => { const s = d.createAnimationSampler().setInput(T).setOutput(d.createAccessor().setType(type).setArray(arr).setBuffer(buf)); A.addSampler(s).addChannel(d.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(s)); };
  body.bones.forEach((b, j) => { const a = new Float32Array(c.n * 4); for (let i = 0; i < c.n; i++) { const o = (i * B + j) * 4, l = Math.hypot(q[o], q[o + 1], q[o + 2], q[o + 3]) || 1; for (let x = 0; x < 4; x++) a[i * 4 + x] = q[o + x] / l; } add(by[b.name], 'rotation', 'VEC4', a); });
  add(by[body.bones.find(b => b.role === 'Hips').name], 'translation', 'VEC3', Float32Array.from(c.hips));
}
R.listExtensionsUsed().filter(e => /meshopt|quantization/.test(e.extensionName)).forEach(e => e.dispose());
await io.write(out, d); console.log(`[studio] ${k} движений → ${out} (${(fs.statSync(out).size / 1e6).toFixed(1)} МБ)`);
