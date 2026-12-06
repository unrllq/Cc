import { vRaf, vCaf, vNow, vSetTimeout, vClearTimeout, vSetInterval, vClearInterval } from "@/clock";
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
    let then = vNow();
    // The loop runs only while the section is on screen and the opening is still catching up with the scroll;
    // it sleeps once it has arrived and wakes on scroll or resize.
    let onScreen = false;
    let running = false;
    const wake = () => {
      if (running || !onScreen) return;
      running = true;
      then = vNow();
      frame = vRaf(tick);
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
      const now = vNow();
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
      frame = vRaf(tick);
    }
    return () => {
      vCaf(frame);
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