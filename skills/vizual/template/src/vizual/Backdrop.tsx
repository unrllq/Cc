// The persistent field. It sits under the whole video and NEVER cuts:
// scenes change on top of it, while its energy and accent colour drift with
// the story. This is the first throughline of the system.
// Built from ChromaEntity (metaballs) lighting a Halftone dot grid.
import React from "react";
import { ShaderCanvas } from "./ShaderCanvas";
import { C, hexToRgb } from "./tokens";

const FRAG = `precision highp float;
uniform vec2 u_resolution; uniform float u_time;
uniform vec3 u_ink; uniform vec3 u_accent; uniform vec3 u_accent2;
uniform float u_energy;   // 0 quiet .. 1 loud
uniform float u_dots;     // 0 smooth field .. 1 halftone dots
uniform vec2  u_focus;    // where the carrier is (0..1), the field leans toward it
uniform float u_flash;    // light pulse 0..1

float hash(vec2 p){ vec3 p3=fract(vec3(p.xyx)*0.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }

void main(){
  vec2 R=u_resolution; vec2 uv=gl_FragCoord.xy/R;
  vec2 p=(gl_FragCoord.xy-0.5*R)/min(R.x,R.y);
  vec2 f=(u_focus-0.5)*R/min(R.x,R.y);
  float t=u_time*0.35;
  float field=0.0;
  for(int i=0;i<7;i++){
    float fi=float(i);
    vec2 c=vec2(sin(t*(0.9+fi*0.17)+fi*2.1), cos(t*(0.7+fi*0.21)+fi*1.4))*0.62;
    c=mix(c,f,0.25+0.1*sin(fi));
    field+=(0.012+0.03*u_energy)/(dot(p-c,p-c)+0.02);
  }
  float s=smoothstep(0.15,2.2,field);
  vec3 col=mix(u_ink, u_accent*0.55, s);
  col=mix(col, u_accent2*0.8, smoothstep(0.6,1.0,s)*0.5);
  // halftone: the same field lights a dot grid
  float cell=min(R.x,R.y)/90.0;
  vec2 g=fract(gl_FragCoord.xy/cell)-0.5;
  float r=0.42*sqrt(s);
  float dotm=1.0-smoothstep(r-0.06,r+0.06,length(g));
  col=mix(col, mix(u_ink,col*1.6,dotm), u_dots);
  // vignette, flash, grain
  col*=1.0-0.55*smoothstep(0.35,1.0,length(uv-0.5)*1.4);
  col+=vec3(1.0)*u_flash*0.9;
  col+=(hash(gl_FragCoord.xy+u_time*60.0)-0.5)*0.035;
  gl_FragColor=vec4(clamp(col,0.0,1.0),1.0);
}`;

export type BackdropState = { energy: number; dots: number; accent: string; accent2: string; focus: [number, number]; flash: number };

export const Backdrop: React.FC<{ state: (t: number) => BackdropState; scale?: number }> = ({ state, scale = 0.5 }) => (
  <ShaderCanvas
    frag={FRAG}
    scale={scale}
    uniforms={(t) => {
      const s = state(t);
      return {
        u_ink: hexToRgb(C.ink),
        u_accent: hexToRgb(s.accent),
        u_accent2: hexToRgb(s.accent2),
        u_energy: s.energy,
        u_dots: s.dots,
        u_focus: s.focus,
        u_flash: s.flash,
      };
    }}
  />
);
