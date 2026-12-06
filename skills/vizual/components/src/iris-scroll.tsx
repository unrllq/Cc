iris-scroll.tsx
"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export type IrisPhoto = { src: string; alt: string };

type Props = {
  /** The line of text. */
  text: string;
  /** Which word the circle sits in front of (0 is the first). Defaults to the last. */
  at?: number;
  /** The photo the circle opens onto. */
  image: IrisPhoto;
  /** Shown over the photo once it fills the screen. */
  children?: ReactNode;
  /** How much page scroll the opening takes, in screen heights. */
  length?: number;
  /** The plain ground behind the text, and the text colour. */
  ground?: string;
  ink?: string;
  /** Font weight of the line. */
  weight?: number;
  className?: string;
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const smooth = (t: number) => t * t * (3 - 2 * t);

/**
 * A line of text on a plain ground with a small circle set into it, like a word of its own. Scrolling opens
 * the circle: it grows and drifts to the middle until it fills the screen with the photo inside it, the words
 * turning white where it passes over them and fading as they're covered.
 */
export function IrisScroll({ text, at, image, children, length = 2, ground = "#f1efe9", ink = "#151515", weight = 600, className = "" }: Props) {
  const host = useRef<HTMLElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLSpanElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const photo = useRef<HTMLImageElement>(null);
  const lines = useRef<(HTMLParagraphElement | null)[]>([]);
  const hint = useRef<HTMLParagraphElement>(null);
  const [arrived, setArrived] = useState(false);
  const words = text.split(" ");
  const slot = clamp(at ?? words.length - 1, 0, words.length);

  useEffect(() => {
    const el = host.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let p = 0;
    let frame = 0;
    let landed = false;
    let then = performance.now();
    // The loop runs only while the section is on screen and the opening is still catching up with the scroll;
    // it sleeps once it has arrived and wakes on scroll or resize.
    let onScreen = false;
    let running = false;
    const wake = () => {
      if (running || !onScreen) return;
      running = true;
      then = performance.now();
      frame = requestAnimationFrame(tick);
    };
    addEventListener("scroll", wake, { passive: true });
    addEventListener("resize", wake);
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      wake();
    });
    io.observe(el);

    function tick() {
      if (!onScreen) {
        running = false;
        return;
      }
      const now = performance.now();
      const dt = Math.min(0.05, (now - then) / 1000);
      then = now;
      const b = el.getBoundingClientRect();
      const w = window.innerWidth;
      const h = window.innerHeight;
      const target = clamp(-b.top / Math.max(1, b.height - h), 0, 1);
      p = reduced || Math.abs(target - p) > 0.5 || Math.abs(target - p) < 0.0001 ? target : p + (target - p) * (1 - Math.exp(-dt * 7));
      const k = clamp(p / 0.88, 0, 1);

      // Where the circle sits in the line (the text never moves, only fades, so this is stable).
      const f = frameRef.current!.getBoundingClientRect();
      const d = dot.current!.getBoundingClientRect();
      const r0 = d.width / 2;
      const x0 = d.left - f.left + r0;
      const y0 = d.top - f.top + d.height / 2;
      // It drifts to the middle as it opens, and grows evenly to the eye: the same share bigger each step.
      const m = smooth(k);
      const x = x0 + (w / 2 - x0) * m;
      const y = y0 + (h / 2 - y0) * m;
      const rEnd = Math.hypot(w / 2, h / 2) + 2;
      const r = r0 * (rEnd / r0) ** (k * 0.75 + k * k * 0.25);
      layer.current!.style.clipPath = `circle(${r.toFixed(2)}px at ${x.toFixed(2)}px ${y.toFixed(2)}px)`;
      // A counter-zoom: the photo eases back as the circle opens, about the circle's own centre, so it reads as
      // a window opening onto the picture rather than the picture being blown up.
      const img = photo.current!;
      img.style.transformOrigin = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
      img.style.transform = `scale(${(1.28 - 0.28 * (k * 0.6 + m * 0.4)).toFixed(4)})`;
      // The words fade as they're covered: the white copy inside the circle first, then the rest.
      lines.current[0]!.style.opacity = (1 - clamp((k - 0.3) / 0.4, 0, 1)).toFixed(3);
      lines.current[1]!.style.opacity = (1 - clamp((k - 0.2) / 0.35, 0, 1)).toFixed(3);
      hint.current!.style.opacity = (0.75 * (1 - clamp(p / 0.05, 0, 1))).toFixed(3);

      if (!landed && p > 0.93) {
        landed = true;
        setArrived(true);
      } else if (landed && p < 0.88) {
        landed = false;
        setArrived(false);
      }
      // Arrived: the frame just drawn is final until the scroll moves again.
      if (p === target) {
        running = false;
        return;
      }
      frame = requestAnimationFrame(tick);
    }
    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
      removeEventListener("scroll", wake);
      removeEventListener("resize", wake);
    };
  }, [text, slot]);

  // The line, drawn twice in the same place: dark on the ground, white inside the circle.
  const line = (copy: number) => (
    <p
      ref={(el) => {
        lines.current[copy] = el;
      }}
      aria-hidden={copy === 1}
      className="absolute inset-0 flex items-center justify-center px-[6vw] text-center"
      style={{ color: copy === 0 ? ink : "#ffffff" }}
    >
      <span className="max-w-[15ch] text-[clamp(2.6rem,7vw,7rem)] leading-[0.98] tracking-[-0.05em] text-balance" style={{ fontWeight: weight }}>
        {words.map((word, i) => (
          <span key={i}>
            {i === slot && (
              <>
                <span ref={copy === 0 ? dot : undefined} aria-hidden="true" className="inline-block size-[0.68em] rounded-full align-[-0.02em]" />{" "}
              </>
            )}
            <span className="inline-block py-[0.08em] [clip-path:inset(0_-0.5em)]">
              <span className="iris-rise inline-block" style={{ animationDelay: `${0.15 + i * 0.06}s` }}>
                {word}
              </span>
            </span>
            {i < words.length - 1 ? " " : null}
          </span>
        ))}
        {slot >= words.length && (
          <>
            {" "}
            <span ref={copy === 0 ? dot : undefined} aria-hidden="true" className="inline-block size-[0.68em] rounded-full align-[-0.02em]" />
          </>
        )}
      </span>
    </p>
  );

  return (
    <section ref={host} className={`relative ${className}`} style={{ height: `${(length + 1) * 100}svh`, background: ground }}>
      <div ref={frameRef} className="sticky top-0 h-svh overflow-hidden">
        {line(0)}
        <div ref={layer} className="iris-open absolute inset-0" style={{ clipPath: "circle(0px at 50% 50%)" }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- sized and moved by hand */}
          <img ref={photo} src={image.src} alt={image.alt} className="absolute inset-0 size-full object-cover will-change-transform" />
          {line(1)}
        </div>
        <p ref={hint} aria-hidden="true" className="pointer-events-none absolute bottom-[5vh] left-1/2 -translate-x-1/2 text-[14px] font-medium" style={{ color: ink }}>
          Scroll
        </p>
        <div data-arrived={arrived} className="iris-outro pointer-events-none absolute inset-0 z-10 [&_a,&_button]:pointer-events-auto">
          {children}
        </div>
        <style>{`
          .iris-rise { animation: iris-up 1.1s cubic-bezier(0.22, 1, 0.36, 1) backwards; }
          .iris-open { animation: iris-pop 0.9s cubic-bezier(0.22, 1, 0.36, 1) 0.55s backwards; }
          @keyframes iris-up { from { transform: translateY(110%); } }
          @keyframes iris-pop { from { opacity: 0; } }
          .iris-outro { opacity: 0; transition: opacity 0.7s cubic-bezier(0.22, 1, 0.36, 1); }
          .iris-outro[data-arrived="true"] { opacity: 1; }
          .iris-outro :is(h1, h2, h3, p, a, button) { transform: translateY(32px); opacity: 0; transition: transform 1.1s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.9s cubic-bezier(0.22, 1, 0.36, 1); }
          .iris-outro[data-arrived="true"] :is(h1, h2, h3, p, a, button) { transform: none; opacity: 1; }
          .iris-outro[data-arrived="true"] :is(p) { transition-delay: 0.2s; }
          .iris-outro[data-arrived="true"] :is(a, button) { transition-delay: 0.32s; }
          @media (prefers-reduced-motion: reduce) { .iris-rise, .iris-open { animation: none; } .iris-outro, .iris-outro * { transition: none !important; } }
        `}</style>
      </div>
    </section>
  );
}

