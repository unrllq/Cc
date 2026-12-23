/* ===================================================================
   DROP KIT — film core (shared by film_launch.html / film_review.html)
   Frame-driven: NOTHING animates by itself. Every property = f(frame).
   Needs: #gl canvas 1080×1920, #bg/#fg layers, <script id="mesh"> with
   preview.json from sdf_cover.py (or pack_mesh.py), window.CFG.
   =================================================================== */
'use strict';
const W=1080,H=1920,FPS=24;
const PINK='#ff2fb3',HOT='#ff2f9a',ACID='#39ff14',YEL='#ffe94a',BLUE='#1e6bff',INK='#050505';
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t;
const eOut=t=>1-Math.pow(1-clamp(t),3),eIn=t=>Math.pow(clamp(t),3);
const eIO=t=>{t=clamp(t);return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;};
const eBack=t=>{t=clamp(t);const c=1.9;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2);};
function hash(n){const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s);}
function hexLin(h){const n=parseInt(h.slice(1),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255].map(v=>Math.pow(v,2.2));}

/* ---------- WebGL ---------- */
const cv=document.getElementById('gl');
const gl=cv.getContext('webgl',{antialias:true,alpha:true,premultipliedAlpha:false,preserveDrawingBuffer:true});
gl.getExtension('OES_element_index_uint');
const VS=`attribute vec3 aP;attribute vec3 aN;uniform mat4 uM,uVP;varying vec3 vW,vN,vL;
void main(){vec4 w=uM*vec4(aP,1.);vW=w.xyz;vN=(uM*vec4(aN,0.)).xyz;vL=aP;gl_Position=uVP*w;}`;
const FS=`precision highp float;uniform vec3 uCol,uRimCol,uEdge,uCam;uniform float uMetal,uRim,uShin,uSpec,uRevealOn,uReveal,uGrid;
varying vec3 vW,vN,vL;
void main(){
 if(uRevealOn>.5&&vL.z>uReveal)discard;
 vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;vec3 V=normalize(uCam-vW);
 vec3 L1=normalize(vec3(.45,.8,.65)),L2=normalize(vec3(-.8,.15,.35));
 float d1=max(dot(N,L1),0.),d2=max(dot(N,L2),0.),hemi=.5+.5*N.y;vec3 base=uCol;
 if(uGrid>.5){vec2 g=abs(fract(vW.xz/10.)-.5);base=mix(base,vec3(.06),step(.46,max(g.x,g.y))*.8);base*=1.-smoothstep(60.,115.,length(vW.xz))*.7;}
 vec3 Hh=normalize(L1+V);float sp=pow(max(dot(N,Hh),0.),uShin)*uSpec;
 vec3 diff=base*(.14+.2*hemi+.78*d1+.28*d2)+vec3(sp);vec3 R=reflect(-V,N);
 float env=.12+.75*smoothstep(-.3,.9,R.y)+1.1*exp(-pow((R.x-.55)*5.,2.))+.6*exp(-pow((R.x+.7)*6.,2.));
 vec3 c=mix(diff,base*env+vec3(sp*1.5),uMetal);
 c+=uRimCol*pow(1.-max(dot(N,V),0.),3.)*uRim;
 if(uRevealOn>.5){c=mix(c,uEdge*1.8,smoothstep(uReveal-1.4,uReveal,vL.z));}
 c=c/(1.+c*.3);gl_FragColor=vec4(pow(c,vec3(1./2.2)),1.);}`;
function sh(t,s){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw gl.getShaderInfoLog(o);return o;}
const prog=gl.createProgram();gl.attachShader(prog,sh(gl.VERTEX_SHADER,VS));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);gl.useProgram(prog);
const U={};['uM','uVP','uCol','uRimCol','uEdge','uCam','uMetal','uRim','uShin','uSpec','uRevealOn','uReveal','uGrid'].forEach(k=>U[k]=gl.getUniformLocation(prog,k));
const aP=gl.getAttribLocation(prog,'aP'),aN=gl.getAttribLocation(prog,'aN');
function normals(pos,idx){const n=new Float32Array(pos.length);for(let i=0;i<idx.length;i+=3){const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3;
  const ux=pos[b]-pos[a],uy=pos[b+1]-pos[a+1],uz=pos[b+2]-pos[a+2],vx=pos[c]-pos[a],vy=pos[c+1]-pos[a+1],vz=pos[c+2]-pos[a+2];
  const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;for(const k of[a,b,c]){n[k]+=nx;n[k+1]+=ny;n[k+2]+=nz;}}
  for(let i=0;i<n.length;i+=3){const l=Math.hypot(n[i],n[i+1],n[i+2])||1;n[i]/=l;n[i+1]/=l;n[i+2]/=l;}return n;}
