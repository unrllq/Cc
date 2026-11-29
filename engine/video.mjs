// node video.mjs <url> <framesDir> <seconds> <WxH> <mode>
import { createRequire } from 'module'; import fs from 'fs';
const require=createRequire((process.env.NODE_PATH||'/usr/lib/node_modules')+'/');const {chromium}=require('playwright');
const [,,url,dir,secs='25',size='1080x1920',mode='demo']=process.argv;const [W,H]=size.split('x').map(Number);
fs.mkdirSync(dir,{recursive:true});
const exe=['/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>fs.existsSync(p));
const b=await chromium.launch({executablePath:exe,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:W/2|0,height:H/2|0},deviceScaleFactor:2});
p.on('pageerror',e=>console.log('[page error]',e.message));
await p.addInitScript(()=>{window.__BRAWL_TEST=true});
await p.goto(url);await p.waitForFunction(()=>window.ready===true,null,{timeout:120000});
await p.evaluate(m=>{document.getElementById(m==='demo'?'demoB':'playB').click();document.getElementById('tools').style.display='none'},mode);
const n=Math.round(+secs*30);const t0=Date.now();
for(let i=0;i<n;i++){await p.evaluate(()=>{window.__step(1/30);window.__render()});
 fs.writeFileSync(`${dir}/f${String(i).padStart(5,'0')}.jpg`,await p.screenshot({type:'jpeg',quality:88}));
 if(i%60===0)console.log('[brawl] кадр',i,'/',n,((Date.now()-t0)/1000|0)+'s')}
await b.close();
