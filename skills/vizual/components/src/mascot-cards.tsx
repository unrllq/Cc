mascot-cards.tsx
"use client";
// Mascot Cards by Louis Studios.
// 345 more hand-made React components at https://studios.lou15.com/?ref=21st-code
import * as React from "react";

/** One built in character body. */
export type MascotShape = "cloud" | "sprout" | "pebble" | "drop";

/** What a custom character render function receives on every frame. */
export interface MascotRenderInfo {
  /** Canvas width in device pixels. */
  width: number;
  /** Canvas height in device pixels. */
  height: number;
  /** Seconds since the deck mounted. */
  time: number;
  /** Pointer relative to the card, -1 to 1 on both axes (y grows downwards). */
  pointer: { x: number; y: number };
  /** 0 with the eyes open, 1 shut. */
  blink: number;
  /** Squish amount after a tap, about -1 to 1. */
  squish: number;
  /** The card's main colour. */
  color: string;
}

/** One card in the deck. */
export interface MascotCard {
  /** Name shown large in lowercase on the card. */
  name: string;
  /** Small line under the heading, top left of the card. Use 
 for a line break. */
  tagline?: string;
  /** Short description under the name. Use 
 for line breaks. */
  description?: string;
  /** Main colour of the character and the name. */
  color: string;
  /** Three colours the glossy skin shifts through. Defaults to shades of `color`. */
  colors?: [string, string, string];
  /** Built in character body. Defaults to "cloud". */
  shape?: MascotShape;
  /** Draws your own character into a 2D canvas instead of a built in body. */
  render?: (ctx: CanvasRenderingContext2D, info: MascotRenderInfo) => void;
}

export interface MascotCardsProps {
  /** The cards in the deck, each with a name, description, colour and a built in shape or a custom render function. */
  cards?: MascotCard[];
  /** Controlled index of the card in front. Pair with onIndexChange. */
  index?: number;
  /** Card in front on first render when uncontrolled. */
  defaultIndex?: number;
  /** Called with the new index and card whenever the card in front changes. */
  onIndexChange?: (index: number, card: MascotCard) => void;
  /** Called with the card when its round play button is pressed. */
  onAction?: (card: MascotCard) => void;
  /** Cycles through the cards on its own and moves a virtual pointer over the card. Defaults to false. */
  demo?: boolean;
  /** Milliseconds each card stays in front while cycling. */
  interval?: number;
  /** Two line heading at the top left of every card. Use 
 for the line break. */
  label?: string;
  /** Accessible name of the round play button on the card. */
  actionLabel?: string;
  /** Page colour behind the deck. */
  background?: string;
  /** Card face colour. */
  cardColor?: string;
  /** Main text colour on the card. */
  textColor?: string;
  /** Muted text colour on the card. */
  mutedColor?: string;
  /** Colour of the thumbnail dock under the card. */
  dockColor?: string;
  /** Colour of the cards that are not in front, in the dock. */
  inactiveColor?: string;
  /** Largest tilt of the card towards the pointer, in degrees. */
  tilt?: number;
  /** Shows a soft light glare that follows the pointer across the card. Defaults to true. */
  glare?: boolean;
  /** Font stack for all text. */
  font?: string;
  /** Class name on the root element. */
  className?: string;
  /** Inline style on the root element. */
  style?: React.CSSProperties;
}

const FONT = '"Montserrat", "Avenir Next", "Avenir", "Futura", "Helvetica Neue", system-ui, sans-serif';

export const defaultMascotCards: MascotCard[] = [
  {
    name: "mallow",
    tagline: "Louis Studios
collection",
    description: "A soft cloud of a pal
who floats in when
the day feels heavy.",
    shape: "cloud",
    color: "#a855f7",
    colors: ["#6d28d9", "#ec4899", "#22d3ee"],
  },
  {
    name: "sprig",
    tagline: "Louis Studios
collection",
    description: "A small green sprout
that grows a little
with every task done.",
    shape: "sprout",
    color: "#22c55e",
    colors: ["#059669", "#a3e635", "#06b6d4"],
  },
  {
    name: "pebble",
    tagline: "Louis Studios
collection",
    description: "A round, steady pal
who sits with you
through the long hours.",
    shape: "pebble",
    color: "#f97316",
    colors: ["#ea580c", "#f43f5e", "#facc15"],
  },
  {
    name: "ripple",
    tagline: "Louis Studios
collection",
    description: "A calm drop of blue
that keeps your notes
cool and in order.",
    shape: "drop",
    color: "#3b82f6",
    colors: ["#1d4ed8", "#8b5cf6", "#2dd4bf"],
  },
];

/* ---------------------------------------------------------------- layout (base px) */
const STAGE_W = 440;
const STAGE_H = 833;
const CARD_W = 375;
const CARD_H = 580;
const CARD_X = (STAGE_W - CARD_W) / 2;
const CARD_Y = 36;
const CHAR_TOP = 96;
const CHAR_H = 300;
const DOCK_Y = CARD_Y + CARD_H + 117;
const DOCK_H = 80;
const TRANS = 0.95; // seconds a card switch takes

/* ---------------------------------------------------------------- colour helpers */
function hexRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec((hex || "").trim());
  if (!m) {
    const r = /rgba?\(([^)]+)\)/i.exec(hex || "");
    if (r) {
      const p = r[1].split(/[ ,/]+/).map(parseFloat);
      return [p[0] / 255 || 0, p[1] / 255 || 0, p[2] / 255 || 0];
    }
    return [0.6, 0.4, 1];
  }
  let h = m[1];
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
function rgbHex(c: [number, number, number]) {
  return "#" + c.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, "0")).join("");
}
function shiftHue(hex: string, deg: number, light = 0): string {
  const [r, g, b] = hexRgb(hex);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (mx + mn) / 2;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  h = (h + deg + 360) % 360;
  const L = Math.max(0, Math.min(1, l + light));
  const q = L < 0.5 ? L * (1 + s) : L + s - L * s;
  const p = 2 * L - q;
  const f = (t: number) => {
    t = (t + 1) % 1;
    return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p;
  };
  return rgbHex([f(h / 360 + 1 / 3), f(h / 360), f(h / 360 - 1 / 3)]);
}
function paletteOf(card: MascotCard): [string, string, string] {
  if (card.colors && card.colors.length >= 3) return [card.colors[0], card.colors[1], card.colors[2]];
  return [shiftHue(card.color, 0, -0.08), shiftHue(card.color, 48, 0.05), shiftHue(card.color, -70, 0.05)];
}
const SHAPES: Record<MascotShape, number> = { cloud: 0, sprout: 1, pebble: 2, drop: 3 };

/* ---------------------------------------------------------------- the glossy character shader */
const VERT = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uShape;
uniform float uPhase;
uniform vec2 uLook;
uniform float uBlink;
uniform float uSquish;
uniform float uBob;
uniform float uHue;
uniform float uGlint;
uniform vec3 uColA;
uniform vec3 uColB;
uniform vec3 uColC;

mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float sdE(vec3 p,vec3 r){float k0=length(p/r);float k1=length(p/(r*r));return k0*(k0-1.)/k1;}
float sdS(vec3 p,float r){return length(p)-r;}
float sdCap(vec3 p,vec3 a,vec3 b,float r){vec3 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-r;}

vec3 toObj(vec3 p){
  p.y-=uBob*.05;
  p.xz=rot(-uLook.x*.32+.06*sin(uPhase*4.+1.3))*p.xz;
  p.yz=rot(uLook.y*.22)*p.yz;
  float s=uSquish*.11;
  p.y=(p.y+.78)/(1.-s)-.78;
  p.xz/=(1.+s*.8);
  return p;
}

float body(vec3 p){
  float d;
  if(uShape<.5){
    vec3 q=p;q.z*=1.22;
    d=sdS(q-vec3(0.,-.06,0.),.55);
    d=smin(d,sdS(q-vec3(-.52,-.2,0.),.38),.2);
    d=smin(d,sdS(q-vec3(.52,-.2,0.),.38),.2);
    d=smin(d,sdS(q-vec3(-.27,.33,0.),.4),.2);
    d=smin(d,sdS(q-vec3(.25,.39,0.),.44),.2);
    d=smin(d,sdE(q-vec3(0.,-.36,0.),vec3(.84,.32,.5)),.22);
    d/=1.22;
  }else if(uShape<1.5){
    d=sdE(p-vec3(0.,-.1,0.),vec3(.56,.64,.5));
    d=smin(d,sdE(p-vec3(-.25,-.7,.06),vec3(.17,.12,.17)),.12);
    d=smin(d,sdE(p-vec3(.25,-.7,.06),vec3(.17,.12,.17)),.12);
    d=smin(d,sdE(p-vec3(-.56,-.18,.02),vec3(.12,.17,.12)),.1);
    d=smin(d,sdE(p-vec3(.56,-.18,.02),vec3(.12,.17,.12)),.1);
    d=smin(d,sdCap(p,vec3(0.,.45,0.),vec3(.02,.7,0.),.055),.08);
    vec3 l=p-vec3(-.22,.78,0.);l.xy=rot(.55)*l.xy;
    d=smin(d,sdE(l,vec3(.26,.1,.075)),.05);
    vec3 r=p-vec3(.25,.83,0.);r.xy=rot(-.6)*r.xy;
    d=smin(d,sdE(r,vec3(.3,.115,.075)),.05);
  }else if(uShape<2.5){
    d=sdE(p-vec3(0.,-.16,0.),vec3(.74,.54,.58));
    d=smin(d,sdS(p-vec3(-.47,.3,-.02),.18),.13);
    d=smin(d,sdS(p-vec3(.47,.3,-.02),.18),.13);
    d=smin(d,sdE(p-vec3(-.74,-.26,.06),vec3(.17,.13,.13)),.1);
    d=smin(d,sdE(p-vec3(.74,-.26,.06),vec3(.17,.13,.13)),.1);
    d=smin(d,sdE(p-vec3(-.32,-.68,.08),vec3(.16,.11,.15)),.1);
    d=smin(d,sdE(p-vec3(.32,-.68,.08),vec3(.16,.11,.15)),.1);
  }else{
    vec3 q=p;q.z*=1.12;
    d=sdS(q-vec3(0.,-.24,0.),.58);
    d=smin(d,sdS(q-vec3(.03,.2,0.),.38),.26);
    d=smin(d,sdS(q-vec3(.08,.48,0.),.22),.18);
    d=smin(d,sdS(q-vec3(.17,.66,0.),.13),.14);
    d=smin(d,sdS(q-vec3(.27,.77,0.),.075),.1);
    d=smin(d,sdS(q-vec3(.37,.81,0.),.045),.07);
    d=smin(d,sdE(q-vec3(-.6,-.32,.05),vec3(.15,.11,.11)),.1);
    d=smin(d,sdE(q-vec3(.6,-.32,.05),vec3(.15,.11,.11)),.1);
    d/=1.12;
  }
  return d;
}
float map(vec3 p){return body(toObj(p))*.92;}
vec3 calcN(vec3 p){vec2 e=vec2(.0015,-.0015);return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}
float calcAO(vec3 p,vec3 n){float o=0.,s=1.;for(int i=1;i<=5;i++){float h=.04*float(i);o+=(h-map(p+n*h))*s;s*=.7;}return clamp(1.-2.4*o,0.,1.);}
float sbox(vec2 p,vec2 b,float k){vec2 d=abs(p)-b;float o=length(max(d,0.))+min(max(d.x,d.y),0.);return 1.-smoothstep(-k,k,o);}
vec3 film(float f){
  f=fract(f)*3.;
  return f<1.?mix(uColA,uColB,smoothstep(0.,1.,f)):f<2.?mix(uColB,uColC,smoothstep(0.,1.,f-1.)):mix(uColC,uColA,smoothstep(0.,1.,f-2.));
}
vec3 spectral(float x){return .5+.5*cos(6.2832*(x+vec3(0.,.33,.67)));} // ls:keep
float envLight(vec3 r){
  float u=atan(r.x,r.z);float v=r.y;
  float sky=smoothstep(-.3,1.,v)*.05;
  float b1=sbox(vec2(u+.62,v-.42),vec2(.1,.26),.09);
  float b2=sbox(vec2(u+.34,v-.46),vec2(.06,.22),.08);
  float b3=sbox(vec2(u-.6,v-.6),vec2(.26,.1),.12);
  float fl=smoothstep(.35,-.9,v)*.03;
  return sky+1.5*b1+1.1*b2+.55*b3+fl;
}

