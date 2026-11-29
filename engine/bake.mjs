// node bake.mjs <serverBase> <modelUrlPath> <outPack.json> [mapOnly]
import { createRequire } from 'module'; import fs from 'fs';
const require=createRequire((process.env.NODE_PATH||'/usr/lib/node_modules')+'/');const {chromium}=require('playwright');
const [,,base,model,out,mapOnly]=process.argv;
const exe=['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser'].find(p=>fs.existsSync(p));
const b=await chromium.launch({executablePath:exe,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage();p.on('pageerror',e=>console.log('[page error]',e.message));
await p.goto(base+'/kit/engine/bake.html');await p.waitForFunction(()=>window.ready,null,{timeout:60000});
try{
 const info=await p.evaluate(m=>window.prepare(m),model);console.log('[brawl] MAP '+JSON.stringify(info));
 if(!mapOnly){const files=fs.readdirSync(new URL('../anims/',import.meta.url)).filter(f=>/\.fbx$/i.test(f));
  const json=await p.evaluate(f=>window.bakeAll(f),files);fs.writeFileSync(out,json);console.log('[brawl] pack',(json.length/1024|0)+'KB',files.length,'clips')}
}catch(e){console.log('[brawl] ERROR',e.message);process.exitCode=1}
await b.close();
