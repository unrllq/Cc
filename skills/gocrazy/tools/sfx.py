#!/usr/bin/env python3
"""GOCRAZY SFX kit: procedural, deterministic sound design (48 kHz stereo WAV).

Every sound is synthesized from noise/oscillators with a fixed seed, so the kit
needs no downloads and sounds the same on every machine.

  python3 sfx.py build [OUTDIR]     -> writes all sounds (default assets/sfx)
  python3 sfx.py list
"""
import sys, wave
from pathlib import Path
import numpy as np

SR = 48000
HERE = Path(__file__).resolve().parent.parent
OUT = HERE / "assets" / "sfx"


def t_(d):
    return np.arange(int(SR * d)) / SR


def env(n, a=0.005, r=None, curve=4.0):
    """attack then exponential decay over n samples"""
    x = np.linspace(0, 1, n)
    na = max(1, int(a * SR))
    e = np.exp(-curve * x)
    e[:na] *= np.linspace(0, 1, na)
    return e


def noise(d, seed):
    return np.random.default_rng(seed).standard_normal(int(SR * d))


def lp(x, cutoff):
    """one-pole low-pass; cutoff may be an array (sweep)"""
    c = np.broadcast_to(np.asarray(cutoff, float), x.shape)
    a = 1 - np.exp(-2 * np.pi * c / SR)
    y = np.empty_like(x); s = 0.0
    for i in range(len(x)):
        s += a[i] * (x[i] - s); y[i] = s
    return y


def hp(x, cutoff):
    return x - lp(x, cutoff)


def sweep_sine(d, f0, f1, curve=1.0):
    t = t_(d); p = (t / d) ** curve
    f = f0 + (f1 - f0) * p
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def norm(x, peak=0.9):
    m = np.max(np.abs(x)) or 1
    return x / m * peak


def stereo(x, width=0.0, seed=0):
    """mono -> stereo; width>0 decorrelates with a tiny delay"""
    if width <= 0:
        return np.stack([x, x], 1)
    dl = int(SR * 0.0007 * width)
    r = np.concatenate([np.zeros(dl), x[:-dl or None]])
    return np.stack([x, r], 1)


def pan_sweep(x, a=-0.8, b=0.8):
    p = np.linspace(a, b, len(x))
    return np.stack([x * np.sqrt((1 - p) / 2), x * np.sqrt((1 + p) / 2)], 1) * 1.4


# ---------------- sounds ----------------
def whoosh(d=0.7, seed=1):
    n = noise(d, seed); k = len(n)
    shape = np.sin(np.linspace(0, np.pi, k)) ** 2
    cut = 300 + 5000 * shape
    return pan_sweep(norm(lp(n, cut) * shape))


def whoosh_fast():
    return whoosh(0.35, 2)


def swipe():
    d = 0.22; n = noise(d, 3); k = len(n)
    shape = np.linspace(1, 0, k) ** 2 * np.minimum(1, np.linspace(0, 12, k))
    return pan_sweep(norm(hp(lp(n, 7000), 1500) * shape), 0.5, -0.5)


def hit():
    """cinematic impact: sub thump + noise crack + tail"""
    d = 1.6
    sub = sweep_sine(d, 90, 32, 0.35) * env(int(SR * d), 0.002, curve=3.2)
    crk = lp(noise(d, 4), 2500) * env(int(SR * d), 0.001, curve=22)
    tail = lp(noise(d, 5), 600) * env(int(SR * d), 0.01, curve=5) * 0.35
    return stereo(norm(sub * 1.0 + crk * 0.7 + tail), 1)


def boom():
    d = 2.4
    sub = sweep_sine(d, 60, 24, 0.5) * env(int(SR * d), 0.004, curve=2.2)
    rum = lp(noise(d, 6), 220) * env(int(SR * d), 0.02, curve=2.5)
    return stereo(norm(sub + rum * 0.8), 1)


def sub_drop():
    d = 1.2
    return stereo(norm(sweep_sine(d, 140, 28, 0.6) * env(int(SR * d), 0.005, curve=2.6)))


def riser(d=2.0):
    n = noise(d, 7); k = len(n)
    p = np.linspace(0, 1, k)
    body = lp(n, 400 + 9000 * p ** 2) * p ** 2.2
    tone = sweep_sine(d, 180, 1400, 2.0) * p ** 3 * 0.35
    return stereo(norm(body + tone), 1.5)


def reverse_swell():
    d = 1.2
    x = hit()[:int(SR * d), 0][::-1]
    return stereo(norm(lp(x, 3000) * np.linspace(0, 1, len(x)) ** 1.5), 1)