export default IrisScroll;


demo.tsx
"use client";

import { IrisScroll } from "@/components/ui/iris-scroll";

const settings = {
  length: 2
};

/* The demo's Google Fonts. In a Next.js app, use next/font/google instead. */
if (typeof document !== "undefined" && !document.getElementById("iris-scroll-fonts")) {
  const style = document.createElement("style");
  style.id = "iris-scroll-fonts";
  style.textContent = "@import url('https://fonts.googleapis.com/css2?family=Inter+Tight:wght@100..900&display=swap'); .rh-inter-tight { font-family: 'Inter Tight', sans-serif; }";
  document.head.appendChild(style);
}

const bright = [
  {
    "name": "orange-sunglasses",
    "title": "Citrus",
    "alt": "A person in red sunglasses and a green jacket against orange",
    "caption": "Editorial, spring issue",
    "width": 1440,
    "height": 1800,
    "src": "https://cdn.21st.dev/assets/mirror/3b/3bb078492f3e6b7b2e411adcb66efb67de1d868a71023567df7e49770caf2759.webp"
  },
  {
    "name": "green-dancer",
    "title": "Green Room",
    "alt": "A blurred dancer in white against a green backdrop",
    "caption": "Motion study",
    "width": 1200,
    "height": 1800,
    "src": "https://cdn.21st.dev/assets/mirror/96/96534974eb49bb0e5a352f251a69da6a4b11a6c691eaa20df96e8c21b665e569.webp"
  },
  {
    "name": "pink-blazer",
    "title": "Pink Hour",
    "alt": "A person in a pink blazer against pink",
    "caption": "Editorial, colour stories",
    "width": 1200,
    "height": 1800,
    "src": "https://cdn.21st.dev/assets/mirror/3c/3cbe946fb0d67e3ea99ee0c861b1f9a4257f181200234bd461298577e3902b20.webp"
  },
  {
    "name": "yellow-walk",
    "title": "Procession",
    "alt": "A figure in a yellow robe walking, caught in a multiple exposure against orange",
    "caption": "Motion study",
    "width": 1440,
    "height": 1800,
    "src": "https://cdn.21st.dev/assets/mirror/0a/0aabcb5a22e5bc67dcb561d7b544bd52d518d3040b2f6a45e348d2c77b7e92a0.webp"
  },
  {
    "name": "red-sky",
    "title": "High Noon",
    "alt": "A person in a red outfit against a clear blue sky",
    "caption": "Editorial, summer issue",
    "width": 1800,
    "height": 1221,
    "src": "https://cdn.21st.dev/assets/mirror/88/8817490ab1af62dc8becfbc2c122b30c678b995f1e1e6fc1011538899d2f64bf.webp"
  },
  {
    "name": "spinning-dress",
    "title": "Turn",
    "alt": "A dancer spinning in a swirling, colourful dress",
    "caption": "Motion study",
    "width": 1400,
    "height": 1337,
    "src": "https://cdn.21st.dev/assets/mirror/76/760a67b082183370900b6f059af09fa02a70e18893162ab7003fafddb6a6b968.webp"
  },
  {
    "name": "magenta-hands",
    "title": "Peekaboo",
    "alt": "A person peering through yellow-painted fingers against magenta",
    "caption": "Editorial, colour stories",
    "width": 1195,
    "height": 1800,
    "src": "https://cdn.21st.dev/assets/mirror/5e/5eea8fe53aa88dd9aba2e1cbcce10d5cb3b74462d4bc28d75f714c265cafbabf.webp"
  },
  {
    "name": "orange-dancers",
    "title": "Heat",
    "alt": "Blurred dancers moving through orange light",
    "caption": "Motion study",
    "width": 1800,
    "height": 1169,
    "src": "https://cdn.21st.dev/assets/mirror/56/568de028f92375c3a70e1ec1a3755c218f95e2a7813d5bd5580195da66bebea6.webp"
  },
  {
    "name": "yellow-jacket",
    "title": "Yellow",
    "alt": "A person in a yellow and black jacket in a yellow room",
    "caption": "Editorial, menswear",
    "width": 1200,
    "height": 1800,
    "src": "https://cdn.21st.dev/assets/mirror/3e/3e9a39eb7c2d9ec200ae5c009a2556580e4447f25212ee08985792e6626ecb59.webp"
  },
  {
    "name": "stage-dancers",
    "title": "Encore",
    "alt": "Dancers on a dark stage dissolving into trails of pink and blue light",
    "caption": "Motion study",
    "width": 1800,
    "height": 1376,
    "src": "https://cdn.21st.dev/assets/mirror/a4/a46338d079106c75d677588e79e0c89dd6ed83bb1cef4e891d7d0f90eba522f6.webp"
  },
  {
    "name": "green-dress",
    "title": "Orchard",
    "alt": "A person in a green dress holding an apple",
    "caption": "Editorial, autumn issue",
    "width": 1350,
    "height": 1800,
    "src": "https://cdn.21st.dev/assets/mirror/da/da1c0eb311d45b394f85d1629b83535cacb1386044c497a9bc24d83544b7fadb.webp"
  },
  {
    "name": "violet-blur",
    "title": "Afterglow",
    "alt": "A blurred figure in violet and orange light",
    "caption": "Motion study",
    "width": 1800,
    "height": 1199,
    "src": "https://cdn.21st.dev/assets/mirror/a6/a692ef8f461284b6a292a85bb4c5c284d3cbb7cab8134417e9aeb3f31abf4cee.webp"
  },
  {
    "name": "pink-pair",
    "title": "Two of Us",
    "alt": "Two people in pink sleeves, side by side",
    "caption": "Editorial, colour stories",
    "width": 1350,
    "height": 1800,
    "src": "https://cdn.21st.dev/assets/mirror/fc/fc2d20e32a94b933a2ebfb333fbbf1ceddc0a12a59403244dfdf0c1789f385de.webp"
  },
  {
    "name": "neon-crowd",
    "title": "Night Market",
    "alt": "A crowd blurred into streaks under neon lights",
    "caption": "Motion study",
    "width": 1800,
    "height": 1199,
    "src": "https://cdn.21st.dev/assets/mirror/f7/f7855a5859c4f254cec2a6a8ce3313196276bd1996b50cdb011c137abc5e6774.webp"
  },
  {
    "name": "red-suit",
    "title": "Red Line",
    "alt": "A person in a red suit against a dark backdrop",
    "caption": "Editorial, tailoring",
    "width": 1201,
    "height": 1800,
    "src": "https://cdn.21st.dev/assets/mirror/a9/a9a19a4c073cd0d7098c51866a2a1e0f4caf67c042c38c4f47101b2d9e215568.webp"
  },
  {
    "name": "beach-blur",
    "title": "Tide",
    "alt": "A blurred figure in a bright swimsuit on a beach",
    "caption": "Motion study",
    "width": 1200,
    "height": 1800,
    "src": "https://cdn.21st.dev/assets/mirror/b2/b2ac414c4abb2616d3e6aa5648bfd128dd69032ba412259a0ec170b792f7187f.webp"
  },
  {
    "name": "yellow-blossom",
    "title": "Bloom",
    "alt": "A close portrait framed by yellow blossom",
    "caption": "Editorial, beauty",
    "width": 1200,
    "height": 1800,
    "src": "https://cdn.21st.dev/assets/mirror/56/5617db928d7b8ef766d82c958d9125b5b4528f7bbd01876b44c12e7a36881f72.webp"
  },
  {
    "name": "hair-flip",
    "title": "Flip",
    "alt": "A person tossing their hair, in sunglasses and a pink top",
    "caption": "Editorial, summer issue",
    "width": 1800,
    "height": 1199,
    "src": "https://cdn.21st.dev/assets/mirror/01/01896b2343d03e64c0525b155db049eb63dbba24bafb214b6dee6252b5965086.webp"
  },
  {
    "name": "blue-suit",
    "title": "Blue Note",
    "alt": "A person in a blue suit sitting on white sheets against teal",
    "caption": "Editorial, tailoring",
    "width": 1200,
    "height": 1800,
    "src": "https://cdn.21st.dev/assets/mirror/b2/b20736eb1c9511339d0a6dd78b1688b28479e964e741044a08c3dfa5aa7a7cb9.webp"
  },
  {
    "name": "orange-chair",
    "title": "Sit Still",
    "alt": "A person sitting on a wooden chair against orange",
    "caption": "Editorial, menswear",
    "width": 1201,
    "height": 1800,
    "src": "https://cdn.21st.dev/assets/mirror/57/5790842cde5e70321f83073b8ef3e199e7024456bbe26308f241794c8360b10c.webp"
  }
];