function upload(pos,idx){const m={n:idx.length};m.p=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,m.p);gl.bufferData(gl.ARRAY_BUFFER,pos,gl.STATIC_DRAW);
  m.nb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,m.nb);gl.bufferData(gl.ARRAY_BUFFER,normals(pos,idx),gl.STATIC_DRAW);
  m.i=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.i);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);return m;}
function se(t,p){const c=Math.cos(t),s=Math.sin(t);return[Math.sign(c)*Math.pow(Math.abs(c),2/p),Math.sign(s)*Math.pow(Math.abs(s),2/p)];}
/* rounded-box "host" (the thing the product sits on), mm */
function supGrid(A,B,D,zc,p,nu,nv){const pos=[],idx=[];for(let j=0;j<=nv;j++){const be=-Math.PI/2+Math.PI*j/nv,c=Math.max(0,Math.cos(be)),s=Math.sin(be),k=Math.pow(c,2/3),z=zc+D*Math.sign(s)*Math.pow(Math.abs(s),2/3);
  for(let i=0;i<nu;i++){const e=se(i/nu*Math.PI*2,p);pos.push(A*e[0]*k,B*e[1]*k,z);}}
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*nu+i,b=j*nu+(i+1)%nu;idx.push(a,b,a+nu,b,b+nu,a+nu);}
  return upload(new Float32Array(pos),new Uint32Array(idx));}
let PRODUCT,HOST,HOSTIN,BED;
async function loadMeshes(){
  const all=JSON.parse(document.getElementById('mesh').textContent),d=all[CFG.meshKey||Object.keys(all)[0]];
  const bin=Uint8Array.from(atob(d.b),c=>c.charCodeAt(0));
  const buf=await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const q=new Int16Array(buf,0,d.nv*3),pos=new Float32Array(d.nv*3);for(let i=0;i<pos.length;i++)pos[i]=q[i]/200;
  PRODUCT=upload(pos,new Uint32Array(buf.slice(d.nv*6),0,d.nf*3));
  const h=CFG.host||{w:87,h:104,d:34,p:4.2};
  HOST=supGrid(h.w/2,h.h/2,h.d/2,0,h.p,160,80);
  HOSTIN=supGrid(h.w/2-3,h.h/2-3,h.d/3,-h.d*.7,h.p-.2,140,40);
  BED=upload(new Float32Array([-130,0,-130,130,0,-130,130,0,130,-130,0,130]),new Uint32Array([0,2,1,0,3,2]));
}
/* mat4 column-major */
const M={
 mul(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s;}return o;},
 id(){const o=new Float32Array(16);o[0]=o[5]=o[10]=o[15]=1;return o;},
 T(x,y,z){const o=M.id();o[12]=x;o[13]=y;o[14]=z;return o;},Sc(s){const o=M.id();o[0]=o[5]=o[10]=s;return o;},
 RX(a){const o=M.id(),c=Math.cos(a),s=Math.sin(a);o[5]=c;o[6]=s;o[9]=-s;o[10]=c;return o;},
 RY(a){const o=M.id(),c=Math.cos(a),s=Math.sin(a);o[0]=c;o[2]=-s;o[8]=s;o[10]=c;return o;},
 chain(...m){return m.reduce((a,b)=>M.mul(a,b));},
 persp(fy,as,n,f){const t=1/Math.tan(fy/2),o=new Float32Array(16);o[0]=t/as;o[5]=t;o[10]=(f+n)/(n-f);o[11]=-1;o[14]=2*f*n/(n-f);return o;},
 look(e,c,u){let z=[e[0]-c[0],e[1]-c[1],e[2]-c[2]];let l=Math.hypot(...z);z=z.map(v=>v/l);
  let x=[u[1]*z[2]-u[2]*z[1],u[2]*z[0]-u[0]*z[2],u[0]*z[1]-u[1]*z[0]];l=Math.hypot(...x);x=x.map(v=>v/l);
  const y=[z[1]*x[2]-z[2]*x[1],z[2]*x[0]-z[0]*x[2],z[0]*x[1]-z[1]*x[0]];
  return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-(x[0]*e[0]+x[1]*e[1]+x[2]*e[2]),-(y[0]*e[0]+y[1]*e[1]+y[2]*e[2]),-(z[0]*e[0]+z[1]*e[1]+z[2]*e[2]),1]);},
 ap(m,p){const x=p[0],y=p[1],z=p[2];return[m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14],m[3]*x+m[7]*y+m[11]*z+m[15]];}
};
/* camera into a screen zone {x,y,w,h} (defaults to full frame) */
let VP,CAM,ZONE={x:0,y:0,w:W,h:H};
function camera(eye,tgt,fov,z){ZONE=z||{x:0,y:0,w:W,h:H};gl.viewport(ZONE.x,H-(ZONE.y+ZONE.h),ZONE.w,ZONE.h);CAM=eye;
  VP=M.mul(M.persp(fov*Math.PI/180,ZONE.w/ZONE.h,5,5000),M.look(eye,tgt,[0,1,0]));}