def click():
    d = 0.04; k = int(SR * d)
    x = hp(noise(d, 8), 2500) * env(k, 0.0003, curve=60)
    x += np.sin(2 * np.pi * 2200 * t_(d)) * env(k, 0.0002, curve=80) * 0.5
    return stereo(norm(x, 0.7))


def tick():
    d = 0.03; k = int(SR * d)
    return stereo(norm(np.sin(2 * np.pi * 3400 * t_(d)) * env(k, 0.0002, curve=90), 0.5))


def pop():
    d = 0.12; k = int(SR * d)
    x = sweep_sine(d, 900, 220, 0.4) * env(k, 0.001, curve=28)
    return stereo(norm(x, 0.8))


def bell(freqs, d, decay=5.0, seed=0):
    t = t_(d); x = np.zeros_like(t)
    for i, (f, a) in enumerate(freqs):
        x += a * np.sin(2 * np.pi * f * t) * np.exp(-decay * (1 + i * 0.6) * t)
    return x * np.minimum(1, t / 0.002)


def coin():
    x = bell([(2637, 1), (3520, .6), (5274, .35), (7040, .15)], 1.4, 4.0)
    x2 = bell([(3136, .8), (4186, .5), (6272, .2)], 1.4, 4.0)
    d = int(SR * 0.075)
    x[d:] += x2[:-d]
    return stereo(norm(x, 0.7), 1)


def cash():
    """register: mechanical clack + drawer + bell"""
    d = 1.3; k = int(SR * d)
    clack = hp(noise(d, 9), 1200) * env(k, 0.0005, curve=70)
    drawer = lp(noise(d, 10), 1800) * np.exp(-((t_(d) - 0.12) / 0.06) ** 2) * 0.6
    b = np.zeros(k); bb = bell([(2093, 1), (2637, .7), (4186, .4)], d - 0.18, 3.0)
    b[int(SR * .18):] = bb[:k - int(SR * .18)]
    return stereo(norm(clack * 0.6 + drawer + b * 0.8, 0.8), 1)


def ding():
    return stereo(norm(bell([(1568, 1), (2349, .4), (3136, .25)], 1.2, 3.5), 0.6), 1)


def notify():
    a = bell([(1319, 1), (2637, .3)], 0.5, 9)
    b = bell([(1760, 1), (3520, .3)], 0.6, 7)
    x = np.zeros(int(SR * 0.75)); x[:len(a)] += a
    o = int(SR * 0.11); x[o:o + len(b)] += b[:len(x) - o]
    return stereo(norm(x, 0.55))


def printer(d=1.6):
    """thermal/dot-matrix: fast mechanical rattle + motor hum"""
    k = int(SR * d); x = np.zeros(k)
    rng = np.random.default_rng(11)
    step = int(SR / 38)
    for i in range(0, k - 600, step):
        g = 0.6 + 0.4 * rng.random()
        x[i:i + 600] += hp(rng.standard_normal(600), 2000) * env(600, 0.0002, curve=30) * g
    motor = np.sin(2 * np.pi * 120 * t_(d)) * 0.12 + lp(noise(d, 12), 400) * 0.15
    fade = np.minimum(1, np.minimum(t_(d) / 0.03, (d - t_(d)) / 0.08))
    return stereo(norm((x + motor) * fade, 0.6), 0.6)


def typing(d=1.2):
    k = int(SR * d); x = np.zeros(k); rng = np.random.default_rng(13)
    p = 0
    while p < k - 2000:
        c = click()[:, 0] * (0.5 + 0.5 * rng.random())
        x[p:p + len(c)] += c[:k - p]
        p += int(SR * (0.06 + 0.07 * rng.random()))
    return stereo(norm(x, 0.5), 0.5)


def glitch():
    d = 0.45; k = int(SR * d); rng = np.random.default_rng(14)
    x = np.zeros(k); p = 0
    while p < k:
        L = int(SR * (0.01 + 0.04 * rng.random()))
        f = rng.choice([90, 180, 440, 1200, 3100])
        seg = np.sign(np.sin(2 * np.pi * f * np.arange(L) / SR)) * (0.3 + 0.7 * rng.random())
        if rng.random() < .4: seg = rng.standard_normal(L) * 0.6
        x[p:p + L] = seg[:k - p]; p += L
    x = np.round(x * 6) / 6
    return stereo(norm(lp(x, 6000) * env(k, 0.001, curve=1.5), 0.6), 1)