const type = { className: "rh-inter-tight", style: { fontFamily: "'Inter Tight', sans-serif" } };

function DemoContent(props: Partial<typeof settings> = {}) {
  const v = { ...settings, ...props };
  const photo = bright.find((p) => p.name === "orange-dancers")!;

  return (
    <main className={`${type.className} bg-[#111111] text-[#f2f2f2]`}>
      <IrisScroll text="Every big picture starts as one small point." at={6} image={photo} length={Number(v.length)} ground="#111111" ink="#f2f2f2" weight={500}>
        <div className="flex h-full flex-col justify-end bg-[linear-gradient(0deg,rgba(0,0,0,0.5),transparent_55%)] p-[5vw] pb-[7vh] text-white">
          <h3 className="max-w-[12ch] text-[clamp(2.4rem,6vw,5.5rem)] leading-[0.92] font-medium tracking-[-0.045em]">Heat, Shot in One Long Exposure.</h3>
          <p className="mt-5 max-w-[26rem] text-[17px] leading-[25px] text-white/80">Dancers moving through orange light, held open for a full second.</p>
        </div>
      </IrisScroll>
      <section className="flex min-h-[70svh] items-center px-[5vw]">
        <p className="max-w-[18ch] text-[clamp(2rem,5vw,4rem)] leading-[0.95] font-medium tracking-[-0.04em]">Then the rest of the story.</p>
      </section>
    </main>
  );
}

/** The demo in its own colours, filling the frame. */
export default function Demo(props: Partial<typeof settings> = {}) {
  return (
    <div className="min-h-svh w-full" style={{ background: "#111111" }}>
      <DemoContent {...props} />
    </div>
  );
}
