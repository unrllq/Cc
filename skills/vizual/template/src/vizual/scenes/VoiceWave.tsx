// From SiriWave: the chromatic voice waveform, verbatim shader, time from the frame.
// Use under a voiceover line, or as the Carrier "speaking".
import React from "react";
import { AbsoluteFill } from "remotion";
import { ShaderCanvas } from "../ShaderCanvas";
import { SceneProps } from "./types";

const WAVE = `precision highp float;
uniform vec2 iResolution; uniform float iTime; uniform float uAmp;
const float PI=3.14159265359;
vec3 spectral4(int s){ float x=float(s); return clamp(vec3(abs(x-3.0)-1.0,2.0-abs(x-2.0),2.0-abs(x-4.0)),0.0,1.0); }
void main(){ vec2 R=iResolution; float aspect=R.x/R.y; vec2 p=(gl_FragCoord.xy+0.5)*2.0/R-1.0; p.x*=aspect; float yS=p.y; p/=0.6;
 float t=iTime; float low=clamp(0.45+0.45*sin(t*0.8)*sin(t*0.37+1.0),0.0,1.0); float mid=clamp(0.40+0.40*sin(t*1.7+2.0)*sin(t*0.53),0.0,1.0);
 float drift=mod(t,20.0*PI)*2.4; float xN=p.x/max(aspect,1.0); float env=cos(PI*0.5*min(abs(0.9*xN),1.0)); env*=env;
 float A1=(0.32+0.06*low)*uAmp; float A2=A1+mid*0.05; float AB=2.6+mid*0.8; float th=0.03; float inten=0.02+0.015*low; float soft=0.025;
 float yM=A1*env*sin(p.x*1.1+drift); vec3 num=vec3(0.0),den=vec3(0.0);
 for(int s=0;s<4;s++){ vec3 hue=spectral4(s); den+=hue; float ab=mix(-AB,AB,float(s)/3.0); float yL=A2*env*sin(p.x+drift+ab);
  float d=abs(p.y-yL); float line=inten/(sqrt(d*d+soft*soft)+th); float lo=min(yM,yL),hi=max(yM,yL); float dB=max(0.0,max(p.y-hi,lo-p.y));
  num+=hue*(line+3.0*inten/(dB+0.08)); }
 vec3 col=num/den; float dM=abs(p.y-yM); col+=0.5*inten/(sqrt(dM*dM+soft*soft)+th); col=pow(max(col,0.0),vec3(1.5));
 float emT=clamp((abs(yS)-1.0)/(-0.4),0.0,1.0); col*=emT*emT*(3.0-2.0*emT)*exp(-pow(xN*1.7,2.0));
 gl_FragColor=vec4(col,1.0); }`;

export const VoiceWave: React.FC<SceneProps<{ amp?: (t: number) => number }>> = ({ amp }) => (
  <AbsoluteFill style={{ mixBlendMode: "screen" }}>
    <ShaderCanvas frag={WAVE} scale={0.6} uniforms={(t) => ({ uAmp: amp ? amp(t) : 1 })} />
  </AbsoluteFill>
);
