// A frame-driven WebGL1 canvas: the adapter for every shader component
// (GlassPeaks, Halftone, ChromaEntity, SiriWave, StreamSearch, MeltMark…).
// Paste the component's fragment shader, feed time from the frame, done.
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { continueRender, delayRender, useCurrentFrame, useVideoConfig } from "remotion";

export type UniformValue = number | [number, number] | [number, number, number] | [number, number, number, number] | number[];

export const FULLSCREEN_VERT = `attribute vec2 aPos; varying vec2 vUv;
void main(){ vUv = aPos*0.5+0.5; gl_Position = vec4(aPos,0.0,1.0); }`;

type Props = {
  frag: string;
  /** Uniforms per frame. `t` = seconds in this Sequence; `w`,`h` = canvas pixels. */
  uniforms?: (t: number, w: number, h: number) => Record<string, UniformValue>;
  /** Images bound as sampler2D, by uniform name. Size goes to `<name>Size` (vec2). */
  textures?: Record<string, string>;
  /** Render resolution multiplier (1 = full frame). Lower is faster. */
  scale?: number;
  style?: React.CSSProperties;
};

export const ShaderCanvas: React.FC<Props> = ({ frag, uniforms, textures = {}, scale = 1, style }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const glRef = useRef<{ gl: WebGLRenderingContext; prog: WebGLProgram; tex: Record<string, { unit: number; w: number; h: number }> } | null>(null);
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const W = Math.round(width * scale);
  const H = Math.round(height * scale);
  const [handle] = useState(() => delayRender("ShaderCanvas init"));
  const [ready, setReady] = useState(false);
  const released = useRef(false);

  useEffect(() => {
    const canvas = ref.current!;
    const gl = canvas.getContext("webgl", { preserveDrawingBuffer: true, antialias: false, premultipliedAlpha: false });
    if (!gl) throw new Error("WebGL unavailable: render with --gl=angle or --gl=swangle");
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "shader error");
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, FULLSCREEN_VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, frag));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const tex: Record<string, { unit: number; w: number; h: number }> = {};
    const entries = Object.entries(textures);
    Promise.all(
      entries.map(
        ([name, src], unit) =>
          new Promise<void>((res, rej) => {
            const img = new Image();
            img.crossOrigin = "anonymous";
            img.onload = () => {
              const t = gl.createTexture();
              gl.activeTexture(gl.TEXTURE0 + unit);
              gl.bindTexture(gl.TEXTURE_2D, t);
              gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
              gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
              gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
              gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
              gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
              gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
              tex[name] = { unit, w: img.naturalWidth, h: img.naturalHeight };
              res();
            };
            img.onerror = () => rej(new Error("texture failed: " + src));
            img.src = src;
          }),
      ),
    ).then(() => {
      glRef.current = { gl, prog, tex };
      setReady(true);
    });
    return () => {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
    // the program is built once per mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    const g = glRef.current;
    if (!g) return;
    const { gl, prog, tex } = g;
    gl.viewport(0, 0, W, H);
    const t = frame / fps;
    const set = (name: string, v: UniformValue) => {
      const l = gl.getUniformLocation(prog, name);
      if (l === null) return;
      if (typeof v === "number") gl.uniform1f(l, v);
      else if (v.length === 2) gl.uniform2fv(l, v);
      else if (v.length === 3) gl.uniform3fv(l, v);
      else if (v.length === 4) gl.uniform4fv(l, v);
      else gl.uniform3fv(l, new Float32Array(v)); // flat vec3 arrays (palettes)
    };
    set("iTime", t);
    set("u_time", t);
    set("iResolution", [W, H]);
    set("u_resolution", [W, H]);
    for (const [name, info] of Object.entries(tex)) {
      const l = gl.getUniformLocation(prog, name);
      if (l) gl.uniform1i(l, info.unit);
      set(name + "Size", [info.w, info.h]);
    }
    if (uniforms) for (const [k, v] of Object.entries(uniforms(t, W, H))) set(k, v);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (ready && !released.current) {
      released.current = true;
      continueRender(handle);
    }
  }, [frame, fps, W, H, uniforms, ready, handle]);

  return <canvas ref={ref} width={W} height={H} style={{ width: "100%", height: "100%", display: "block", ...style }} />;
};
