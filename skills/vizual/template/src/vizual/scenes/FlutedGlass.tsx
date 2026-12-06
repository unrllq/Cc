// From FractalGlass: the image seen through fluted glass. The glass strength
// animates (sharp -> fluted -> sharp), and a scripted pointer drives the parallax.
// Great for: a product shot, a portrait, a "reveal what's behind the glass" beat.
import React from "react";
import { AbsoluteFill } from "remotion";
import { ShaderCanvas } from "../ShaderCanvas";
import { bump, pointerAt } from "../time";
import { SceneProps } from "./types";

const FRAG = `precision highp float;
uniform sampler2D uTex; uniform vec2 uTexSize; uniform vec2 u_resolution;
uniform float uStrength; uniform float uStripes; uniform float uPar; uniform vec2 uMouse;
float disp(float x,float n,float s){ return mod(x,1.0/n)*s; }
float glass(float x){ float w=1.0/uStripes; float st=0.014*w; float d=0.0;
  for(int i=-5;i<=5;i++){ d+=disp(x+float(i)*st,uStripes,uStrength);} return x+d/11.0; }
float edge(float x){ float e=0.12; if(x<e) return smoothstep(0.0,e,x); if(x>1.0-e) return smoothstep(1.0,1.0-e,x); return 1.0; }
vec2 cover(vec2 uv){ vec2 s=u_resolution/uTexSize; float k=max(s.x,s.y); vec2 sz=uTexSize*k; vec2 off=(u_resolution-sz)*0.5; return (uv*u_resolution-off)/sz; }
void main(){ vec2 uv=gl_FragCoord.xy/u_resolution; float ox=uv.x; float ef=edge(ox);
  uv.x=mix(ox,glass(ox),ef); float df=uv.x-ox; float dir=-sign(0.5-uMouse.x);
  uv.x+=dir*abs(uMouse.x-0.5)*uPar*(1.0+abs(df)*8.0)*ef;
  gl_FragColor=texture2D(uTex,clamp(cover(uv),0.0,1.0)); }`;

export const FlutedGlass: React.FC<SceneProps<{ src: string; stripes?: number }>> = ({ t, dur, src, stripes = 40 }) => (
  <AbsoluteFill>
    <ShaderCanvas
      frag={FRAG}
      textures={{ uTex: src }}
      uniforms={(tt) => {
        const m = pointerAt(tt, [[0, 0.2, 0.5], [dur * 0.5, 0.8, 0.5], [dur, 0.35, 0.5]]);
        return { uStrength: 2.4 * bump(tt, -dur * 0.1, dur * 0.9), uStripes: stripes, uPar: 0.15, uMouse: [m.x, m.y] };
      }}
    />
  </AbsoluteFill>
);
