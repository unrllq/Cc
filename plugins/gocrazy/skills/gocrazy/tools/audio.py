"""GOCRAZY sound layer: music (ACE-Step) + SFX + voice -> one ducked master at -14 LUFS.

timeline.json keys:
  "audio": {"src": "voice.wav"}                     voice (always on top)
  "music": {"src": "music.wav", "gain": -17, "duck": 0.65, "fadeIn": 1.5, "fadeOut": 2.5}
           or a list of cues [{"src": ..., "at": 0, "until": "w:120", "gain": ...}, ...]
  "sfx":   "auto" (default) | "off" | [{"at": "w:12", "s": "hit", "gain": -3}, ...]
           a list is added on top of auto; put {"auto": false} first in the list to disable auto.
  item-level: "sfx": false (mute that item) | "hit" (replace its sound) | [{"s":..,"at":..}]
"""
import json, re, subprocess, sys, wave
from pathlib import Path
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import sfx as K

SR = 48000

# ---- which sound each module makes by itself: (time field, offset s, sound, gain dB) ----
AUTO = {
    "blocks":   [("mid", -0.38, "whoosh", -8)],
    "pixels":   [("mid", -0.25, "glitch", -11)],
    "square":   [("mid", -0.2, "swipe", -7)],
    "zoom":     [("at", 0.0, "zoom", -8)],
    "aperture": [("at", 0.05, "shutter", -9), ("at", 0.0, "reverse", -16)],
    "iris":     [("at", 0.0, "whoosh_fast", -10)],
    "deal":     [("at", 0.05, "card", -10), ("at", 0.2, "card", -11), ("at", 0.35, "card", -12)],
    "ring":     [("at", 0.0, "whoosh", -12)],
    "spread":   [("at", 0.0, "card", -10)],
    "card":     [("at", 0.0, "card", -13)],
    "printer":  [("at", 0.35, "printer", -12)],
    "coin":     [("at", 0.55, "coin", -9)],
    "counter":  [("at", 0.0, "counter", -12)],
    "dots":     [("at", 0.0, "typing", -16)],
    "toast":    [("at", 0.0, "notify", -10)],
    "pill":     [("at", 0.0, "pop", -12)],
    "panel":    [("at", 0.0, "swipe", -13)],
    "browser":  [("at", 0.0, "swipe", -13), ("clickAt", 0.0, "click", -8)],
}
PROP3D = {"pop": ("pop", -10, 0.05), "drop": ("thud", -6, 0.45), "fall": ("thud", -7, 0.6),
          "fly": ("whoosh_fast", -10, 0.0), "spin": ("whoosh", -14, 0.0)}


def make_ref(words):
    def ref(v):
        if not isinstance(v, str):
            return v
        m = re.match(r"^w:(\d+)(e?)([+-][\d.]+)?$", v)
        if not m:
            return None
        w = words[int(m[1])]
        return (w["t1"] if m[2] else w["t0"]) + (float(m[3]) if m[3] else 0)
    return ref


def auto_events(tl, ref):
    ev = []
    for it in tl.get("items", []):
        own = it.get("sfx")
        if own is False:
            continue
        typ = it.get("type")
        at = ref(it.get("at", it.get("mid", 0))) or 0
        if isinstance(own, str):
            ev.append((at if "mid" not in it else ref(it["mid"]) - 0.3, own, -8)); continue
        if isinstance(own, list):
            for e in own:
                ev.append((ref(e.get("at", at)), e["s"], e.get("gain", -8)))
            continue
        if typ == "prop3d":
            s = PROP3D.get(it.get("motion", "pop"))
            if s:
                ev.append((at + s[2], s[0], s[1]))
            continue
        if typ == "kinetic":            # only the heavy styles hit; plain type stays silent
            for ln in it.get("lines", []):
                if ln.get("style") in ("giant", "block") or ln.get("size", 0) >= 240:
                    ev.append((ref(ln.get("at", it.get("at"))) or at, "thud", -11))
            continue
        for field, off, s, g in AUTO.get(typ, []):
            v = ref(it.get(field)) if field in it else None
            if v is None:
                continue
            ev.append((v + off, s, g))
    return ev


