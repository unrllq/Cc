// One continuous shot. Everything lives in a single 3D space; one camera flies
// through it and never cuts. Each beat is born out of the previous one:
// prompt -> its words become bubbles -> bubbles are pulled into the thinking
// orb -> the camera passes through the orb into the voice wave -> the wave's
// replies turn into the agent crew -> the crew collapses into one card that
// burns -> out of the ash rises the final line.
import React from "react";
import { AbsoluteFill, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { PenLine, Palette, Code2, LineChart } from "lucide-react";

export const ONESHOT_SECONDS = 32;
const P = 1200; // perspective: a plane at the camera's depth shows at 1:1
const FONT = "Inter, Helvetica, Arial, sans-serif";
const INK = "#000";
const COL = { lime: "#d4ff3d", pink: "#ff5cc8", blue: "#2f6bff", yellow: "#ffe14a", violet: "#7b3dff", coral: "#ff725c", cyan: "#00d2ff", white: "#fff" };

// ---------- time helpers ----------
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const out = (k: number) => 1 - Math.pow(1 - k, 3);
const io = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const back = (k: number) => { const c = 1.7; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };

// ---------- camera: one spline through the whole film ----------
// [t, x, y, depth, rotY°, rotX°, roll°]
type K = [number, number, number, number, number, number, number];
const CAM: K[] = [
  [0, 0, 60, -500, 0, 0, 0],
  [3.6, 0, 0, -40, 0, 0, 0],
  [5.6, 60, -40, 900, -8, 3, -2],
  [7.6, 0, 0, 2150, 0, 0, 0],
  [10.2, 0, 0, 2420, 0, 0, 0],
  [11.4, 0, 0, 3700, 0, 0, 4],
  [12.6, 0, 0, 4250, 0, 0, 0],
  [15.4, 0, 0, 4480, 0, 0, 0],
  [17.2, 40, 40, 5700, 6, -2, 0],
  [21.2, -30, 0, 6020, -4, 0, 0],
  [23.0, 0, 0, 7300, 0, 0, -2],
  [26.4, 0, 0, 7420, 0, 0, 0],
  [28.4, 0, -140, 8800, 0, -4, 0],
  [32, 0, -100, 8990, 0, 0, 0],
];
// Catmull-Rom per channel: velocity is continuous, so the camera never jerks or stops dead.
const camAt = (t: number) => {
  let i = CAM.findIndex((k) => k[0] > t);
  if (i === -1) return CAM[CAM.length - 1].slice(1);
  if (i === 0) return CAM[0].slice(1);
  const p1 = CAM[i - 1], p2 = CAM[i], p0 = CAM[Math.max(0, i - 2)], p3 = CAM[Math.min(CAM.length - 1, i + 1)];
  const u = (t - p1[0]) / (p2[0] - p1[0]);
  const r: number[] = [];
  for (let c = 1; c < 7; c++) {
    const m1 = ((p2[c] - p0[c]) / Math.max(1e-6, p2[0] - p0[0])) * (p2[0] - p1[0]);
    const m2 = ((p3[c] - p1[c]) / Math.max(1e-6, p3[0] - p1[0])) * (p2[0] - p1[0]);
    const u2 = u * u, u3 = u2 * u;
    r.push((2 * u3 - 3 * u2 + 1) * p1[c] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2[c] + (u3 - u2) * m2);
  }
  return r;
};

// ---------- world objects ----------
type Obj = { x: number; y: number; d: number; rx?: number; ry?: number; rz?: number; s?: number; o?: number; blend?: "screen" | "normal"; children: React.ReactNode; key: string };

const Clip: React.FC<{ id: string; at: number; w: number; h: number; fade?: [number, number] }> = ({ id, at, w, h }) => {
  const { fps } = useVideoConfig();
  return (
    <div style={{ width: w, height: h, overflow: "hidden", WebkitMaskImage: "radial-gradient(ellipse 50% 50% at 50% 50%, #000 62%, transparent 100%)", maskImage: "radial-gradient(ellipse 50% 50% at 50% 50%, #000 62%, transparent 100%)" }}>
      <Sequence from={Math.round(at * fps)} layout="none">
        <OffthreadVideo src={staticFile(`clips/${id}.mp4`)} muted style={{ width: w, height: h, display: "block" }} />
      </Sequence>
    </div>
  );
};

const Giant: React.FC<{ lines: string[]; size: number; color?: string; t: number; at: number }> = ({ lines, size, color = COL.white, t, at }) => (
  <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: size, lineHeight: 0.86, letterSpacing: "-0.055em", color, textAlign: "center", whiteSpace: "nowrap" }}>
    {lines.map((l, i) => {
      const k = out(seg(t, at + i * 0.12, at + i * 0.12 + 0.7));
      return <div key={i} style={{ opacity: k, transform: `translateY(${(1 - k) * size * 0.5}px)`, clipPath: `inset(0 0 ${(1 - k) * 100}% 0)` }}>{l}</div>;
    })}
  </div>
);

