// node shots.mjs <url> <out.jpg> [n] [WxH]
import { createRequire } from 'module'; import fs from 'fs';
const require=createRequire((process.env.NODE_PATH||'/usr/lib/node_modules')+'/');const {chromium}=require('playwright');
const [,,url,out,nArg='12',size='720x1280']=process.argv;const [W,H]=size.split('x').map(Number);const n=+nArg;
const exe=['/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>fs.existsSync(p));
const b=await chromium.launch({executablePath:exe,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:W/2|0,height:H/2|0},deviceScaleFactor:2});
const errs=[];p.on('pageerror',e=>{errs.push(e.message);console.log('[page error]',e.message)});p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log('[console]',m.text())});
await p.addInitScript(()=>{window.__BRAWL_TEST=true});
await p.goto(url);await p.waitForFunction(()=>window.ready===true,null,{timeout:120000});
const shots=[];
shots.push(await p.screenshot({type:'jpeg',quality:80}));
await p.evaluate(()=>{document.getElementById('demoB').click()});
const total=Math.round(30*22),every=Math.floor(total/(n-1));
for(let i=0;i<total;i++){
  await p.evaluate(()=>window.__step(1/30));
  if(i%every===every-1&&shots.length<n){await p.evaluate(()=>window.__render());shots.push(await p.screenshot({type:'jpeg',quality:80}))}
}
const st=await p.evaluate(()=>{const g=window.__game;return {p1:[g.p1.hp|0,g.p1.state,g.p1.x.toFixed(2)],p2:[g.p2.hp|0,g.p2.state,g.p2.x.toFixed(2)],wins:g.wins,round:g.round}});
console.log('[shots] state',JSON.stringify(st),'errors',errs.length);
await b.close();
const dir=out.replace(/\.jpg$/,'_frames');fs.mkdirSync(dir,{recursive:true});shots.forEach((s,i)=>fs.writeFileSync(`${dir}/s${String(i).padStart(2,'0')}.jpg`,s));
console.log('[shots] frames',dir);