def events(tl, ref):
    cfg = tl.get("sfx", "auto")
    lst = cfg if isinstance(cfg, list) else []
    auto = cfg != "off" and not (lst and isinstance(lst[0], dict) and lst[0].get("auto") is False)
    ev = auto_events(tl, ref) if auto else []
    for e in lst:
        if "s" in e:
            ev.append((ref(e["at"]), e["s"], e.get("gain", -6)))
    ev.sort()
    out, last = [], {}
    for t, s, g in ev:                   # same sound twice within 0.12 s = one sound
        if t is None or t < 0 or (s in last and t - last[s] < 0.12):
            continue
        last[s] = t; out.append((t, s, g))
    return out


def decode(path, start=0.0):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(start), "-i", str(path), "-f", "f32le",
                          "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, "<f4").reshape(-1, 2).astype(np.float64)


def db(g):
    return 10 ** (g / 20)


def envelope(x, att=0.015, rel=0.35, win=0.03):
    """voice level follower (0..1) for ducking"""
    m = np.abs(x).mean(1)
    hop = int(SR * 0.01)
    n = len(m) // hop
    rms = np.sqrt((m[:n * hop].reshape(n, hop) ** 2).mean(1))
    thr = max(np.percentile(rms, 60) * 0.25, 1e-4)
    tgt = np.clip(rms / thr, 0, 1)
    e = np.zeros(n); s = 0.0
    a, r = 1 - np.exp(-0.01 / att), 1 - np.exp(-0.01 / rel)
    for i in range(n):
        s += (a if tgt[i] > s else r) * (tgt[i] - s); e[i] = s
    return np.interp(np.arange(len(x)), np.arange(n) * hop, e)


def music_cues(tl, ref):
    m = tl.get("music")
    if not m:
        return []
    return m if isinstance(m, list) else [dict(m, at=m.get("at", 0))]


def mix(job, tl, resolve_src, out):
    words = json.loads((job / tl["words"]).read_text()) if tl.get("words") else []
    ref = make_ref(words)
    dur = tl["duration"]; N = int(dur * SR)
    bus = np.zeros((N, 2))
    voice = np.zeros((N, 2))
    a = tl.get("audio")
    if a:
        v = decode(resolve_src(job, a["src"]), a.get("start", 0))[:N]
        voice[:len(v)] = v * db(a.get("gain", 0))
    duck = envelope(voice) if a else np.zeros(N)
    # music
    for c in music_cues(tl, ref):
        t0 = ref(c.get("at", 0)) or 0
        t1 = ref(c.get("until", dur)) or dur
        i0, i1 = int(t0 * SR), min(N, int(t1 * SR))
        x = decode(resolve_src(job, c["src"]), c.get("start", 0))
        L = i1 - i0
        if len(x) < L:                                  # loop a short bed
            x = np.tile(x, (L // len(x) + 1, 1))
        x = x[:L] * db(c.get("gain", -17))
        fi, fo = int(c.get("fadeIn", 1.5) * SR), int(c.get("fadeOut", 2.5) * SR)
        g = np.ones(L)
        fi, fo = min(fi, L), min(fo, L)
        if fi: g[:fi] = np.linspace(0, 1, fi)
        if fo: g[-fo:] *= np.linspace(1, 0, fo)
        d = c.get("duck", 0.65)
        g *= 1 - d * duck[i0:i1]
        bus[i0:i1] += x * g[:, None]
    # sfx
    ev = events(tl, ref)
    for t, s, g in ev:
        x = decode(K.ensure(s))
        i = int(t * SR)
        if i >= N:
            continue
        x = x[:N - i]
        x = x * db(g) * (1 - 0.35 * duck[i:i + len(x)])[:, None]   # SFX step back a little under words
        bus[i:i + len(x)] += x
    master = voice + bus
    tmp = out.with_suffix(".raw.wav")
    pcm = (np.clip(master, -1, 1) * 32767).astype("<i2")
    with wave.open(str(tmp), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(tmp), "-af",
                    f"loudnorm=I=-14:TP=-1.2:LRA=11,afade=t=out:st={max(0, dur - 0.3)}:d=0.3",
                    "-ar", str(SR), str(out)], check=True)
    tmp.unlink()
    return out, ev