const Bubble: React.FC<{ text: string; bg: string; fg?: string; size?: number; tail?: "l" | "r" }> = ({ text, bg, fg = INK, size = 64, tail = "l" }) => (
  <div style={{ position: "relative", fontFamily: FONT, fontWeight: 800, fontSize: size, letterSpacing: "-0.04em", color: fg, background: bg, padding: `${size * 0.22}px ${size * 0.5}px ${size * 0.28}px`, borderRadius: size * 0.75, whiteSpace: "nowrap", boxShadow: `inset 0 -${size * 0.12}px 0 rgba(0,0,0,0.18), inset 0 ${size * 0.08}px 0 rgba(255,255,255,0.45), 0 ${size * 0.25}px ${size * 0.6}px rgba(0,0,0,0.5)`, border: `${Math.max(3, size * 0.06)}px solid ${INK}` }}>
    {text}
    <div style={{ position: "absolute", bottom: -size * 0.18, [tail === "l" ? "left" : "right"]: size * 0.35, width: size * 0.42, height: size * 0.42, background: bg, borderRadius: "0 0 0 100%", transform: tail === "l" ? "none" : "scaleX(-1)", borderLeft: `${Math.max(3, size * 0.06)}px solid ${INK}`, borderBottom: `${Math.max(3, size * 0.06)}px solid ${INK}` }} />
  </div>
);

const Cursor: React.FC<{ name: string; color: string; press?: number }> = ({ name, color, press = 0 }) => (
  <div style={{ position: "relative", transform: `scale(${1 - 0.15 * press})` }}>
    <svg width="64" height="64" viewBox="0 0 24 24" style={{ filter: "drop-shadow(0 4px 10px rgba(0,0,0,.5))" }}><path d="M3 2l17 8-7 2.2L10 20z" fill={color} stroke="#000" strokeWidth="1.4" strokeLinejoin="round" /></svg>
    <div style={{ position: "absolute", left: 50, top: 46, fontFamily: FONT, fontWeight: 700, fontSize: 34, color: INK, background: color, padding: "6px 16px 8px", borderRadius: 14, border: "3px solid #000", whiteSpace: "nowrap" }}>{name}</div>
  </div>
);

const AGENTS = [
  { name: "Writer", icon: PenLine, bg: `linear-gradient(160deg, ${COL.pink}, ${COL.violet})`, badge: "writing…", badgeBg: COL.lime },
  { name: "Designer", icon: Palette, bg: `linear-gradient(160deg, ${COL.yellow}, ${COL.coral})`, badge: "92%", badgeBg: COL.cyan },
  { name: "Coder", icon: Code2, bg: `linear-gradient(160deg, ${COL.cyan}, ${COL.blue})`, badge: "shipping", badgeBg: COL.pink },
  { name: "Analyst", icon: LineChart, bg: `linear-gradient(160deg, ${COL.lime}, #1fae5b)`, badge: "24/7", badgeBg: COL.yellow },
];

