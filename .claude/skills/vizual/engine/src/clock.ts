// Virtual clock for web components. Their rAF / performance.now / timers are
// rewritten (by prep.py) to these functions, so time only moves when the
// video frame moves. advanceTo() steps at 60 Hz, so stateful simulations
// (springs, cloth, fluid) stay correct even when a frame is rendered cold.
type Timer = { id: number; at: number; cb: () => void; every?: number };
let now = 0;
let nextId = 1;
const raf = new Map<number, FrameRequestCallback>();
let timers: Timer[] = [];

export const vNow = () => now;
export const vRaf = (cb: FrameRequestCallback) => { const id = nextId++; raf.set(id, cb); return id; };
export const vCaf = (id: number) => { raf.delete(id); };
export const vSetTimeout = (cb: (...a: any[]) => void, ms = 0, ...args: any[]) => { const id = nextId++; timers.push({ id, at: now + (ms || 0), cb: () => cb(...args) }); return id as any; };
export const vClearTimeout = (id: any) => { timers = timers.filter((t) => t.id !== id); };
export const vSetInterval = (cb: (...a: any[]) => void, ms = 0, ...args: any[]) => { const id = nextId++; timers.push({ id, at: now + Math.max(1, ms), cb: () => cb(...args), every: Math.max(1, ms) }); return id as any; };
export const vClearInterval = vClearTimeout;

export const clockTime = () => now;
export function resetClock() { now = 0; raf.clear(); timers = []; }

/** Move virtual time forward to `ms`, firing timers and rAF callbacks at 60 Hz. */
export function advanceTo(ms: number, step = 1000 / 60, onStep?: (now: number) => void) {
  let guard = 0;
  while (now < ms - 1e-6 && guard++ < 200000) {
    now = Math.min(ms, now + step);
    const due = timers.filter((t) => t.at <= now).sort((a, b) => a.at - b.at);
    for (const t of due) {
      if (t.every) t.at += t.every; else timers = timers.filter((x) => x !== t);
      t.cb();
    }
    onStep?.(now);
    const cbs = [...raf.values()];
    raf.clear();
    for (const cb of cbs) cb(now);
  }
}

/** IntersectionObserver stand-in: everything is always on screen in a video. */
export class VIO {
  constructor(private cb: (entries: any[], obs: any) => void, _opts?: any) {}
  observe(el: Element) {
    const entry = { isIntersecting: true, intersectionRatio: 1, target: el, boundingClientRect: el.getBoundingClientRect(), intersectionRect: el.getBoundingClientRect(), rootBounds: null, time: vNow() };
    this.cb([entry], this);
  }
  unobserve() {}
  disconnect() {}
  takeRecords() { return []; }
}

// Video frames are screenshots: WebGL canvases must keep their last frame.
if (typeof HTMLCanvasElement !== "undefined" && !(HTMLCanvasElement.prototype as any).__vizual) {
  const orig = HTMLCanvasElement.prototype.getContext;
  (HTMLCanvasElement.prototype as any).__vizual = true;
  (HTMLCanvasElement.prototype as any).getContext = function (type: string, attrs?: any) {
    if (type === "webgl" || type === "webgl2" || type === "experimental-webgl") attrs = { ...(attrs || {}), preserveDrawingBuffer: true };
    return orig.call(this, type as any, attrs);
  };
}

// Headless render tabs can report themselves hidden; components that pause
// when the page is hidden would freeze. The video is always "visible".
try {
  Object.defineProperty(Document.prototype, "hidden", { configurable: true, get: () => false });
  Object.defineProperty(Document.prototype, "visibilityState", { configurable: true, get: () => "visible" });
} catch {}