def shutter():
    d = 0.25; k = int(SR * d)
    a = hp(noise(d, 15), 1800) * env(k, 0.0005, curve=60)
    b = np.zeros(k); o = int(SR * 0.07); b[o:] = a[:k - o] * 0.7
    return stereo(norm(a + b, 0.7))


def thud():
    d = 0.5; k = int(SR * d)
    x = sweep_sine(d, 120, 50, 0.3) * env(k, 0.001, curve=14) + lp(noise(d, 16), 900) * env(k, 0.001, curve=30) * 0.5
    return stereo(norm(x, 0.85))


def card():
    """card flick / paper slide"""
    d = 0.28; k = int(SR * d)
    sl = hp(lp(noise(d, 17), 6000), 900) * np.sin(np.linspace(0, np.pi, k)) ** 3
    fl = hp(noise(d, 18), 3000) * env(k, 0.0005, curve=70) * 0.8
    return stereo(norm(sl + fl, 0.6), 0.8)


def zoom():
    """zoom-through: rising whoosh with tonal zip"""
    d = 0.9; k = int(SR * d); p = np.linspace(0, 1, k)
    n = lp(noise(d, 19), 500 + 8000 * p ** 1.5) * np.sin(np.pi * p) ** 1.5
    z = sweep_sine(d, 200, 2400, 1.8) * np.sin(np.pi * p) ** 2 * 0.25
    return stereo(norm(n + z, 0.8), 1.2)


def tape_stop():
    d = 0.8; t = t_(d)
    f = 220 * (1 - t / d) ** 2 + 20
    x = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * (1 - t / d)
    return stereo(norm(lp(x, 1500), 0.5))


def counter(d=1.0):
    """odometer rolling ticks"""
    k = int(SR * d); x = np.zeros(k); tk = tick()[:, 0]
    p = 0; i = 0
    while p < k - len(tk):
        x[p:p + len(tk)] += tk * (0.6 + 0.4 * (i % 2)); i += 1
        p += int(SR * (0.025 + 0.06 * (p / k) ** 2))
    return stereo(norm(x, 0.45))


def horn(d=1.5):
    """distant freight-train air horn: detuned 5-chime chord, slow attack, valley echo"""
    k = int(SR * d); t = t_(d)
    x = np.zeros(k)
    for i, f in enumerate([311.1, 370.0, 415.3, 493.9, 622.3]):
        ph = 2 * np.pi * np.cumsum(f * (1 + 0.004 * np.sin(2 * np.pi * (0.7 + i * 0.13) * t))) / SR
        x += sum(np.sin(ph * h) / h for h in range(1, 7)) * (0.9 if i < 3 else 0.6)
    a = np.minimum(1, t / 0.09) * np.minimum(1, (d - t) / 0.12)
    x = lp(x * a, 2600) + lp(noise(d, 21), 1200) * a * 0.04
    tail = int(SR * 1.4); y = np.zeros(k + tail); y[:k] = x
    for dly, g in [(0.32, 0.35), (0.71, 0.18), (1.1, 0.08)]:
        o = int(SR * dly); y[o:o + k] += lp(x, 900) * g
    return stereo(norm(y, 0.7), 1.0)


def horn_short():
    return horn(0.55)


SOUNDS = {
    "horn": horn, "horn_short": horn_short,
    "whoosh": whoosh, "whoosh_fast": whoosh_fast, "swipe": swipe, "zoom": zoom,
    "hit": hit, "boom": boom, "sub_drop": sub_drop, "thud": thud,
    "riser": riser, "reverse": reverse_swell, "tape_stop": tape_stop,
    "click": click, "tick": tick, "pop": pop, "typing": typing, "counter": counter,
    "coin": coin, "cash": cash, "ding": ding, "notify": notify,
    "printer": printer, "card": card, "shutter": shutter, "glitch": glitch,
}


def write(path, x):
    x = np.clip(x, -1, 1)
    pcm = (x * 32767).astype("<i2")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(pcm.tobytes())


def build(out=OUT, only=None):
    out = Path(out); out.mkdir(parents=True, exist_ok=True)
    for name, fn in SOUNDS.items():
        p = out / f"{name}.wav"
        if only and name not in only:
            continue
        if not p.exists():
            write(p, fn())
    return out


def ensure(name):
    p = OUT / f"{name}.wav"
    if not p.exists():
        if name not in SOUNDS:
            sys.exit(f"no sfx '{name}'. Have: {', '.join(SOUNDS)}")
        build(only={name})
    return p


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "build":
        print(build(sys.argv[2] if len(sys.argv) > 2 else OUT))
    else:
        print(" ".join(SOUNDS))