void main(){
  vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y;
  float fov=.57;
  vec3 ro=vec3(0.,0.,3.4);
  vec3 rd=normalize(vec3(uv*fov,-1.));
  float px=fov/uRes.y;
  float t=2.2;float hit=-1.;float minR=1e9;float tMin=t;
  for(int i=0;i<110;i++){
    vec3 p=ro+rd*t;float d=map(p);
    float r=d/(t*px);
    if(r<minR){minR=r;tMin=t;}
    if(d<.0004*t){hit=t;break;}
    t+=d;
    if(t>4.8)break;
  }
  float a=hit>0.?1.:clamp(1.-minR,0.,1.);
  if(a<=0.){gl_FragColor=vec4(0.);return;}
  float tt=hit>0.?hit:tMin;
  vec3 p=ro+rd*tt;
  vec3 N=calcN(p);
  vec3 V=-rd;
  vec3 q=toObj(p);
  float ndv=max(dot(N,V),0.);
  float fres=pow(1.-ndv,2.6);
  vec3 L=normalize(vec3(-.55,.78,.6));
  float dif=clamp(dot(N,L)*.5+.5,0.,1.);
  float ao=calcAO(p,N);

  float band=.08*sin(uPhase*2.+q.y*4.2+q.x*2.6)+.05*sin(uPhase*3.-q.x*5.+q.y*2.);
  float f=.4*N.x+.5*N.y+.45*fres+uHue+band;
  vec3 base=film(f);
  vec3 deep=film(f+.4);

  vec3 col=base*(.1+1.*dif*dif*dif)+deep*.34*(1.-dif)*ndv;
  col+=base*base*1.05*pow(ndv,2.2);
  col*=mix(.3,1.,ao);
  float edge=smoothstep(.3,.9,1.-ndv);
  vec3 rim=spectral(f*1.3+fres*1.1+.12);
  col=mix(col,rim*1.3+base*.15,edge*.86*mix(.45,1.,ao));
  vec3 R=reflect(rd,N);
  float env=envLight(R);
  col+=vec3(1.)*env*(.16+.85*fres)*mix(.45,1.,ao);
  col+=vec3(1.)*pow(max(dot(R,L),0.),80.)*1.2;
  col+=rim*pow(max(dot(R,normalize(vec3(.8,-.25,.5))),0.),14.)*.4;

  // face, painted on the front of the body
  float front=smoothstep(.12,.3,q.z);
  vec2 fx=q.xy;
  vec3 eyeCol=vec3(.035,.03,.07);
  vec3 blushCol=vec3(1.,.42,.62);
  vec3 glowCol=vec3(.75,1.,1.);
  vec2 eyeC;vec2 eyeR;float mouthY;float blush=0.;
  if(uShape<.5){eyeC=vec2(.19,.06);eyeR=vec2(.068,.098);mouthY=-.12;blush=1.;}
  else if(uShape<1.5){eyeC=vec2(.18,.04);eyeR=vec2(.064,.094);mouthY=-.15;}
  else if(uShape<2.5){eyeC=vec2(.22,-.04);eyeR=vec2(.07,.092);mouthY=-.2;blush=1.;}
  else{eyeC=vec2(.18,-.12);eyeR=vec2(.075,.075);mouthY=-.3;}
  vec2 look=vec2(uLook.x,-uLook.y)*.035;
  float sx=fx.x<0.?-1.:1.;
  vec2 e=fx-vec2(sx*eyeC.x,eyeC.y)-look;
  if(uShape<2.5){
    vec2 er=vec2(eyeR.x,eyeR.y*max(.08,1.-uBlink));
    float ed=length(e/er);
    float em=(1.-smoothstep(.82,1.,ed))*front;
    vec3 eye=eyeCol+vec3(1.)*env*.55+vec3(.3,.35,.5)*fres;
    vec2 cl=e/er-vec2(-.32,.38);
    eye+=vec3(1.)*(1.-smoothstep(.2,.32,length(cl)))*(1.-uBlink);
    eye+=vec3(1.)*(1.-smoothstep(.08,.14,length(e/er-vec2(.3,-.36))))*.6*(1.-uBlink);
    col=mix(col,eye,em);
  }else{
    float ad=abs(length(e+vec2(0.,.03))-.07);
    float up=smoothstep(-.045,-.015,e.y);
    float am=(1.-smoothstep(.012,.026,ad))*up*front;
    col=mix(col,eyeCol,am*.85);
    col+=glowCol*am*1.2;
    col+=glowCol*.3*(1.-smoothstep(0.,.05,ad))*up*front*(1.-smoothstep(.06,.12,length(e)));
  }
  vec2 mc=fx-vec2(look.x,mouthY+.055+look.y);
  float md=abs(length(mc)-.055);
  float mm=(1.-smoothstep(.01,.022,md))*step(mc.y,-.018)*front;
  col=mix(col,eyeCol,mm*.9);
  if(blush>.5){
    vec2 bc=vec2(abs(fx.x)-eyeC.x-.13,fx.y-eyeC.y+.12)-look;
    col+=blushCol*.32*exp(-dot(bc,bc)/.006)*front;
  }
  vec3 pearl=vec3(.94,.93,.97)+rim*.12*(1.-ndv)+vec3(1.)*env*.3;
  col=mix(col,pearl,uGlint*.7*smoothstep(.15,.7,ndv));
  col=1.-exp(-col*1.35);
  col=max(mix(vec3(dot(col,vec3(.299,.587,.114))),col,1.2),0.);
  col=pow(col,vec3(.96));
  gl_FragColor=vec4(col*a,a);
}`;

interface CharParams {
  shape: number;
  phase: number;
  look: [number, number];
  blink: number;
  squish: number;
  bob: number;
  hue: number;
  glint: number;
  cols: [number, number, number][];
}

class GlossRenderer {
  canvas: HTMLCanvasElement;
  gl: WebGLRenderingContext;
  u: Record<string, WebGLUniformLocation | null> = {};
  constructor() {
    this.canvas = document.createElement("canvas");
    const gl = this.canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false, preserveDrawingBuffer: false }) as WebGLRenderingContext | null;
    if (!gl) throw new Error("no webgl");
    this.gl = gl;
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "shader");
      return s;
    };
    const pr = gl.createProgram()!;
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error("link");
    gl.useProgram(pr);
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, "a");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    for (const n of ["uRes", "uShape", "uPhase", "uLook", "uBlink", "uSquish", "uBob", "uHue", "uGlint", "uColA", "uColB", "uColC"]) this.u[n] = gl.getUniformLocation(pr, n);
  }
  draw(c: CharParams, w: number, h: number) {
    const gl = this.gl;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(this.u.uRes, w, h);
    gl.uniform1f(this.u.uShape, c.shape);
    gl.uniform1f(this.u.uPhase, c.phase);
    gl.uniform2f(this.u.uLook, c.look[0], c.look[1]);
    gl.uniform1f(this.u.uBlink, c.blink);
    gl.uniform1f(this.u.uSquish, c.squish);
    gl.uniform1f(this.u.uBob, c.bob);
    gl.uniform1f(this.u.uHue, c.hue);
    gl.uniform1f(this.u.uGlint, c.glint);
    gl.uniform3fv(this.u.uColA, c.cols[0]);
    gl.uniform3fv(this.u.uColB, c.cols[1]);
    gl.uniform3fv(this.u.uColC, c.cols[2]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  dispose() {
    const ext = this.gl.getExtension("WEBGL_lose_context");
    if (ext) ext.loseContext();
  }
}

/* Fallback when WebGL is missing: layered gradients, still glossy. */
function drawFallback(ctx: CanvasRenderingContext2D, w: number, h: number, pal: [string, string, string], squish: number, bob: number) {
  ctx.clearRect(0, 0, w, h);
  const s = h / 300;
  ctx.save();
  ctx.translate(w / 2, h / 2 - bob * 6 * s);
  ctx.scale(1 + squish * 0.08, 1 - squish * 0.1);
  const r = 110 * s;
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  g.addColorStop(0, pal[1]);
  g.addColorStop(0.55, pal[0]);
  g.addColorStop(1, pal[2]);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * 0.86, 0, 0, Math.PI * 2);
  ctx.fill();
  const hl = ctx.createRadialGradient(-r * 0.4, -r * 0.45, 0, -r * 0.4, -r * 0.45, r * 0.45);
  hl.addColorStop(0, "rgba(255,255,255,0.85)");
  hl.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = hl;
  ctx.fill();
  ctx.fillStyle = "#0b0a12";
  for (const x of [-0.24, 0.24]) {
    ctx.beginPath();
    ctx.ellipse(x * r, -0.02 * r, 0.085 * r, 0.12 * r, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* ---------------------------------------------------------------- motion helpers */
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const easeIn = (t: number) => t * t * t;
const easeOutBack = (t: number) => {
  const c1 = 1.35, c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));

interface Pose { y: number; rx: number; rz: number; s: number; grey: number; op: number; front: boolean }
/** Pose of a card during a switch. role 0 = leaving, 1 = arriving. dir 1 = forward (the front card goes to the back), -1 = backward. */
function switchPose(p: number, role: 0 | 1, dir: number): Pose {
  if (dir < 0) {
    // backward: the arriving card is pulled up from the back and lands in front, the leaving one sinks behind the dock
    if (role === 1) {
      const up = easeOut(seg(p, 0, 0.36));
      const down = easeOutBack(seg(p, 0.4, 0.86));
      const y = p < 0.4 ? lerp(-0.2, -1.12, up) : lerp(-1.12, 0, down);
      const rx = p < 0.4 ? lerp(-6, -24, up) : lerp(-24, 0, easeOut(seg(p, 0.4, 0.86)));
      return { y, rx, rz: p < 0.4 ? lerp(0, 5, up) : lerp(5, 0, down), s: p < 0.4 ? lerp(0.9, 0.94, up) : lerp(0.94, 1, down), grey: p < 0.4 ? lerp(0.4, 0.1, up) : lerp(0.1, 0, seg(p, 0.4, 0.7)), op: clamp01(p / 0.06), front: p > 0.38 };
    }
    const k = easeInOut(seg(p, 0.05, 0.75));
    return { y: lerp(0, 0.7, k), rx: lerp(0, 16, k), rz: lerp(0, -3, k), s: lerp(1, 0.88, k), grey: lerp(0, 0.42, seg(p, 0.1, 0.6)), op: 1 - seg(p, 0.7, 0.86), front: p <= 0.38 };
  }
  if (role === 0) {
    const up = easeIn(seg(p, 0, 0.4)) * 0.6 + easeInOut(seg(p, 0, 0.4)) * 0.4;
    const down = easeOut(seg(p, 0.42, 0.8));
    const y = p < 0.42 ? lerp(0, -1.02, up) : lerp(-1.02, -0.1, down);
    const rx = p < 0.42 ? lerp(0, 26, up) : lerp(26, 8, down);
    return { y, rx, rz: p < 0.42 ? lerp(0, -6, up) : lerp(-6, -2, down), s: p < 0.42 ? lerp(1, 0.92, up) : lerp(0.92, 0.88, down), grey: lerp(0, 0.45, seg(p, 0.08, 0.6)), op: 1 - seg(p, 0.82, 0.97), front: p < 0.42 };
  }
  const rise = seg(p, 0.4, 0.84);
  const y = p < 0.4 ? lerp(0.78, 0.64, easeOut(seg(p, 0, 0.4))) : lerp(0.64, 0, easeOutBack(rise));
  return { y, rx: lerp(-12, 0, easeOut(seg(p, 0.3, 0.9))), rz: lerp(2, 0, easeOut(rise)), s: lerp(0.88, 1, easeOut(seg(p, 0.35, 0.88))), grey: lerp(0.3, 0, seg(p, 0.3, 0.75)), op: clamp01(p / 0.05), front: p >= 0.42 };
}

/* ---------------------------------------------------------------- component */
export function MascotCards({
  cards = defaultMascotCards,
  index,
  defaultIndex = 0,
  onIndexChange,
  onAction,
  demo = false,
  interval = 2500,
  label = "TINY
CREW",
  actionLabel = "Play this character",
  background = "#ffffff",
  cardColor = "#0b0b0c",
  textColor = "#f4f4f5",
  mutedColor = "#a1a1aa",
  dockColor = "#ffffff",
  inactiveColor = "#a3a3a8",
  tilt = 18,
  glare = true,
  font = FONT,
  className,
  style,
}: MascotCardsProps) {
  const list = cards && cards.length ? cards : defaultMascotCards;
  const n = list.length;
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, "");
  const controlled = typeof index === "number";
  const [inner, setInner] = React.useState(() => Math.max(0, Math.min(n - 1, defaultIndex)));
  const cur = ((controlled ? (index as number) : inner) % n + n) % n;
  const [firstCur] = React.useState(cur);
  const [playing, setPlaying] = React.useState(demo);
  React.useEffect(() => setPlaying(demo), [demo]);
  const [scale, setScale] = React.useState(0.8);
  const [reduced, setReduced] = React.useState(false);

  const rootRef = React.useRef(null as (HTMLDivElement) | null);
  const slotRef = React.useRef(null as (HTMLDivElement) | null);
  const cardRefs = React.useRef(([]) as (HTMLDivElement | null)[]);
  const shadowRefs = React.useRef(([]) as (HTMLDivElement | null)[]);
  const glareRefs = React.useRef(([]) as (HTMLDivElement | null)[]);
  const canvasRefs = React.useRef(([]) as (HTMLCanvasElement | null)[]);
  const thumbRefs = React.useRef(([]) as (HTMLCanvasElement | null)[]);
  const nameRefs = React.useRef(([]) as (HTMLDivElement | null)[]);
  const barRef = React.useRef(null as HTMLDivElement | null);

  // everything the frame loop reads lives here, so the loop never restarts on a prop change
  const S = React.useRef({
    t0: -1, t: 0, shown: cur, from: -1, dir: 1, ts: -10,
    nextAuto: 0, playing: demo, demo, interval, n, reduced: false,
    ptr: { x: 0, y: 0, inside: false, last: -10 },
    rx: { v: 0, x: 0 }, ry: { v: 0, x: 0 }, lx: { v: 0, x: 0 }, ly: { v: 0, x: 0 }, hov: { v: 0, x: 0 },
    sq: { v: 0, x: 0 }, tapT: -10, dirty: true, visible: true, tilt, glare, list, scale: 0.8,
    renderer: null as GlossRenderer | null, noGL: false, thumbsDone: "",
    swipe: null as null | { x: number; y: number; id: number; moved: boolean },
  });
  const st = S.current;
  st.playing = playing; st.demo = demo; st.interval = Math.max(800, interval); st.n = n; st.tilt = tilt; st.glare = glare; st.list = list; st.reduced = reduced; st.scale = scale;

  // start a switch whenever the card in front changes
  const lastCur = React.useRef(cur);
  React.useEffect(() => {
    if (lastCur.current === cur) return;
    const from = lastCur.current;
    lastCur.current = cur;
    let dir = cur > from ? 1 : -1;
    if (from === n - 1 && cur === 0 && n > 2) dir = 1;
    if (from === 0 && cur === n - 1 && n > 2) dir = -1;
    st.from = st.reduced ? -1 : from;
    st.shown = cur;
    st.dir = dir;
    st.ts = st.t;
    st.nextAuto = st.t + st.interval / 1000;
    st.dirty = true;
    // keep keyboard focus on the deck: if it sat on the card that is leaving, hand it to the one arriving
    const old = cardRefs.current[from], next = cardRefs.current[cur];
    if (old && next && typeof document !== "undefined" && old.contains(document.activeElement)) {
      next.style.visibility = "visible";
      next.focus({ preventScroll: true });
    }
  }, [cur, n, st]);

  const go = React.useCallback((i: number) => {
    const next = ((i % n) + n) % n;
    if (next === cur) return;
    if (!controlled) setInner(next);
    onIndexChange && onIndexChange(next, list[next]);
  }, [n, cur, controlled, onIndexChange, list]);
  const goRef = React.useRef(go);
  goRef.current = go;
  const curRef = React.useRef(cur);
  curRef.current = cur;

  const tap = React.useCallback(() => {
    st.tapT = st.t;
    st.sq.v -= 9;
    st.dirty = true;
  }, [st]);

  // reduced motion
  React.useEffect(() => {
    const m = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    if (!m) return;
    const f = () => { setReduced(m.matches); st.dirty = true; };
    f();
    m.addEventListener ? m.addEventListener("change", f) : m.addListener(f);
    return () => { m.removeEventListener ? m.removeEventListener("change", f) : m.removeListener(f); };
  }, [st]);

  // fit the stage into whatever box we get
  React.useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const fit = () => {
      const r = el.getBoundingClientRect();
      const s = Math.min(r.width / STAGE_W, Math.max(360, r.height) / STAGE_H);
      setScale(Math.max(0.2, Math.min(1.6, s)));
      st.dirty = true;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [st]);

  // visibility: pause offscreen and in hidden tabs
  React.useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    let onScreen = true;
    const upd = () => { st.visible = onScreen && !document.hidden; st.dirty = true; };
    const io = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver((e) => { onScreen = e[0].isIntersecting; upd(); }) : null;
    io && io.observe(el);
    document.addEventListener("visibilitychange", upd);
    return () => { io && io.disconnect(); document.removeEventListener("visibilitychange", upd); };
  }, [st]);

  // the frame loop
  React.useEffect(() => {
    let raf = 0;
    let last = -1;
    try { st.renderer = new GlossRenderer(); } catch { st.renderer = null; st.noGL = true; }
    const spring = (s: { v: number; x: number }, target: number, k: number, c: number, dt: number) => {
      const a = (target - s.x) * k - s.v * c;
      s.v += a * dt;
      s.x += s.v * dt;
    };
    const charParams = (i: number, t: number, P: number, look: [number, number], squish: number, hue: number, glint: number): CharParams => {
      const card = st.list[i];
      const pal = paletteOf(card);
      const th = (2 * Math.PI * t) / P;
      const per = P / Math.max(1, st.n);
      const tb = ((t % per) + per) % per;
      const blink = st.reduced ? 0 : Math.max(0, 1 - Math.abs(tb - per * 0.26) / 0.085);
      return {
        shape: SHAPES[card.shape || "cloud"] ?? 0,
        phase: st.reduced ? 0.6 : th,
        look, blink, squish,
        bob: st.reduced ? 0 : Math.sin(th * st.n),
        hue, glint,
        cols: pal.map(hexRgb) as [number, number, number][],
      };
    };
    const paintChar = (i: number, canvas: HTMLCanvasElement | null, cp: CharParams, t: number) => {
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const card = st.list[i];
      const w = canvas.width, h = canvas.height;
      if (card.render) {
        ctx.clearRect(0, 0, w, h);
        card.render(ctx, { width: w, height: h, time: t, pointer: { x: cp.look[0], y: -cp.look[1] }, blink: cp.blink, squish: cp.squish, color: card.color });
        return;
      }
      if (st.renderer) {
        st.renderer.draw(cp, w, h);
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(st.renderer.canvas, 0, 0);
      } else {
        drawFallback(ctx, w, h, paletteOf(card), cp.squish, cp.bob);
      }
    };
    const paintThumbs = () => {
      const key = st.list.map((c) => c.name + c.color + (c.shape || "") + (c.colors || []).join()).join("|") + ":" + thumbRefs.current.map((c) => (c ? c.width : 0)).join();
      if (st.thumbsDone === key) return;
      st.thumbsDone = key;
      st.list.forEach((_, i) => {
        const c = thumbRefs.current[i];
        if (c) paintChar(i, c, charParams(i, 0.8, 10, [0.1, 0.05], 0, 0.05, 0), 0.8);
      });
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (st.t0 < 0) st.t0 = now;
      const t = (now - st.t0) / 1000;
      const dt = last < 0 ? 1 / 60 : Math.min(0.05, (now - last) / 1000);
      last = now;
      st.t = t;
      if (!st.visible) return;
      const animate = !st.reduced;
      if (!animate && !st.dirty) return;
      st.dirty = false;
      const N = st.n;
      const P = (N * st.interval) / 1000;

      // automatic cycling: the first switch starts early so a full loop of the deck is exactly N intervals long
      if (st.playing && animate) {
        if (st.nextAuto === 0) st.nextAuto = t < 0.5 ? st.interval / 1000 - TRANS - 0.12 : t + 0.6;
        if (t >= st.nextAuto && t - st.ts > TRANS) {
          st.nextAuto += st.interval / 1000;
          if (st.nextAuto < t) st.nextAuto = t + st.interval / 1000;
          goRef.current(curRef.current + 1);
        }
      } else {
        st.nextAuto = 0;
      }

      // pointer: real, or a virtual one in demo mode
      const virtual = st.demo && animate && t - st.ptr.last > 2.5;
      const th = (2 * Math.PI * t) / P;
      let px = st.ptr.x, py = st.ptr.y, inside = st.ptr.inside ? 1 : 0;
      if (virtual) {
        px = 0.62 * Math.sin(th * N * 0.5 + 0.5) + 0.18 * Math.sin(th * 3 + 1.2);
        py = 0.34 * Math.sin(th * N + 1.9) + 0.1 * Math.cos(th * 2);
        inside = 1;
      }
      const T = st.tilt;
      const restRx = 3, restRy = 5;
      const tRy = animate ? restRy + inside * px * T : restRy;
      const tRx = animate ? restRx - inside * py * T * 0.8 : restRx;
      const tLx = animate ? inside * px : 0;
      const tLy = animate ? -inside * py : 0;
      let squish = 0;
      if (virtual) {
        st.rx.x = tRx; st.ry.x = tRy; st.lx.x = tLx; st.ly.x = tLy; st.hov.x = 1;
        st.rx.v = st.ry.v = st.lx.v = st.ly.v = 0;
        const per = st.interval / 1000;
        const tl = (((t - per * 0.55) % per) + per) % per;
        squish = tl < 1.1 ? -Math.exp(-tl * 6.5) * Math.sin(tl * 21) * 0.9 : 0;
      } else if (animate) {
        spring(st.rx, tRx, 120, 13, dt);
        spring(st.ry, tRy, 120, 13, dt);
        spring(st.lx, tLx, 90, 14, dt);
        spring(st.ly, tLy, 90, 14, dt);
        spring(st.hov, inside, 40, 12, dt);
        spring(st.sq, 0, 260, 9, dt);
        squish = Math.max(-1.2, Math.min(1.2, st.sq.x * 0.12));
      } else {
        st.rx.x = tRx; st.ry.x = tRy; st.lx.x = 0; st.ly.x = 0; st.hov.x = 0;
      }
      const rx = st.rx.x, ry = st.ry.x, lx = st.lx.x, ly = st.ly.x;
      const hue = (animate ? 0.12 * Math.sin(th) : 0) + 0.6 * lx + 0.4 * ly;
      const gd = Math.hypot(lx, ly * 1.2 + 0.1);
      const glint = Math.pow(Math.max(0, 1 - gd / 0.62), 1.4) * clamp01(st.hov.x);

      // poses
      const p = st.from >= 0 ? clamp01((t - st.ts) / TRANS) : 1;
      if (p >= 1) st.from = -1;
      const poses: Record<number, Pose> = {};
      if (st.from >= 0) {
        poses[st.from] = switchPose(p, 0, st.dir);
        poses[st.shown] = switchPose(p, 1, st.dir);
      } else {
        poses[st.shown] = { y: 0, rx: 0, rz: 0, s: 1, grey: 0, op: 1, front: true };
      }
      const settle = st.from < 0 ? 0 : 1 - p;
      for (let i = 0; i < N; i++) {
        const el = cardRefs.current[i];
        const sh = shadowRefs.current[i];
        const pose = poses[i];
        if (!el || !sh) continue;
        if (!pose || pose.op <= 0.001) {
          if (el.style.visibility !== "hidden") { el.style.visibility = "hidden"; sh.style.visibility = "hidden"; }
          continue;
        }
        el.style.visibility = "visible";
        sh.style.visibility = "visible";
        const isFront = i === st.shown;
        const crx = (isFront ? rx * (1 - settle * 0.6) : rx * 0.3) + pose.rx;
        const cry = isFront ? ry * (1 - settle * 0.6) : ry * 0.3;
        const crz = pose.rz + (isFront ? lx * 1.2 : 0);
        const yPx = pose.y * CARD_H;
        el.style.transform = `translate3d(0, ${yPx.toFixed(2)}px, 0) perspective(950px) rotateX(${crx.toFixed(3)}deg) rotateY(${cry.toFixed(3)}deg) rotateZ(${crz.toFixed(3)}deg) scale(${pose.s.toFixed(4)})`;
        el.style.opacity = pose.op.toFixed(3);
        el.style.zIndex = pose.front ? "3" : "2";
        el.style.setProperty("--grey", pose.grey.toFixed(3));
        const sx = 30 + cry * 1.7, sy = 32 - crx * 1.1;
        sh.style.transform = `translate3d(${sx.toFixed(1)}px, ${(yPx + sy).toFixed(1)}px, 0) perspective(1100px) rotateX(${(crx * 0.5).toFixed(2)}deg) rotateY(${(cry * 0.5).toFixed(2)}deg) rotateZ(${crz.toFixed(2)}deg) scale(${(pose.s * 0.97).toFixed(4)})`;
        sh.style.opacity = (pose.op * (1 - pose.grey * 0.6) * (0.85 + 0.15 * Math.min(1, Math.abs(cry) / 14))).toFixed(3);
        sh.style.zIndex = pose.front ? "1" : "0";
        const g = glareRefs.current[i];
        if (g) {
          const gx = 50 + (isFront ? lx : 0) * 48, gy = 50 - (isFront ? ly : 0) * 48;
          g.style.background = `radial-gradient(circle at ${gx.toFixed(1)}% ${gy.toFixed(1)}%, rgba(255,255,255,${(0.025 + 0.05 * clamp01(st.hov.x)).toFixed(3)}), rgba(255,255,255,0) 50%), linear-gradient(${(115 + ry * 2).toFixed(1)}deg, rgba(255,255,255,0) 30%, rgba(255,255,255,${(0.02 + Math.abs(ry - restRy) * 0.0015).toFixed(3)}) 48%, rgba(255,255,255,0) 64%)`;
          g.style.opacity = st.glare ? "1" : "0";
        }
        const nm = nameRefs.current[i];
        if (nm) nm.style.backgroundPosition = `${(50 + hue * 120 + (animate ? 18 * Math.sin(th) : 0)).toFixed(1)}% 50%`;
        const cp = charParams(i, t, P, isFront ? [lx, ly] : [0, 0], isFront ? squish : 0, hue, isFront ? glint : 0);
        paintChar(i, canvasRefs.current[i], cp, t);
      }
      // progress bar under the active thumbnail
      if (barRef.current) {
        const prog = st.playing && animate ? clamp01((t - (st.nextAuto - st.interval / 1000)) / (st.interval / 1000)) : 1;
        barRef.current.style.transform = `scaleX(${prog.toFixed(3)})`;
      }
      paintThumbs();
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      if (st.renderer) st.renderer.dispose();
      st.renderer = null;
      st.thumbsDone = "";
    };
  }, [st]);

  // size the canvases for the current scale and DPR
  const dpr = typeof window !== "undefined" ? Math.min(2, window.devicePixelRatio || 1) : 1;
  const cw = Math.max(32, Math.round(CARD_W * scale * dpr));
  const ch = Math.max(32, Math.round(CHAR_H * scale * dpr));
  const tw = Math.max(16, Math.round(30 * scale * dpr * 1.6));
  React.useEffect(() => { st.dirty = true; st.thumbsDone = ""; }, [cw, ch, tw, list, st]);

  // pointer handling on the whole stage, mapped to the card's resting box
  const toCard = (e: { clientX: number; clientY: number }) => {
    const r = slotRef.current?.getBoundingClientRect();
    if (!r) return null;
    return { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: ((e.clientY - r.top) / r.height) * 2 - 1 };
  };
  // the card answers the pointer anywhere near it, also outside the component's own box
  React.useEffect(() => {
    const move = (e: PointerEvent) => {
      const c = toCard(e);
      if (!c) return;
      const inside = Math.abs(c.x) < 2.4 && Math.abs(c.y) < 1.7;
      if (!inside && !st.ptr.inside) return;
      st.ptr.x = Math.max(-1.3, Math.min(1.3, c.x));
      st.ptr.y = Math.max(-1.3, Math.min(1.3, c.y));
      st.ptr.inside = inside;
      st.ptr.last = st.t;
      st.dirty = true;
      const sw = st.swipe;
      if (sw && sw.id === e.pointerId && Math.hypot(e.clientX - sw.x, e.clientY - sw.y) > 8) sw.moved = true;
    };
    const out = (e: PointerEvent) => { if (!e.relatedTarget) { st.ptr.inside = false; st.ptr.last = st.t; st.dirty = true; } };
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerout", out);
    return () => { window.removeEventListener("pointermove", move); document.removeEventListener("pointerout", out); };
  }, [st]);
  const onCardDown = (e: React.PointerEvent) => {
    st.swipe = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false };
    st.ptr.last = st.t;
  };
  const onCardUp = (e: React.PointerEvent) => {
    const sw = st.swipe;
    st.swipe = null;
    if (!sw || sw.id !== e.pointerId) return;
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    if (Math.abs(dx) > 40 * Math.max(0.5, scale) && Math.abs(dx) > Math.abs(dy) * 1.2) goRef.current(curRef.current + (dx < 0 ? 1 : -1));
    else if (!sw.moved) tap();
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); go(cur + 1); }
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); go(cur - 1); }
    else if (e.key === "Home") { e.preventDefault(); go(0); }
    else if (e.key === "End") { e.preventDefault(); go(n - 1); }
  };

  const descPx = Math.max(15.5, 11 / scale);
  const tagPx = Math.max(12.5, 11 / scale);
  const labelPx = Math.max(15, 11.5 / scale);
  const cls = "mc" + uid;
  const card = list[cur];

  return (
    <div
      ref={rootRef}
      className={[cls, className].filter(Boolean).join(" ")}
      onKeyDown={onKey}
      role="region"
      aria-roledescription="card deck"
      aria-label="Character cards"
      style={{ position: "relative", width: "100%", height: "100%", minHeight: 360, overflow: "hidden", background, fontFamily: font, touchAction: "pan-y", userSelect: "none", WebkitUserSelect: "none", ...style }}
    >
      <style>{`