function proj(model,p){const c=M.ap(M.mul(VP,model),p);return[ZONE.x+(c[0]/c[3]*.5+.5)*ZONE.w,ZONE.y+(1-(c[1]/c[3]*.5+.5))*ZONE.h];}
const MAT={
 main:{col:hexLin(HOT),metal:0,rim:.55,rimCol:hexLin('#ffb3df'),shin:22,spec:.18},
 bone:{col:hexLin('#ece5da'),metal:0,rim:.35,rimCol:[1,1,1],shin:22,spec:.15},
 voidm:{col:hexLin('#151517'),metal:0,rim:1.3,rimCol:hexLin(PINK),shin:40,spec:.35},
 alu:{col:hexLin('#c4c6cb'),metal:1,rim:.15,rimCol:[1,1,1],shin:60,spec:.6},
 knit:{col:hexLin('#6d6c70'),metal:0,rim:.1,rimCol:[1,1,1],shin:4,spec:.02},
 bed:{col:hexLin('#1b1b1e'),metal:0,rim:0,rimCol:[0,0,0],shin:10,spec:.05,grid:1}
};
function draw(mesh,model,mat,o={}){
  gl.uniformMatrix4fv(U.uM,false,model);gl.uniformMatrix4fv(U.uVP,false,VP);gl.uniform3fv(U.uCam,CAM);
  gl.uniform3fv(U.uCol,mat.col);gl.uniform3fv(U.uRimCol,mat.rimCol);gl.uniform1f(U.uMetal,mat.metal);gl.uniform1f(U.uRim,mat.rim);
  gl.uniform1f(U.uShin,mat.shin);gl.uniform1f(U.uSpec,mat.spec);gl.uniform1f(U.uGrid,mat.grid||0);
  gl.uniform1f(U.uRevealOn,o.reveal!==undefined?1:0);gl.uniform1f(U.uReveal,o.reveal||0);gl.uniform3fv(U.uEdge,hexLin(ACID));
  gl.bindBuffer(gl.ARRAY_BUFFER,mesh.p);gl.enableVertexAttribArray(aP);gl.vertexAttribPointer(aP,3,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ARRAY_BUFFER,mesh.nb);gl.enableVertexAttribArray(aN);gl.vertexAttribPointer(aN,3,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.i);gl.drawElements(gl.TRIANGLES,mesh.n,gl.UNSIGNED_INT,0);
}
/* print pose (lip on Z=0, z up) → product sitting on host */
const ON_HOST=()=>M.T(0,0,CFG.lipZ===undefined?-10:CFG.lipZ);
const PRINT_POSE=()=>M.RX(-Math.PI/2);               // lie on the bed (y up)
const PRINT_TOP=()=>CFG.printTop||42.5;              // product height in print pose, mm

/* ---------- DOM helpers ---------- */
function E(cls,parent,html,style){const e=document.createElement('div');e.className=cls;if(html!==undefined)e.innerHTML=html;if(style)Object.assign(e.style,style);parent.appendChild(e);return e;}
const S=(e,o)=>Object.assign(e.style,o);
/* dot-matrix text: 11px mono → threshold → cells (Cyrillic works) */
function pixelCanvas(text,cell,color){
  const c=document.createElement('canvas'),x=c.getContext('2d');x.font='bold 11px Mono';const w=Math.ceil(x.measureText(text).width)+2;
  c.width=w;c.height=14;x.font='bold 11px Mono';x.textBaseline='top';x.fillText(text,1,1);
  const d=x.getImageData(0,0,w,14).data,o=document.createElement('canvas');o.width=w*cell;o.height=14*cell;const y=o.getContext('2d');y.fillStyle=color;
  for(let j=0;j<14;j++)for(let i=0;i<w;i++)if(d[(j*w+i)*4+3]>110)y.fillRect(i*cell,j*cell,cell-1,cell-1);
  o.style.position='absolute';return o;}
function star(size,color){return `<svg width="${size}" height="${size}" viewBox="-50 -50 100 100"><path d="M0-50C6-10 10-6 50 0 10 6 6 10 0 50-6 10-10 6-50 0-10-6-6-10 0-50Z" fill="${color}"/></svg>`;}
function burst(size,color){let d='';for(let i=0;i<24;i++){const r=i%2?34:50,a=i/24*Math.PI*2;d+=(i?'L':'M')+(r*Math.cos(a)).toFixed(1)+' '+(r*Math.sin(a)).toFixed(1);}
  return `<svg width="${size}" height="${size}" viewBox="-52 -52 104 104"><path d="${d}Z" fill="${color}" stroke="#050505" stroke-width="3"/></svg>`;}
