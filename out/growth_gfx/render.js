const fs=require('fs');const {chromium}=require('playwright');
const p=JSON.parse(fs.readFileSync('/root/gfx/plan.json'));
const html=fs.readFileSync('/root/gfx/index.html','utf8').replace('WORDS_JSON',JSON.stringify(p.words)).replace('SHOTS_JSON',JSON.stringify(p.shots));
fs.writeFileSync('/root/gfx/built.html',html);
const a=process.argv[2]||'';const force=a.includes(',');
const wid=+(process.argv[3]||0),nw=+(process.argv[4]||1);
const todo=force?a.split(',').map(Number):[...Array(p.n).keys()].filter(i=>i%nw===wid);
for(const d of ['bg','fg'])fs.mkdirSync('/root/gfx/'+d,{recursive:true});
(async()=>{const b=await chromium.launch();const pg=await b.newPage({viewport:{width:2160,height:1920}});
pg.on('pageerror',e=>console.log('[page error]',e.message));
await pg.goto('file:///root/gfx/built.html');await pg.waitForTimeout(500);
for(const i of todo){const n=String(i).padStart(5,'0');const bo=`/root/gfx/bg/${n}.jpg`,fo=`/root/gfx/fg/${n}.png`;
 if(!force&&fs.existsSync(bo)&&fs.existsSync(fo))continue;
 await pg.evaluate(`renderAt(${i})`);
 await pg.screenshot({path:bo,clip:{x:0,y:0,width:1080,height:1920},type:'jpeg',quality:90});
 await pg.screenshot({path:fo,clip:{x:1080,y:0,width:1080,height:1920},omitBackground:true});
 if(i%100===0)console.log('gfx',i);}
await b.close();console.log('ok',todo.length)})();