const AgentCard: React.FC<{ a: (typeof AGENTS)[number]; m: number; bubbleBg: string; bubbleText: string }> = ({ a, m, bubbleBg, bubbleText }) => {
  // m: 0 = still the reply bubble it grew out of, 1 = full agent card
  const w = lerp(420, 330, m), h = lerp(110, 420, m), r = lerp(80, 36, m);
  const Icon = a.icon;
  return (
    <div style={{ position: "relative", width: w, height: h, borderRadius: r, overflow: "visible", fontFamily: FONT }}>
      <div style={{ position: "absolute", inset: 0, borderRadius: r, background: bubbleBg, border: "5px solid #000", opacity: 1 - m, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 52, letterSpacing: "-0.04em", color: INK, whiteSpace: "nowrap" }}>{bubbleText}</div>
      <div style={{ position: "absolute", inset: 0, borderRadius: r, background: a.bg, border: "5px solid #000", opacity: m, overflow: "hidden", boxShadow: "0 30px 80px rgba(0,0,0,.6)" }}>
        <Icon size={150} strokeWidth={1.6} color="#000" style={{ position: "absolute", left: 30, top: 40, opacity: 0.85 }} />
        <div style={{ position: "absolute", left: 28, bottom: 26, fontWeight: 900, fontSize: 60, letterSpacing: "-0.05em", color: INK }}>{a.name}</div>
        <div style={{ position: "absolute", left: 30, bottom: 96, fontWeight: 600, fontSize: 24, color: "rgba(0,0,0,.65)" }}>AI agent</div>
      </div>
      <div style={{ position: "absolute", right: -26, top: -22, opacity: m, transform: `scale(${back(clamp(m))})`, fontWeight: 800, fontSize: 30, background: a.badgeBg, color: INK, padding: "8px 18px 10px", borderRadius: 40, border: "4px solid #000", whiteSpace: "nowrap" }}>● {a.badge}</div>
    </div>
  );
};