function slam(e,f,t0,base){const t=(f-t0)/7;if(t<0){e.style.opacity=0;return;}e.style.opacity=clamp(t*3);e.style.transform=`${base||''} scale(${t<1?lerp(2.3,1,eBack(t)):1})`;}
function pop(e,f,t0,base){const t=(f-t0)/6;e.style.opacity=t<0?0:1;e.style.transform=(base||'')+` scale(${t<0?0:eBack(t)})`;}
function typed(e,full,f,t0,cps){const n=Math.floor(clamp((f-t0)/FPS*cps,0,full.length));e.textContent=full.slice(0,n)+(n<full.length&&f>=t0&&(f>>2)%2?'▌':'');}
function fitW(e,maxW,start){let s=start;e.style.fontSize=s+'px';while(e.scrollWidth>maxW&&s>20){s-=4;e.style.fontSize=s+'px';}}
/* Layered Type Sculpture: N coloured copies offset along an angle = extruded poster type */
function sculpture(parent,text,size,layers,colA,colB){
  const g=E('a',parent);const ls=[];
  for(let i=0;i<layers;i++){const t=i/(layers-1),ca=hexLin(colA),cb=hexLin(colB);
    const c=ca.map((v,k)=>Math.round(255*Math.pow(lerp(v,cb[k],t),1/2.2)));ls.push(E('a big',g,text,{fontSize:size+'px',left:0,top:0,color:`rgb(${c})`}));}
  ls.push(E('a big',g,text,{fontSize:size+'px',left:0,top:0,color:'#fff'}));
  return{g,ls,set(depth,ang){const n=ls.length;ls.forEach((e,i)=>{const k=i/(n-1)*depth;e.style.transform=`translate(${Math.cos(ang)*k}px,${Math.sin(ang)*k}px)`;});}};}
/* callout: dot on a projected 3D point + line + pill */
function callout(parent,svg,text){const lab=E('a pill',parent,text);
  const ln=document.createElementNS('http://www.w3.org/2000/svg','line');ln.setAttribute('stroke','#fff');ln.setAttribute('stroke-width','3');svg.appendChild(ln);
  const d=document.createElementNS('http://www.w3.org/2000/svg','circle');d.setAttribute('r','8');d.setAttribute('fill',ACID);svg.appendChild(d);
  return{lab,ln,d,place(q,lx,ly,k,vis,right){d.setAttribute('cx',q[0]);d.setAttribute('cy',q[1]);d.style.opacity=vis?1:0;
    ln.setAttribute('x1',q[0]);ln.setAttribute('y1',q[1]);ln.setAttribute('x2',lerp(q[0],right?lx:lx+lab.offsetWidth,k));ln.setAttribute('y2',lerp(q[1],ly+24,k));ln.style.opacity=vis?1:0;
    S(lab,{left:lx+'px',top:ly+'px'});}};}
/* Bayer pixel dissolve (cuts). y0 lets it run only in a zone (split format) */
const BAY=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5],PAL=[PINK,YEL,ACID,INK,BLUE,'#ff8fdc'];
function dither(tx,p,y0,cols,seed){if(p<=0)return;for(let y=Math.floor((y0||0)/60);y<32;y++)for(let x=0;x<18;x++)
  if(BAY[(x%4)+(y%4)*4]/16<p*1.07){tx.fillStyle=cols[Math.floor(hash(x*31+y*7+(seed||0))*cols.length)];tx.fillRect(x*60,y*60,60,60);}}
function cursorCanvas(){const cc=document.createElement('canvas');cc.width=12;cc.height=19;const cx=cc.getContext('2d');
  ['X...........','XX..........','XWX.........','XWWX........','XWWWX.......','XWWWWX......','XWWWWWX.....','XWWWWWWX....','XWWWWWWWX...','XWWWWWWWWX..','XWWWWWWWWWX.','XWWWWWWXXXXX','XWWWXWWX....','XWWX.XWWX...','XWX..XWWX...','XX....XWWX..','X.....XWWX..','.......XWWX.','........XX..']
  .forEach((r,y)=>[...r].forEach((ch,x)=>{if(ch!=='.'){cx.fillStyle=ch==='X'?INK:'#fff';cx.fillRect(x,y,1,1);}}));
  S(cc,{width:'84px',height:'133px',imageRendering:'pixelated'});return cc;}
function clearGL(){gl.viewport(0,0,W,H);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);}
