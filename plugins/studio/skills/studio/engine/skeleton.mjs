// kit glb -> skeleton.json {nodes:[{name,parent,t,r,s}], joints:[names]} (rest pose, node order of the file)
import fs from 'fs'; import { createRequire } from 'module';
const req = createRequire(process.env.STUDIO_NODE_MODULES + '/x.js'), { NodeIO } = req('@gltf-transform/core'), { ALL_EXTENSIONS } = req('@gltf-transform/extensions'), { MeshoptDecoder } = req('meshoptimizer');
await MeshoptDecoder.ready; const d = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(process.argv[2]);
const N = d.getRoot().listNodes();
fs.writeFileSync(process.argv[3], JSON.stringify({ nodes: N.map(n => ({ name: n.getName(), parent: N.indexOf(n.getParentNode()), t: n.getTranslation(), r: n.getRotation(), s: n.getScale() })) }));