// ---------- the film ----------
export const OneShot: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const [cx, cy, cd, ry, rx, rz] = camAt(t);
  const objs: Obj[] = [];
  const add = (o: Obj) => objs.push(o);

  // A · the prompt (d = 0)
  add({ key: "kickerA", x: 0, y: -470, d: 400, children: <Giant lines={["YOU", "ASK."]} size={330} t={t} at={0.3} />, o: 1 - seg(t, 4.6, 5.4) });
  add({ key: "stream", x: 0, y: 220, d: 0, s: 1.5, blend: "screen", children: <Clip id="stream" at={0} w={1080} h={720} /> });
  // the cursor that writes the prompt and hits send
  {
    const keys: [number, number, number][] = [[0, 520, 860], [0.7, 70, 270], [2.5, 90, 275], [3.0, 380, 260], [3.6, 380, 260], [4.4, 700, -500]];
    let p = keys[0];
    for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const a = keys[i - 1], b = keys[i], k = io(seg(t, a[0], b[0])); p = [t, lerp(a[1], b[1], k), lerp(a[2], b[2], k)]; break; } else p = keys[i];
    const press = Math.max(1 - Math.abs(t - 0.75) / 0.12, 1 - Math.abs(t - 3.0) / 0.12, 0);
    add({ key: "cursorYou", x: p[1], y: p[2], d: -60, children: <Cursor name="You" color={COL.pink} press={press} />, o: 1 - seg(t, 4.0, 4.4) });
  }

  // A→B · the words of the prompt pop out as bubbles, fly ahead, get pulled into the orb
  const words = [
    { w: "make", bg: COL.lime, to: [-260, -380, 900], rz: -8 },
    { w: "something", bg: COL.pink, to: [220, -120, 1300], rz: 6 },
    { w: "nobody", bg: COL.yellow, to: [-200, 220, 1650], rz: -4 },
    { w: "has seen", bg: COL.cyan, to: [240, 480, 1900], rz: 9 },
  ];
  words.forEach((b, i) => {
    const born = 3.4 + i * 0.12;
    const fly = out(seg(t, born, born + 1.6));
    const suck = io(seg(t, 7.6 + i * 0.1, 8.8 + i * 0.1));
    if (t < born) return;
    const x = lerp(lerp(-200 + i * 140, b.to[0], fly), 0, suck);
    const y = lerp(lerp(220, b.to[1], fly), 0, suck);
    const d = lerp(lerp(0, b.to[2], fly), 2400, suck);
    const s = back(seg(t, born, born + 0.5)) * (1 - suck) * (0.9 + 0.1 * Math.sin(t * 3 + i));
    if (s <= 0.01) return;
    add({ key: "w" + i, x, y, d, rz: b.rz * (1 - suck) + Math.sin(t * 2 + i) * 3, s, children: <Bubble text={b.w} bg={b.bg} size={86} tail={i % 2 ? "r" : "l"} /> });
  });

  // B · the thinking orb (d = 2400); the camera then passes through it
  {
    const o = seg(t, 5.6, 7.0) * (1 - seg(t, 10.9, 11.3));
    const pulse = 1 + 0.08 * Math.exp(-Math.pow((t - 9.0) / 0.25, 2)); // swallows the last bubble
    add({ key: "think", x: 0, y: 0, d: 2400, s: pulse, blend: "screen", o, children: <Clip id="think" at={6.0} w={1080} h={1080} /> });
    add({ key: "kickerB", x: 0, y: 40, d: 3000, o: o * (1 - seg(t, 10.2, 10.8)), children: <Giant lines={["IT", "THINKS."]} size={300} color="rgba(255,255,255,0.92)" t={t} at={7.2} /> });
  }

  // C · the voice wave (d = 4400) drawn through a giant line of type
  {
    const o = seg(t, 10.8, 11.6) * (1 - seg(t, 16.4, 17.2));
    add({ key: "talkType", x: 0, y: -40, d: 4560, o, children: <Giant lines={["IT TALKS", "BACK."]} size={200} t={t} at={11.6} /> });
    add({ key: "wave", x: 0, y: 0, d: 4400, s: 1.35, blend: "screen", o, children: <Clip id="wave" at={10.8} w={1080} h={1080} /> });
  }

  // C→D · replies pop out of the wave and grow into the agent crew
  const replies = [
    { text: "on it.", bg: COL.blue, fg: "#fff" },
    { text: "3 ideas ready", bg: COL.lime },
    { text: "want more?", bg: COL.pink },
    { text: "done ✓", bg: COL.yellow },
  ];
  const cardPos = [[-280, -470, 5900], [300, -300, 6150], [-300, 330, 6100], [260, 520, 5850]];
  replies.forEach((r, i) => {
    const born = 12.6 + i * 0.55;
    if (t < born) return;
    const pop = back(seg(t, born, born + 0.45));
    const go = io(seg(t, 15.2 + i * 0.12, 17.4 + i * 0.12));
    const bx = (i % 2 ? 170 : -170), by = 300 + i * 150, bd = 4320;
    const fall = io(seg(t, 21.0 + i * 0.1, 22.8 + i * 0.1)); // later: the crew collapses into one card
    const x = lerp(lerp(bx, cardPos[i][0], go), 0, fall);
    const y = lerp(lerp(by, cardPos[i][1], go), 0, fall);
    const d = lerp(lerp(bd, cardPos[i][2], go), 7400, fall);
    const sway = Math.sin(t * 1.6 + i * 1.7);
    add({ key: "agent" + i, x, y, d, s: pop * (1 - fall * 0.7), rz: (i % 2 ? 5 : -5) * go * (1 - fall) + sway * 2 * go, ry: sway * 8 * go * (1 - fall), o: 1 - seg(t, 22.4, 22.9), children: <AgentCard a={AGENTS[i]} m={go} bubbleBg={r.bg} bubbleText={r.text} /> });
  });

  // D · the crew around a giant line, with cursors moving between them
  {
    const o = seg(t, 16.4, 17.4) * (1 - seg(t, 21.4, 22.2));
    add({ key: "crewType", x: 0, y: 0, d: 6300, o, children: <Giant lines={["A CREW", "THAT", "NEVER", "SLEEPS."]} size={230} t={t} at={16.8} /> });
    const cur = [
      { name: "writer.ai", color: COL.lime, a: [-120, -200], b: [200, 120], ph: 0 },
      { name: "coder.ai", color: COL.cyan, a: [250, 300], b: [-220, -60], ph: 1.3 },
      { name: "you", color: COL.pink, a: [-260, 420], b: [120, -360], ph: 2.1 },
    ];
    cur.forEach((c, i) => {
      const k = 0.5 + 0.5 * Math.sin((t - 17) * 0.9 + c.ph);
      add({ key: "cur" + i, x: lerp(c.a[0], c.b[0], k), y: lerp(c.a[1], c.b[1], k), d: 5750 + i * 60, o: o, children: <Cursor name={c.name} color={c.color} /> });
    });
  }

  // E · one card burns (d = 7400)
  {
    const o = seg(t, 22.3, 23.0) * (1 - seg(t, 27.6, 28.1));
    add({ key: "burn", x: 0, y: 0, d: 7400, s: 1.2, blend: "screen", o, children: <Clip id="burn" at={22.4} w={1080} h={1080} /> });
  }

  // F · the line that rises out of the ash (d = 9000) + call to action
  {
    const o = seg(t, 26.6, 27.8);
    add({ key: "peaks", x: 0, y: -60, d: 9000, s: 1.3, blend: "screen", o, children: <Clip id="peaks" at={26.6} w={1080} h={1350} /> });
    const k = back(seg(t, 29.2, 29.8));
    add({ key: "cta", x: 0, y: 700, d: 8950, s: k, o: seg(t, 29.2, 29.4), children: (
      <div style={{ display: "flex", alignItems: "center", gap: 22, background: "#fff", borderRadius: 999, padding: "20px 22px 20px 44px", fontFamily: FONT, fontWeight: 700, fontSize: 46, letterSpacing: "-0.03em", color: INK, whiteSpace: "nowrap", border: "5px solid #000", boxShadow: "0 30px 90px rgba(0,0,0,.6)" }}>
        Start with one prompt
        <div style={{ width: 76, height: 76, borderRadius: 99, background: COL.lime, border: "4px solid #000", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 44 }}>↑</div>
      </div>) });
  }

  // ---------- project ----------
  // Camera rotation only on the root; translation is applied per object, so no
  // element of the 3D context (the root included) ever sits behind the lens.
  const world = `rotateZ(${rz}deg) rotateX(${rx}deg) rotateY(${ry}deg)`;
  return (
    <AbsoluteFill style={{ background: INK, perspective: P, perspectiveOrigin: "50% 50%", overflow: "hidden" }}>
      <div style={{ position: "absolute", left: width / 2, top: height / 2, width: 0, height: 0, transformStyle: "preserve-3d", transform: world }}>
        {objs.map((o) => {
          const rel = o.d - cd; // distance in front of the camera
          if (rel < -P * 0.85 || (o.o ?? 1) <= 0.002) return null;
          const near = clamp((rel + P * 0.85) / (P * 0.35)); // fade out just before it hits the lens
          return (
            <div key={o.key} style={{ position: "absolute", left: 0, top: 0, transform: `translate3d(${o.x - cx}px, ${o.y - cy}px, ${-rel}px) rotateX(${o.rx ?? 0}deg) rotateY(${o.ry ?? 0}deg) rotateZ(${o.rz ?? 0}deg) scale(${o.s ?? 1}) translate(-50%, -50%)`, opacity: (o.o ?? 1) * near, mixBlendMode: o.blend ?? "normal", willChange: "transform" }}>
              {o.children}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
