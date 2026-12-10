"""Speech audio -> mouth shape trajectory (language independent).

Works on any voice (Google TTS, recordings) without a neural net:
  * loudness envelope           -> how much the mouth is open at all
  * first formant  F1 (LPC)     -> vowel openness  (a > e > i/u)
  * second formant F2 (LPC)     -> spread vs rounded (i/e wide, o/u round)
  * short energy dips           -> lip closures (p, b, m)
  * unvoiced high-freq energy   -> fricatives (s, sh, f): teeth almost together
Output per video frame: open in [0,1], spread in [-1,1].
"""
import numpy as np
from scipy.signal import lfilter, savgol_filter
from scipy.linalg import solve_toeplitz

from .common import FPS


def _frames(x, win, hop):
    n = 1 + max(0, (len(x) - win) // hop)
    idx = np.arange(win)[None, :] + hop * np.arange(n)[:, None]
    return x[idx]


def _lpc_formants(frame, sr, order):
    a = frame * np.hamming(len(frame))
    r = np.correlate(a, a, "full")[len(a) - 1:len(a) + order]
    if r[0] <= 1e-9:
        return np.nan, np.nan
    r[0] *= 1.0001
    try:
        coef = solve_toeplitz(r[:-1], -r[1:])
    except np.linalg.LinAlgError:
        return np.nan, np.nan
    roots = np.roots(np.concatenate([[1.0], coef]))
    roots = roots[np.imag(roots) > 0.01]
    freqs = np.angle(roots) * sr / (2 * np.pi)
    bws = -sr / np.pi * np.log(np.abs(roots) + 1e-12)
    keep = (freqs > 200) & (freqs < 4000) & (bws < 500)
    f = np.sort(freqs[keep])
    f1 = f[0] if len(f) > 0 else np.nan
    f2 = f[1] if len(f) > 1 else np.nan
    return f1, f2


def analyze_speech(wav, sr):
    """Low-level features at 100 Hz."""
    x = wav.astype(np.float64)
    x = x / (np.abs(x).max() + 1e-9)
    hop, win = sr // 100, int(0.025 * sr)
    fr = _frames(x, win, hop)
    energy = np.sqrt((fr ** 2).mean(1) + 1e-12)
    loud = 20 * np.log10(energy)
    zcr = (np.abs(np.diff(np.sign(fr), axis=1)) > 0).mean(1)
    spec = np.abs(np.fft.rfft(fr * np.hanning(win), axis=1)) ** 2
    freqs = np.fft.rfftfreq(win, 1 / sr)
    hf = spec[:, freqs > 3500].sum(1) / (spec.sum(1) + 1e-12)       # fricative-ness
    # formants on pre-emphasised, decimated (10 kHz) signal, as usual for LPC
    pre = lfilter([1, -0.63], [1], x)
    order = 2 + sr // 1000
    f1 = np.full(len(fr), np.nan); f2 = np.full(len(fr), np.nan)
    pfr = _frames(pre, win, hop)
    for i in range(len(pfr)):
        if loud[i] > -45:
            f1[i], f2[i] = _lpc_formants(pfr[i], sr, order)
    return dict(loud=loud, zcr=zcr, hf=hf, f1=f1, f2=f2, rate=100)


def _interp_nan(v, fill):
    v = v.copy()
    good = np.isfinite(v)
    if good.sum() < 2:
        return np.full_like(v, fill)
    v[~good] = np.interp(np.where(~good)[0], np.where(good)[0], v[good])
    return v


def mouth_track(wav, sr, n_frames=None, fps=FPS, lead_ms=40, expressiveness=1.0):
    f = analyze_speech(wav, sr)
    loud = f["loud"]
    peak = np.percentile(loud, 97)
    floor = max(np.percentile(loud, 10), peak - 45)
    # voice activity: 0 below floor+6 dB, 1 near the peak
    act = np.clip((loud - (floor + 6)) / (peak - floor - 12), 0, 1)
    act = savgol_filter(act, 5, 2).clip(0, 1)

    fric = np.clip((f["hf"] - 0.25) / 0.35, 0, 1) * np.clip((f["zcr"] - 0.15) / 0.2, 0, 1)
    f1 = _interp_nan(savgol_filter(_interp_nan(f["f1"], 500), 7, 2), 500)
    f2 = _interp_nan(savgol_filter(_interp_nan(f["f2"], 1500), 7, 2), 1500)
    voiced_f1 = f1[act > 0.3]
    lo1, hi1 = (np.percentile(voiced_f1, 10), np.percentile(voiced_f1, 90)) if len(voiced_f1) > 10 else (350, 850)
    voiced_f2 = f2[act > 0.3]
    lo2, hi2 = (np.percentile(voiced_f2, 10), np.percentile(voiced_f2, 90)) if len(voiced_f2) > 10 else (1000, 2300)
    vowel_open = np.clip((f1 - lo1) / (hi1 - lo1 + 1e-6), 0, 1)
    spread = np.clip((f2 - lo2) / (hi2 - lo2 + 1e-6), 0, 1) * 2 - 1

    # openness: loudness drives the jaw, F1 decides how far
    open_ = act ** 0.7 * (0.35 + 0.65 * vowel_open)
    # fricatives: teeth nearly together, lips spread a bit
    open_ = open_ * (1 - 0.75 * fric)
    spread = spread * act * (1 - fric) + 0.35 * fric

    # lip closures: sharp local energy dip inside speech (p / b / m)
    dip = np.zeros_like(loud)
    k = 6
    for i in range(k, len(loud) - k):
        around = max(loud[i - k:i].max(), loud[i + 1:i + k + 1].max())
        if around > floor + 15 and around - loud[i] > 9:
            dip[i] = 1
    open_ = open_ * (1 - 0.85 * dip)

    open_ = np.clip(open_ * expressiveness, 0, 1)
    # resample 100 Hz -> video fps, shifting a bit earlier: lips move before sound
    t_src = np.arange(len(open_)) / f["rate"]
    if n_frames is None:
        n_frames = int(np.ceil(len(wav) / sr * fps))
    t_dst = np.arange(n_frames) / fps + lead_ms / 1000
    # max-pool within each frame so short vowels are not lost
    o = np.interp(t_dst, t_src, savgol_filter(open_, 5, 2).clip(0, 1))
    o_max = np.array([open_[(t_src >= t - 0.5 / fps) & (t_src < t + 0.5 / fps)].max(initial=0) for t in t_dst])
    o = 0.5 * o + 0.5 * o_max
    s = np.interp(t_dst, t_src, savgol_filter(spread, 9, 2).clip(-1, 1))
    a = np.interp(t_dst, t_src, act)
    if n_frames >= 5:
        o = savgol_filter(o, 5, 2).clip(0, 1)
        s = savgol_filter(s, 5, 2).clip(-1, 1)
    return dict(open=o, spread=s, active=a)