.${cls} button{font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.${cls} .mc-focus:focus-visible{outline:2px solid ${card.color};outline-offset:3px}
.${cls} .mc-card:focus-visible{outline:none}
.${cls} .mc-card:focus-visible .mc-ring{opacity:1}
.${cls} .mc-thumb{transition:transform .35s cubic-bezier(.3,1.6,.5,1)}
.${cls} .mc-thumb:hover{transform:translateY(-3px) scale(1.06)}
.${cls} .mc-thumb:active{transform:scale(.94)}
.${cls} .mc-act{transition:transform .3s cubic-bezier(.3,1.7,.5,1),background .2s}
.${cls} .mc-act:hover{transform:scale(1.08);background:rgba(255,255,255,.16)}
.${cls} .mc-act:active{transform:scale(.9)}
`}</style>
      <div
        style={{ position: "absolute", left: "50%", top: "50%", width: STAGE_W, height: STAGE_H, marginLeft: -STAGE_W / 2, marginTop: -STAGE_H / 2, transform: `scale(${scale})`, transformOrigin: "50% 50%" }}
      >
        <div ref={slotRef} aria-hidden style={{ position: "absolute", left: CARD_X, top: CARD_Y, width: CARD_W, height: CARD_H, pointerEvents: "none" }} />
        {list.map((c, i) => {
          const pal = paletteOf(c);
          const active = i === cur;
          return (
            <React.Fragment key={i}>
              <div
                ref={(el) => { shadowRefs.current[i] = el; }}
                aria-hidden
                style={{ position: "absolute", left: CARD_X + 14, top: CARD_Y + 20, width: CARD_W - 20, height: CARD_H - 24, borderRadius: 40, background: "rgba(0,0,0,0.3)", filter: "blur(26px)", visibility: i === firstCur ? "visible" : "hidden", pointerEvents: "none", willChange: "transform" }}
              />
              <div
                ref={(el) => { cardRefs.current[i] = el; }}
                className="mc-card"
                role="group"
                aria-roledescription="card"
                aria-label={`${c.name}, card ${i + 1} of ${n}`}
                aria-hidden={!active}
                tabIndex={active ? 0 : -1}
                onPointerDown={active ? onCardDown : undefined}
                onPointerUp={active ? onCardUp : undefined}
                onPointerCancel={() => { st.swipe = null; }}
                style={{ position: "absolute", left: CARD_X, top: CARD_Y, width: CARD_W, height: CARD_H, borderRadius: 24, background: cardColor, overflow: "hidden", visibility: i === firstCur ? "visible" : "hidden", willChange: "transform", transformOrigin: "50% 50%", boxShadow: "0 1px 2px rgba(0,0,0,0.25)", outline: "none", cursor: "grab" }}
              >
                <canvas
                  ref={(el) => { canvasRefs.current[i] = el; }}
                  width={cw}
                  height={ch}
                  aria-hidden
                  style={{ position: "absolute", left: 0, top: CHAR_TOP, width: CARD_W, height: CHAR_H }}
                />
                <div style={{ position: "absolute", left: 40, top: 34, color: textColor, fontSize: labelPx, fontWeight: 700, letterSpacing: "0.14em", lineHeight: 1.18, whiteSpace: "pre-line" }}>{label}</div>
                <div style={{ position: "absolute", left: 40, top: 34 + labelPx * 2.36 + 9, color: mutedColor, fontSize: tagPx, fontWeight: 500, letterSpacing: "0.03em", lineHeight: 1.3, whiteSpace: "pre-line" }}>{c.tagline ?? "Louis Studios
collection"}</div>
                <div style={{ position: "absolute", left: 38, right: 30, bottom: 34, display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
                  <div
                    ref={(el) => { nameRefs.current[i] = el; }}
                    style={{ fontSize: 46, fontWeight: 600, letterSpacing: "-0.005em", lineHeight: 1.1, paddingRight: 6, backgroundImage: `linear-gradient(100deg, ${pal[1]}, ${c.color} 30%, ${pal[2]} 55%, ${pal[1]} 80%, ${c.color})`, backgroundSize: "260% 100%", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent", WebkitTextFillColor: "transparent", textTransform: "lowercase" }}
                  >{c.name}</div>
                  <div aria-hidden style={{ marginTop: 10, marginLeft: 3, width: 26, height: 3, borderRadius: 2, background: `linear-gradient(90deg, ${c.color}, ${pal[1]})` }} />
                  <div style={{ marginTop: 16, marginLeft: 2, color: textColor, opacity: 0.94, fontSize: descPx, fontWeight: 500, lineHeight: 1.42, letterSpacing: "0.01em", whiteSpace: "pre-line" }}>{c.description ?? ""}</div>
                </div>
                <button
                  type="button"
                  className="mc-act mc-focus"
                  aria-label={`${actionLabel}: ${c.name}`}
                  tabIndex={active ? 0 : -1}
                  onPointerDown={(e) => e.stopPropagation()}
                  onPointerUp={(e) => e.stopPropagation()}
                  onClick={() => { tap(); onAction && onAction(c); }}
                  style={{ position: "absolute", right: 28, top: 28, width: 42, height: 42, borderRadius: 21, border: "1px solid rgba(255,255,255,0.2)", background: "rgba(255,255,255,0.07)", display: "grid", placeItems: "center", padding: 0 }}
                >
                  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden><path d="M4 2.6v8.8c0 .5.5.8.9.5l6.6-4.4c.4-.3.4-.8 0-1.1L4.9 2c-.4-.2-.9 0-.9.6z" fill={textColor} /></svg>
                </button>
                <div ref={(el) => { glareRefs.current[i] = el; }} aria-hidden style={{ position: "absolute", inset: 0, pointerEvents: "none", mixBlendMode: "screen" }} />
                <div aria-hidden style={{ position: "absolute", inset: 0, pointerEvents: "none", background: "#3a3a3d", opacity: "var(--grey, 0)" as unknown as number, mixBlendMode: "screen" }} />
                <div aria-hidden style={{ position: "absolute", inset: 0, borderRadius: 24, pointerEvents: "none", boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.06)" }} />
                <div className="mc-ring" aria-hidden style={{ position: "absolute", inset: 3, borderRadius: 21, pointerEvents: "none", boxShadow: `inset 0 0 0 2px ${c.color}`, opacity: 0, transition: "opacity .2s" }} />
              </div>
            </React.Fragment>
          );
        })}

        {/* dock */}
        <div
          role="toolbar"
          aria-label="Choose a card"
          style={{ position: "absolute", left: "50%", top: DOCK_Y, height: DOCK_H, transform: "translateX(-50%)", zIndex: 10, display: "flex", alignItems: "center", gap: 6, padding: "0 14px 0 16px", borderRadius: 28, background: dockColor, boxShadow: "0 12px 34px rgba(0,0,0,0.08), 0 1px 3px rgba(0,0,0,0.05), inset 0 0 0 1px rgba(0,0,0,0.045)" }}
        >
          {list.map((c, i) => {
            const active = i === cur;
            return (
              <button
                key={i}
                type="button"
                className="mc-thumb mc-focus"
                aria-label={`Show ${c.name}`}
                aria-pressed={active}
                onClick={() => go(i)}
                style={{ position: "relative", width: 58, height: 64, border: 0, background: "transparent", padding: 0, borderRadius: 10, display: "grid", placeItems: "center" }}
              >
                <span aria-hidden style={{ position: "relative", display: "block", width: 30, height: 46, borderRadius: 5, background: active ? cardColor : inactiveColor, overflow: "hidden", boxShadow: active ? "0 3px 8px rgba(0,0,0,0.25)" : "0 1px 3px rgba(0,0,0,0.12)", transition: "background .4s" }}>
                  <span style={{ position: "absolute", left: 4, top: 4, width: 9, height: 2, borderRadius: 1, background: active ? "#d4d4d8" : "#ececf0" }} />
                  <canvas ref={(el) => { thumbRefs.current[i] = el; }} width={tw} height={tw} style={{ position: "absolute", left: 1, top: 7, width: 28, height: 28, opacity: active ? 1 : 0.55, filter: active ? "none" : "saturate(0.35)" }} />
                  <span style={{ position: "absolute", left: 4, top: 35, width: 14, height: 2.5, borderRadius: 1, background: c.color, opacity: active ? 1 : 0.5 }} />
                  <span style={{ position: "absolute", left: 4, top: 39.5, width: 19, height: 1.5, borderRadius: 1, background: active ? "#8a8a92" : "#e4e4e8" }} />
                </span>
                {active && (
                  <span aria-hidden style={{ position: "absolute", left: 22, bottom: 2, width: 14, height: 3, borderRadius: 2, background: "#e4e4e7", overflow: "hidden" }}>
                    <span ref={barRef} style={{ position: "absolute", inset: 0, background: "#18181b", transformOrigin: "0 50%" }} />
                  </span>
                )}
              </button>
            );
          })}
          <span aria-hidden style={{ width: 1, height: 38, background: "#e7e7ea", margin: "0 10px 0 8px" }} />
          <button
            type="button"
            className="mc-focus"
            aria-label={playing ? "Pause cycling" : "Cycle through the cards"}
            aria-pressed={playing}
            onClick={() => { setPlaying((v) => !v); st.dirty = true; }}
            style={{ width: 40, height: 40, borderRadius: 20, border: 0, background: "transparent", display: "grid", placeItems: "center", padding: 0 }}
          >
            {playing ? (
              <svg width="12" height="14" viewBox="0 0 12 14" aria-hidden><rect x="1.5" y="1" width="3" height="12" rx="1" fill="#18181b" /><rect x="7.5" y="1" width="3" height="12" rx="1" fill="#18181b" /></svg>
            ) : (
              <svg width="12" height="14" viewBox="0 0 12 14" aria-hidden><path d="M2 1.8v10.4c0 .6.6.9 1.1.6l8-5.2c.4-.3.4-.9 0-1.2l-8-5.2C2.6.9 2 1.2 2 1.8z" fill="#18181b" /></svg>
            )}
          </button>
        </div>
      </div>
      <div aria-live="polite" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" }}>
        {`${card.name}, card ${cur + 1} of ${n}. ${(card.description || "").replace(/
/g, " ")}`}
      </div>
    </div>
  );
}

export default MascotCards;


demo.tsx
"use client";

import * as React from "react";
import { MascotCards } from "@/components/ui/mascot-cards";

/** Move over the card to tilt it and watch the mascot follow you, tap it to squish it, then swipe or pick a card in the dock. */
export default function MascotCardsDemo() {
  return (
    <main className="relative h-screen min-h-[340px] w-full overflow-hidden" style={{ backgroundColor: "#ffffff" }}>
      <MascotCards demo style={{ width: "100%", height: "100%" }} />
    </main>
  );
}
