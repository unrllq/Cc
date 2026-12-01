#!/usr/bin/env python3
"""
LIZIE — сценарий → говорящая 3D-девушка → готовый MP4.

  python3 lizie.py make script.txt -o out.mp4          # полный рендер
  python3 lizie.py make script.txt --stills            # быстрый контакт-лист 8 кадров для проверки
  python3 lizie.py make script.txt --draft             # 540x960 быстрый черновик
  python3 lizie.py setup                               # скачать голос + three.js (1 раз на сессию)

Синтаксис сценария — см. README.md.
"""
import argparse, json, math, os, re, shutil, subprocess, sys, tarfile, time, wave
import numpy as np

KIT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(KIT, 'engine'))
from ru_g2p import g2p  # noqa: E402

CACHE = os.path.expanduser('~/.cache/lizie')
VOICE_URL = 'https://github.com/rhasspy/piper/releases/download/v0.0.2/voice-ru-irinia-medium.tar.gz'
VOICE_ONNX = os.path.join(CACHE, 'voice', 'ru-irinia-medium.onnx')
THREE_DIR = os.path.join(CACHE, 'three')
FPS = 30


def log(*a):
    print('[lizie]', *a, flush=True)


# ───────────────────────── setup ─────────────────────────
def setup():
    os.makedirs(CACHE, exist_ok=True)
    if not os.path.exists(VOICE_ONNX):
        log('скачиваю голос Piper (ru irina, ~58 МБ)…')
        tgz = os.path.join(CACHE, 'voice.tgz')
        subprocess.run(['curl', '-sL', '-m', '300', '-o', tgz, VOICE_URL], check=True)
        os.makedirs(os.path.join(CACHE, 'voice'), exist_ok=True)
        with tarfile.open(tgz) as t:
            t.extractall(os.path.join(CACHE, 'voice'), filter='data')
        os.remove(tgz)
    if not os.path.exists(os.path.join(THREE_DIR, 'build', 'three.module.js')):
        log('скачиваю three.js r160…')
        shutil.rmtree(THREE_DIR, ignore_errors=True)
        subprocess.run(['git', 'clone', '-q', '--depth', '1', '--branch', 'r160', '--filter=blob:none', '--sparse',
                        'https://github.com/mrdoob/three.js', THREE_DIR], check=True)
        subprocess.run(['git', '-C', THREE_DIR, 'sparse-checkout', 'set', 'build', 'examples/jsm/loaders', 'examples/jsm/utils'],
                       check=True)
    if not os.path.exists(os.path.join(THREE_DIR, 'examples', 'jsm', 'postprocessing', 'BokehPass.js')):
        subprocess.run(['git', '-C', THREE_DIR, 'sparse-checkout', 'add', 'examples/jsm/postprocessing', 'examples/jsm/shaders'], check=True)
    # link engine assets so the http server can serve everything from CACHE
    for name, src in (('kit', KIT),):
        dst = os.path.join(CACHE, name)
        if os.path.islink(dst) or os.path.exists(dst):
            if os.path.realpath(dst) == os.path.realpath(src):
                continue
            os.remove(dst) if os.path.islink(dst) else shutil.rmtree(dst)
        os.symlink(src, dst)
    chrome = shutil.which('google-chrome') or shutil.which('chromium') or shutil.which('chromium-browser')
    if not chrome:
        sys.exit('нет Chrome/Chromium для рендера')
    for mod in ('onnxruntime', 'scipy'):
        try:
            __import__(mod)
        except ImportError:
            sys.exit(f'нет python-модуля {mod}: pip install {mod} --break-system-packages')
    if not shutil.which('ffmpeg'):
        sys.exit('нет ffmpeg')
    log('setup ok')


# ───────────────────────── script parsing ─────────────────────────
DEFAULTS = {
    'format': '9:16', 'res': '1080', 'bg': 'purple', 'light': 'neon', 'music': 'beat', 'music_vol': '0.16',
    'bpm': '96', 'subs': 'on', 'accent': '#c6ff3d', 'subs_pos': '0.73', 'subs_words': '3', 'subs_case': 'upper',
    'camera': 'dynamic', 'flash': 'on', 'shake': '1', 'speed': '1.0', 'voice': 'piper', 'ending': 'wink',
    'scene': 'none', 'style': 'dynamic', 'name': '', 'role': '', 'outfit': 'none', 'letterbox': 'off', 'dof': 'on',
    'gestures': 'on', 'spots': '', 'cctv_label': 'CAM',
    'auto_emotions': 'on', 'seed': '7', 'grade': 'on', 'pause': '0.22', 'para_pause': '0.45', 'lead': '0.25', 'tail': '0.8',
}
TAG_RE = re.compile(r'\[([^\]]+)\]')


def parse_script(src):
    opts = dict(DEFAULTS)
    body = []
    for raw in src.splitlines():
        line = raw.rstrip()
        if line.strip().startswith('#'):
            continue
        m = re.match(r'^\s*@([\w-]+)\s*[:=]\s*(.*)$', line)
        if m:
            opts[m.group(1).lower().replace('-', '_')] = m.group(2).strip()
            continue
        body.append(line)
    text = '\n'.join(body).strip()
    paragraphs = [p.strip() for p in re.split(r'\n\s*\n', text) if p.strip()]
    sentences = []
    for pi, p in enumerate(paragraphs):
        p = re.sub(r'\s*\n\s*', ' ', p)
        # split on sentence end, keep tags glued to following text
        parts = re.findall(r'.+?(?:[.!?…]+(?=\s|$|\[)|$)', p)
        parts = [x.strip() for x in parts if x.strip()]
        # merge orphan tag-only parts into next
        merged, carry = [], ''
        for x in parts:
            if not TAG_RE.sub('', x).strip():
                carry += ' ' + x
                continue
            merged.append((carry + ' ' + x).strip())
            carry = ''
        if carry and merged:
            merged[-1] += ' ' + carry
        for k, x in enumerate(merged):
            sentences.append({'raw': x, 'para_end': k == len(merged) - 1 and pi < len(paragraphs) - 1})
    for s in sentences:
        toks = []
        pending = []
        for m in re.finditer(r'\[[^\]]+\]|[^\s\[]+', s['raw']):
            tok = m.group(0)
            if tok.startswith('['):
                pending.append(tok[1:-1].strip())
            else:
                toks.append({'w': tok, 'tags': pending})
                pending = []
        if pending:
            if toks:
                toks[-1].setdefault('post', []).extend(pending)
            else:
                toks.append({'w': '', 'tags': pending})
        s['tokens'] = toks
        s['text'] = ' '.join(t['w'] for t in toks if t['w']).replace('+', '')
        s['tts'] = ' '.join(t['w'] for t in toks if t['w'])
    return opts, sentences


# ───────────────────────── audio ─────────────────────────
def read_wav(path):
    with wave.open(path) as w:
        a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
        if w.getnchannels() > 1:
            a = a.reshape(-1, w.getnchannels()).mean(1)
        return a, w.getframerate()


def write_wav(path, a, sr):
    a = np.clip(a, -1, 1)
    with wave.open(path, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes((a * 32767).astype(np.int16).tobytes())


class Piper:
    def __init__(self, seed=7):
        import onnxruntime as ort
        self.cfg = json.load(open(VOICE_ONNX + '.json'))
        self.ids = self.cfg['phoneme_id_map']
        self.sr = self.cfg['audio']['sample_rate']
        so = ort.SessionOptions()
        so.log_severity_level = 3
        self.sess = ort.InferenceSession(VOICE_ONNX, so, providers=['CPUExecutionProvider'])
        np.random.seed(seed)

    def __call__(self, text, length=1.0, noise=.6, noise_w=.8):
        ph, words = g2p(text)
        I = self.ids
        seq = list(I['^']) + list(I['_'])
        for p in ph:
            if p in I:
                seq += I[p] + I['_']
        seq += I['$']
        x = np.array([seq], dtype=np.int64)
        a = self.sess.run(None, {'input': x, 'input_lengths': np.array([x.shape[1]], dtype=np.int64),
                                 'scales': np.array([noise, length, noise_w], dtype=np.float32)})[0].squeeze()
        return a.astype(np.float32), ph, words


def trim(a, sr, thr=0.02):
    env = np.abs(a)
    idx = np.where(env > thr * max(1e-6, env.max()))[0]
    if not len(idx):
        return a, 0
    s = max(0, idx[0] - int(.02 * sr))
    e = min(len(a), idx[-1] + int(.05 * sr))
    return a[s:e], s


def word_weights(tokens):
    """phoneme-length weights per token (+ pause weight for trailing punctuation)"""
    ws = []
    for t in tokens:
        w = t['w']
        if not w:
            ws.append(0.0)
            continue
        _, wl = g2p(w)
        n = sum(len(p) for _, p in wl) or 1
        pw = 0
        if re.search(r'[,;:—–-]$', w):
            pw = 4
        elif re.search(r'[.!?…]$', w):
            pw = 3
        ws.append(n + 1.0 + pw * 0.0)  # punctuation pause is mostly *after* word; handled by gap weights
        t['_gap'] = pw
    return ws


def time_words(tokens, t0, t1):
    ws = word_weights(tokens)
    gaps = [t.get('_gap', 0) for t in tokens]
    total = sum(ws) + sum(gaps) or 1
    t = t0
    for tok, w, g in zip(tokens, ws, gaps):
        d = (t1 - t0) * w / total
        tok['t0'], tok['t1'] = t, t + d
        t += d + (t1 - t0) * g / total


def synth_all(opts, sentences, workdir):
    speed = float(opts['speed'])
    pause = float(opts['pause'])
    para = float(opts['para_pause'])
    if opts['voice'] != 'piper':
        return own_audio(opts, sentences, workdir)
    tts = Piper(int(opts['seed']))
    sr = tts.sr
    chunks, t = [], 0.0
    for i, s in enumerate(sentences):
        if not s['tts'].strip():
            continue
        a, ph, _ = tts(s['tts'], length=1.0 / speed)
        a, _ = trim(a, sr)
        s['ph'] = ph
        s['t0'], s['t1'] = t, t + len(a) / sr
        time_words(s['tokens'], s['t0'], s['t1'])
        chunks.append(a)
        gap = para if s['para_end'] else pause
        if re.search(r'[?!]$', s['text']):
            gap += .05
        chunks.append(np.zeros(int(gap * sr), np.float32))
        t += len(a) / sr + gap
        log(f'  голос {i + 1}/{len(sentences)}: {s["text"][:60]}')
    audio = np.concatenate(chunks[:-1]) if chunks else np.zeros(sr, np.float32)
    audio = audio / max(1e-6, np.abs(audio).max()) * .92
    path = os.path.join(workdir, 'voice.wav')
    write_wav(path, audio, sr)
    return path, audio, sr


def own_audio(opts, sentences, workdir):
    src = os.path.expanduser(opts['voice'].replace('file:', '').replace('wav:', '').strip())
    path = os.path.join(workdir, 'voice.wav')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', src, '-ac', '1', '-ar', '22050', path], check=True)
    a, sr = read_wav(path)
    # voiced timeline mapping
    hop = int(sr * .01)
    env = np.array([np.sqrt((a[i:i + hop] ** 2).mean()) for i in range(0, len(a), hop)])
    voiced = env > max(env.max() * .06, np.percentile(env, 20) * 1.5)
    # smooth tiny gaps
    for i in range(1, len(voiced) - 1):
        if not voiced[i] and voiced[i - 1] and voiced[i + 1]:
            voiced[i] = True
    vt = np.cumsum(voiced) * .01  # voiced seconds up to frame
    total_voiced = vt[-1] or 1
    allw = []
    for s in sentences:
        ws = word_weights(s['tokens'])
        allw.append(ws)
    tot = sum(sum(w) for w in allw) or 1
    acc = 0.0

    def v2t(v):
        k = int(np.searchsorted(vt, v))
        return min(k, len(vt) - 1) * .01

    for s, ws in zip(sentences, allw):
        for tok, w in zip(s['tokens'], ws):
            tok['t0'] = v2t(acc / tot * total_voiced)
            acc += w
            tok['t1'] = v2t(acc / tot * total_voiced)
        s['t0'] = s['tokens'][0]['t0'] if s['tokens'] else 0
        s['t1'] = s['tokens'][-1]['t1'] if s['tokens'] else 0
    return path, a, sr


# ───────────────────────── lipsync ─────────────────────────
def lipsync(audio, sr, n_frames, lead):
    N = 1024
    win = np.hanning(N)
    hz = sr / N
    raw = []
    for f in range(n_frames):
        t = f / FPS - lead
        c = int(round(t * sr)) - N // 2
        seg = np.zeros(N, np.float32)
        a0, a1 = max(0, c), min(len(audio), c + N)
        if a1 > a0:
            seg[a0 - c:a1 - c] = audio[a0:a1]
        rms = float(np.sqrt((seg ** 2).mean()))
        sp = np.abs(np.fft.rfft(seg * win))

        def band(lo, hi):
            i0, i1 = int(lo / hz), min(len(sp), int(hi / hz))
            return float(sp[i0:i1].mean()) if i1 > i0 else 0.0
        raw.append((rms, band(150, 900), band(900, 2600), band(3500, min(9000, sr / 2 - 1))))
    rr = np.array([r[0] for r in raw])
    sp_ = np.sort(rr[rr > 1e-5]) if (rr > 1e-5).any() else np.array([1e-3])
    peak = sp_[int(len(sp_) * .95)] if len(sp_) else 1e-3
    floor = max(sp_[int(len(sp_) * .1)], peak * .04)
    out = []
    for rms, lo, mi, hi in raw:
        lvl = np.clip((rms - floor) / max(1e-6, peak * .8 - floor), 0, 1)
        tot = lo + mi + hi + 1e-6
        rnd = np.clip((lo / tot - .5) * 3.2, 0, 1) * min(1, lvl * 2)
        spr = np.clip((mi / tot - .28) * 2.6, 0, 1) * min(1, lvl * 2.5)
        sib = np.clip((hi / tot - .16) * 3.5, 0, 1) * min(1, rms / peak * 3)
        out.append({'jaw': lvl * .95, 'm0': lvl * .6, 'm1': 0, 'm2': 0, 'm3': rnd * .85 * min(1, lvl * 2 + .25),
                    'm4': rnd * .45, 'm5': spr * .85, 'm6': sib * .55, 'm7': sib * .45 + spr * .2 + lvl * .15, 'lvl': float(lvl)})
    # smoothing (attack/release)
    keys = ['jaw', 'm0', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7']
    S = {k: 0.0 for k in keys}
    res = []
    for o in out:
        for k in keys:
            a = .5 if o[k] > S[k] else .28
            a = 1 - (1 - a) ** (60 / FPS)
            S[k] += (o[k] - S[k]) * a
        d = {k: round(S[k], 4) for k in keys}
        d['lvl'] = round(o['lvl'], 3)
        res.append(d)
    return res


# ───────────────────────── emotions ─────────────────────────
EMO = {
    'smirk': {'m': {'m66': .55, 'm67': .18, 'm10': .3}, 'tilt': -.05},
    'smile': {'m': {'m66': .72, 'm67': .72, 'm8': .2, 'm9': .2}},
    'grin': {'m': {'m66': .95, 'm67': .95, 'm28': .3, 'm29': .3}},
    'wink': {'m': {'m16': 1, 'm66': .35}, 'dur': .35},
    'wink-r': {'m': {'m17': 1, 'm67': .35}, 'dur': .35},
    'blink': {'m': {'m16': 1, 'm17': 1}, 'dur': .2},
    'brows': {'m': {'m8': .8, 'm9': .8, 'm10': .6, 'm11': .6}, 'tilt': -.05},
    'surprise': {'m': {'m8': .9, 'm9': .9, 'm10': .7, 'm11': .7, 'm26': .5, 'm27': .5}, 'jaw': .25, 'lean': -.04},
    'shock': {'m': {'m8': 1, 'm9': 1, 'm10': .9, 'm11': .9, 'm26': .8, 'm27': .8}, 'jaw': .55, 'lean': -.06},
    'skeptic': {'m': {'m11': .75, 'm12': .35, 'm70': .35, 'm71': .2, 'm67': .25}, 'tilt': .07},
    'frown': {'m': {'m12': .8, 'm13': .8, 'm70': .6, 'm71': .6}, 'nod': 2},
    'angry': {'m': {'m12': 1, 'm13': 1, 'm70': .45, 'm71': .45, 'm72': .3, 'm73': .3, 'm28': .35, 'm29': .35}, 'nod': 2.2, 'lean': .05},
    'sad': {'m': {'m8': .75, 'm9': .75, 'm70': .5, 'm71': .5}, 'tilt': .06, 'lean': .03},
    'eyeroll': {'m': {'m8': .45, 'm9': .45, 'm70': .25, 'm71': .25}, 'eyeroll': 1, 'tilt': .09},
    'squint': {'m': {'m28': .6, 'm29': .6, 'm12': .3, 'm13': .3}, 'lean': .04},
    'kiss': {'m': {'m3': .9, 'm4': .6, 'm8': .2, 'm9': .2}, 'tilt': -.06},
    'flirt': {'m': {'m66': .5, 'm67': .3, 'm28': .3, 'm29': .3, 'm10': .3}, 'tilt': -.08},
    'nod': {'m': {}, 'nod': 2.6},
    'neutral': {'m': {}},
}
EMO_ALIASES = {'ухмылка': 'smirk', 'улыбка': 'smile', 'подмиг': 'wink', 'брови': 'brows', 'удивление': 'surprise', 'шок': 'shock',
               'скепсис': 'skeptic', 'хмурая': 'frown', 'злая': 'angry', 'грусть': 'sad', 'глаза': 'eyeroll', 'прищур': 'squint',
               'поцелуй': 'kiss', 'флирт': 'flirt', 'кивок': 'nod', 'surprised': 'surprise', 'happy': 'smile', 'mad': 'angry'}
CAMS = ['xclose', 'close', 'face', 'medium', 'wide', 'orbit', 'low', 'high', 'dutch', 'crash', 'push', 'pull', 'whip', 'pullout', 'profile',
        'est', 'cctv', 'broll', 'ia', 'ib', 'vertigo', 'top', 'interview']
FX = ['flash', 'glitch', 'zoom', 'shake', 'bw', 'rgb', 'strobe']


def parse_tag(tag):
    """'smirk:2' -> ('emo','smirk',2.0); 'cam:crash' -> ('cam','crash',None); 'glitch' -> ('fx','glitch',None)"""
    t = tag.strip().lower()
    dur = None
    m = re.match(r'^(cam|fx|spot|room)\s*:\s*([\w-]+)(?::([\d.]+))?$', t)
    if m:
        k = 'spot' if m.group(1) in ('spot', 'room') else m.group(1)
        return k, m.group(2), float(m.group(3)) if m.group(3) else None
    m = re.match(r'^([\w\-а-яё]+)(?::([\d.]+))?$', t)
    if not m:
        return None, t, None
    name = EMO_ALIASES.get(m.group(1), m.group(1))
    dur = float(m.group(2)) if m.group(2) else None
    if name in EMO:
        return 'emo', name, dur
    if name in CAMS:
        return 'cam', name, dur
    if name in FX:
        return 'fx', name, dur
    if name == 'pause':
        return 'pause', name, dur or .5
    return None, name, dur


def build_events(opts, sentences):
    ev = []

    def add(t0, t1, name, scale=1.0):
        e = EMO[name]
        ev.append({'t0': t0, 't1': t1, 'm': {k: v * scale for k, v in e['m'].items()}, 'tilt': e.get('tilt', 0) * scale,
                   'eyeroll': e.get('eyeroll', 0), 'nod': e.get('nod', 1), 'lean': e.get('lean', 0) * scale, 'jaw': e.get('jaw', 0) * scale})
    auto = opts['auto_emotions'] == 'on'
    for si, s in enumerate(sentences):
        toks = [t for t in s['tokens'] if 't0' in t]
        explicit = False
        for ti, tok in enumerate(toks):
            for tg in tok.get('tags', []) + tok.get('post', []):
                kind, name, dur = parse_tag(tg)
                if kind != 'emo':
                    continue
                explicit = True
                t0 = tok['t0'] if tg in tok.get('tags', []) else tok['t1']
                d = dur or EMO[name].get('dur') or max(1.2, min(2.6, s['t1'] - t0 + .3))
                add(t0 - .05, t0 + d, name)
        if not auto or explicit or not toks:
            continue
        txt = s['text'].lower()
        if si == 0:
            add(s['t0'], s['t1'] + .2, 'smirk', .6)
        if txt.endswith('?'):
            add(s['t0'], s['t1'] + .25, 'brows', .85)
        elif txt.endswith('!'):
            add(s['t0'], s['t1'] + .2, 'smirk', .8)
            ev[-1]['nod'] = 1.7
        for tok in toks:
            w = re.sub(r'[^а-яёa-z]', '', tok['w'].lower().replace('+', ''))
            if w in ('нет', 'никогда', 'ноль', 'нифига', 'нихуя', 'no', 'nope'):
                add(tok['t0'] - .05, tok['t1'] + .35, 'frown', .9)
            elif w in ('да', 'конечно', 'именно', 'yes'):
                add(tok['t0'] - .05, tok['t1'] + .3, 'nod', 1)
            elif w in ('вау', 'ого', 'офигеть', 'охуеть', 'серьёзно', 'серьезно', 'wow'):
                add(tok['t0'] - .05, tok['t1'] + .5, 'surprise', .9)
        if si == len(sentences) - 1:
            add(s['t0'], s['t1'] + .7, 'smile', .9)
    if sentences and opts['ending'] in ('wink', 'wink-r'):
        last = sentences[-1]
        add(last['t1'] + .05, last['t1'] + .35, opts['ending'])
    return ev


# ───────────────────────── camera ─────────────────────────
SHOT = {  # framing kept at shoulders-up on purpose (side angles + wide = lingerie exposure); a -> b ; d = distance in eye-distances, yaw deg, py camera height, ty target height, roll deg
    'xclose': ({'d': 7, 'yaw': 14, 'py': .2, 'ty': -.55, 'roll': -3}, {'d': 5.8, 'yaw': 8, 'py': .15, 'ty': -.5, 'roll': -1}),
    'close': ({'d': 8, 'yaw': 16, 'py': -.2, 'ty': -.6, 'roll': 2}, {'d': 6.8, 'yaw': 22, 'py': -.25, 'ty': -.58, 'roll': 3}),
    'face': ({'d': 10.5, 'yaw': -12, 'py': .25, 'ty': -.85, 'roll': 0}, {'d': 9.2, 'yaw': -6, 'py': .2, 'ty': -.8, 'roll': 0}),
    'medium': ({'d': 12, 'yaw': 12, 'py': .45, 'ty': -.9, 'roll': -1}, {'d': 11, 'yaw': 6, 'py': .4, 'ty': -.88, 'roll': 0}),
    'wide': ({'d': 15, 'yaw': -16, 'py': .7, 'ty': -1.0, 'roll': 0}, {'d': 11, 'yaw': -6, 'py': .4, 'ty': -.85, 'roll': 1}),
    'orbit': ({'d': 14, 'yaw': 30, 'py': .9, 'ty': -1.0, 'roll': -2}, {'d': 10.5, 'yaw': -6, 'py': .35, 'ty': -.85, 'roll': 0}),
    'low': ({'d': 11, 'yaw': 26, 'py': -.75, 'ty': -.85, 'roll': -6}, {'d': 10, 'yaw': 20, 'py': -.65, 'ty': -.8, 'roll': -6}),
    'high': ({'d': 12, 'yaw': -10, 'py': 1.6, 'ty': -.9, 'roll': 2}, {'d': 10.5, 'yaw': -4, 'py': 1.3, 'ty': -.85, 'roll': 1}),
    'dutch': ({'d': 11, 'yaw': -20, 'py': .6, 'ty': -.75, 'roll': 9}, {'d': 12.5, 'yaw': -24, 'py': .7, 'ty': -.8, 'roll': 10}),
    'crash': ({'d': 10, 'yaw': 0, 'py': .1, 'ty': -.5, 'roll': 0}, {'d': 5.3, 'yaw': 0, 'py': .05, 'ty': -.42, 'roll': 0}),
    'push': ({'d': 9.5, 'yaw': -10, 'py': .15, 'ty': -.6, 'roll': 0}, {'d': 5.4, 'yaw': 0, 'py': .1, 'ty': -.45, 'roll': -1}),
    'pull': ({'d': 6, 'yaw': 16, 'py': .2, 'ty': -.55, 'roll': 2}, {'d': 9, 'yaw': 4, 'py': .2, 'ty': -.65, 'roll': 0}),
    'whip': ({'d': 10, 'yaw': -40, 'py': .3, 'ty': -.75, 'roll': -4}, {'d': 9.5, 'yaw': 10, 'py': .25, 'ty': -.75, 'roll': 2}),
    'profile': ({'d': 8, 'yaw': 55, 'py': .2, 'ty': -.5, 'roll': 0}, {'d': 7.5, 'yaw': 48, 'py': .15, 'ty': -.5, 'roll': 0}),
    'pullout': ({'d': 9, 'yaw': 0, 'py': .2, 'ty': -.8, 'roll': 0}, {'d': 15, 'yaw': -16, 'py': .8, 'ty': -1.0, 'roll': -3}),
}
EASE = {'crash': 'out', 'whip': 'out'}
DYN_CYCLE = ['xclose', 'wide', 'close', 'orbit', 'push', 'low', 'face', 'dutch', 'xclose', 'medium', 'high', 'close', 'push', 'whip']
CALM_CYCLE = ['face', 'push', 'close', 'face', 'medium', 'push']


def build_shots(opts, sentences, total_t, lead):
    rnd = np.random.default_rng(int(opts['seed']))
    mode = opts['camera']
    if mode == 'static':
        return [{'t0': 0, 't1': 1e9, 'name': 'push', 'a': {**SHOT['face'][0]}, 'b': {**SHOT['face'][1], 'd': 8}, 'ease': 'io', 'dur': total_t}]
    cycle = DYN_CYCLE if mode == 'dynamic' else CALM_CYCLE
    maxlen = 3.4 if mode == 'dynamic' else 6.5
    cuts = []  # (time, forced_name or None)
    for si, s in enumerate(sentences):
        if 't0' not in s:
            continue
        cuts.append((s['t0'] - .06, None))
        if s['t1'] - s['t0'] > maxlen and mode == 'dynamic':
            # split long sentence at a comma near the middle, else at middle word
            toks = [t for t in s['tokens'] if 't0' in t]
            mid = (s['t0'] + s['t1']) / 2
            best = min(toks, key=lambda t: abs(t['t1'] - mid) - (0.6 if re.search(r'[,—:]$', t['w']) else 0))
            if best['t1'] < s['t1'] - .6:
                cuts.append((best['t1'] + .02, None))
        for tok in s['tokens']:
            for tg in tok.get('tags', []) + tok.get('post', []):
                kind, name, dur = parse_tag(tg)
                if kind == 'cam' and 't0' in tok:
                    at = tok['t0'] - .04 if tg in tok.get('tags', []) else tok['t1']
                    cuts = [c for c in cuts if abs(c[0] - at) > .35 or c[1]]
                    cuts.append((at, name))
    cuts.sort(key=lambda c: c[0])
    if cuts and cuts[0][0] < .3:
        cuts[0] = (-lead - .1, cuts[0][1])
    else:
        cuts.insert(0, (-lead - .1, None))
    # drop cuts that are too close (keep forced ones)
    clean = []
    for c in cuts:
        if clean and c[0] - clean[-1][0] < .45:
            if c[1] and not clean[-1][1]:
                clean[-1] = (clean[-1][0], c[1])
            continue
        clean.append(c)
    cuts = clean
    shots = []
    ci = int(rnd.integers(0, 3))
    last = None
    for k, (t0, forced) in enumerate(cuts):
        t1 = cuts[k + 1][0] if k + 1 < len(cuts) else 1e9
        if forced:
            name = forced
        elif k == len(cuts) - 1 and mode == 'dynamic' and len(cuts) > 2:
            name = 'pullout'
        else:
            name = cycle[ci % len(cycle)]
            ci += 1
            if name == last:
                name = cycle[ci % len(cycle)]
                ci += 1
        last = name
        a, b = (dict(x) for x in SHOT[name])
        flip = -1 if rnd.random() < .5 and name not in ('crash', 'push', 'pullout') else 1
        jit = rnd.uniform(-5, 5)
        for d in (a, b):
            d['yaw'] = d['yaw'] * flip + jit
            d['roll'] *= flip
        dur = (t1 - t0) if t1 < 1e8 else 4.5
        if name == 'crash':
            dur = .28
        shots.append({'t0': t0 + lead, 't1': t1 + lead, 'name': name, 'a': a, 'b': b, 'ease': EASE.get(name, 'io'), 'dur': max(.2, dur)})
    if mode == 'calm':
        for s in shots:
            s['a']['roll'] *= .3
            s['b']['roll'] *= .3
    return shots


def ease(x, kind):
    x = min(1, max(0, x))
    if kind == 'out':
        return 1 - (1 - x) ** 3
    return 4 * x ** 3 if x < .5 else 1 - (-2 * x + 2) ** 3 / 2


def ss(x):
    x = min(1, max(0, x))
    return x * x * (3 - 2 * x)


# ───────────────────────── plan ─────────────────────────

# ───────────────────────── scene (location) shots ─────────────────────────
# d: camera distance (m), yaw: deg from her facing, h: camera height (m above floor), ty: target offset from eyes (m), fov, roll
SC_SHOT = {
    'est':     {'fixed': 'est', 'a': {'push': 0, 'fov': 56}, 'b': {'push': .2, 'fov': 52}, 'dof': 0, 'tripod': 1},
    'cctv':    {'fixed': 'cctv', 'a': {'push': 0, 'fov': 80}, 'b': {'push': .04, 'fov': 78}, 'dof': 0, 'tripod': 1},
    'broll':   {'fixed': 'broll', 'a': {'push': 0, 'fov': 46}, 'b': {'push': .18, 'fov': 42}, 'dof': 0},
    'top':     {'fixed': 'top', 'a': {'push': 0, 'fov': 62}, 'b': {'push': .12, 'fov': 58}, 'dof': 0, 'tripod': 1},
    'wide':    {'a': {'d': 3.6, 'yaw': -26, 'h': 1.55, 'ty': -.55, 'fov': 46, 'roll': 0}, 'b': {'d': 3.0, 'yaw': -12, 'h': 1.5, 'ty': -.5, 'fov': 44, 'roll': 0}, 'dof': .2},
    'medium':  {'a': {'d': 2.1, 'yaw': 16, 'h': 1.5, 'ty': -.3, 'fov': 36, 'roll': 0}, 'b': {'d': 1.85, 'yaw': 10, 'h': 1.5, 'ty': -.28, 'fov': 35, 'roll': 0}, 'dof': .6},
    'ia':      {'a': {'d': 1.75, 'yaw': 20, 'h': 1.52, 'ty': -.13, 'fov': 29, 'roll': 0}, 'b': {'d': 1.68, 'yaw': 18, 'h': 1.52, 'ty': -.12, 'fov': 28, 'roll': 0}, 'dof': 1, 'tripod': 1, 'noflip': 1},
    'ib':      {'a': {'d': 1.45, 'yaw': -52, 'h': 1.56, 'ty': -.08, 'fov': 26, 'roll': 0}, 'b': {'d': 1.4, 'yaw': -49, 'h': 1.56, 'ty': -.08, 'fov': 25, 'roll': 0}, 'dof': 1, 'tripod': 1, 'noflip': 1},
    'close':   {'a': {'d': 1.0, 'yaw': 12, 'h': 1.58, 'ty': -.06, 'fov': 30, 'roll': 0}, 'b': {'d': .88, 'yaw': 8, 'h': 1.58, 'ty': -.05, 'fov': 30, 'roll': 0}, 'dof': 1},
    'xclose':  {'a': {'d': .6, 'yaw': 6, 'h': 1.6, 'ty': -.03, 'fov': 28, 'roll': -1}, 'b': {'d': .52, 'yaw': 3, 'h': 1.6, 'ty': -.03, 'fov': 28, 'roll': 0}, 'dof': 1, 'tripod': 1},
    'orbit':   {'a': {'d': 2.1, 'yaw': 62, 'h': 1.42, 'ty': -.32, 'fov': 38, 'roll': 0}, 'b': {'d': 1.9, 'yaw': -38, 'h': 1.62, 'ty': -.25, 'fov': 38, 'roll': 0}, 'dof': .5},
    'push':    {'a': {'d': 2.9, 'yaw': -10, 'h': 1.48, 'ty': -.42, 'fov': 34, 'roll': 0}, 'b': {'d': 1.0, 'yaw': 0, 'h': 1.58, 'ty': -.06, 'fov': 32, 'roll': 0}, 'dof': .7},
    'pull':    {'a': {'d': .9, 'yaw': 8, 'h': 1.58, 'ty': -.06, 'fov': 32, 'roll': 0}, 'b': {'d': 3.0, 'yaw': 22, 'h': 1.7, 'ty': -.45, 'fov': 36, 'roll': -2}, 'dof': .5},
    'crash':   {'a': {'d': 1.9, 'yaw': 0, 'h': 1.56, 'ty': -.12, 'fov': 42, 'roll': 0}, 'b': {'d': 1.9, 'yaw': 0, 'h': 1.57, 'ty': -.05, 'fov': 15, 'roll': 0}, 'dof': .8, 'ease': 'out', 'dur': .28},
    'vertigo': {'a': {'d': .95, 'yaw': 4, 'h': 1.57, 'ty': -.08, 'fov': 40, 'roll': 0}, 'b': {'d': 2.7, 'yaw': 4, 'h': 1.57, 'ty': -.08, 'fov': 40, 'roll': 0}, 'dof': .6, 'vert': 1},
    'low':     {'a': {'d': 1.7, 'yaw': 26, 'h': .55, 'ty': -.25, 'fov': 40, 'roll': -4}, 'b': {'d': 1.5, 'yaw': 20, 'h': .6, 'ty': -.2, 'fov': 40, 'roll': -5}, 'dof': .4},
    'dutch':   {'a': {'d': 1.5, 'yaw': -30, 'h': 1.5, 'ty': -.15, 'fov': 32, 'roll': 11}, 'b': {'d': 1.65, 'yaw': -36, 'h': 1.52, 'ty': -.16, 'fov': 32, 'roll': 13}, 'dof': .6},
}
SC_ALIAS = {'face': 'close', 'interview': 'ia', 'pullout': 'pull', 'whip': 'orbit', 'high': 'top', 'profile': 'ib'}
STYLE_CYCLE = {
    'dynamic': ['push', 'close', 'ia', 'orbit', 'xclose', 'crash', 'ib', 'cctv', 'vertigo', 'low', 'close', 'dutch', 'top', 'broll', 'medium', 'orbit'],
    'interview': ['ia', 'ib', 'ia', 'close', 'ib', 'broll', 'ia', 'xclose', 'ib', 'medium'],
    'vlog': ['medium', 'close', 'push', 'wide', 'xclose', 'orbit', 'low', 'close'],
    'cinema': ['wide', 'push', 'orbit', 'close', 'vertigo', 'broll', 'low', 'est', 'xclose'],
}
OPENERS = {'dynamic': ['est', 'cctv', 'wide', 'est'], 'interview': ['est', 'wide'], 'vlog': ['wide', 'medium'], 'cinema': ['est', 'wide', 'broll']}


def load_scene(name):
    d = os.path.join(KIT, 'scenes', name)
    if not os.path.isdir(d):
        sys.exit(f'нет локации scenes/{name}')
    sc = json.load(open(os.path.join(d, 'scene.json')))
    return sc


def build_scene_shots(opts, sentences, dur, lead, sc):
    rnd = np.random.default_rng(int(opts['seed']))
    style = opts['style'] if opts['style'] in STYLE_CYCLE else 'dynamic'
    names = [s['name'] for s in sc['spots']]
    allowed = [i for i, nm in enumerate(names) if not opts['spots'] or nm in [x.strip() for x in opts['spots'].split(',')]] or list(range(len(names)))
    maxlen = {'dynamic': 3.1, 'interview': 5.5, 'vlog': 3.6, 'cinema': 4.2}[style]
    block = {'dynamic': 3, 'interview': 99, 'vlog': 4, 'cinema': 3}[style]
    cuts = []  # (t, forced_cam, forced_spot, para_start)
    for si, s in enumerate(sentences):
        if 't0' not in s:
            continue
        para = si == 0 or sentences[si - 1].get('para_end')
        cuts.append([s['t0'] - .06, None, None, para])
        if s['t1'] - s['t0'] > maxlen:
            toks = [t for t in s['tokens'] if 't0' in t]
            nparts = int((s['t1'] - s['t0']) // maxlen)
            for k in range(1, nparts + 1):
                at = s['t0'] + (s['t1'] - s['t0']) * k / (nparts + 1)
                best = min(toks, key=lambda t: abs(t['t1'] - at) - (0.5 if re.search(r'[,—:]$', t['w']) else 0))
                if s['t0'] + .8 < best['t1'] < s['t1'] - .7:
                    cuts.append([best['t1'] + .02, None, None, False])
        for tok in s['tokens']:
            for tg in tok.get('tags', []) + tok.get('post', []):
                kind, nm, _ = parse_tag(tg)
                if kind in ('cam', 'spot') and 't0' in tok:
                    at = tok['t0'] - .04 if tg in tok.get('tags', []) else tok['t1']
                    hit = next((c for c in cuts if abs(c[0] - at) < .45), None)
                    if not hit:
                        hit = [at, None, None, False]
                        cuts.append(hit)
                    if kind == 'cam':
                        hit[1] = SC_ALIAS.get(nm, nm)
                    else:
                        if nm in names:
                            hit[2] = names.index(nm)
    cuts.sort(key=lambda c: c[0])
    cuts[0][0] = -lead - .1
    clean = []
    for c in cuts:
        if clean and c[0] - clean[-1][0] < .45:
            clean[-1][1] = clean[-1][1] or c[1]
            clean[-1][2] = clean[-1][2] if clean[-1][2] is not None else c[2]
            continue
        clean.append(c)
    cuts = clean
    cyc = STYLE_CYCLE[style]
    ci = int(rnd.integers(0, len(cyc)))
    order = list(allowed)
    rnd.shuffle(order)
    spot = order[0]
    oi = 0
    since = 0
    shots = []
    last = None
    for k, (t0, fcam, fspot, para) in enumerate(cuts):
        t1 = cuts[k + 1][0] if k + 1 < len(cuts) else 1e9
        changed = k == 0
        if fspot is not None and fspot != spot:
            spot, changed = fspot, True
        elif k > 0 and fspot is None and ((style == 'interview' and para) or (style != 'interview' and since >= block)) and len(order) > 1:
            oi += 1
            spot = order[oi % len(order)]
            changed = True
        since = 0 if changed else since + 1
        if fcam:
            kind = fcam
        elif k == len(cuts) - 1 and len(cuts) > 2 and style != 'interview':
            kind = 'pull'
        elif changed:
            ops = OPENERS[style]
            kind = ops[int(rnd.integers(0, len(ops)))]
        else:
            kind = cyc[ci % len(cyc)]
            ci += 1
            if kind == last or (kind in ('top', 'cctv', 'broll') and last in ('top', 'cctv', 'broll')):
                kind = cyc[ci % len(cyc)]
                ci += 1
        if kind not in SC_SHOT:
            kind = 'medium'
        sp = sc['spots'][spot]
        if kind == 'broll' and not sp.get('broll'):
            kind = 'wide'
        last = kind
        D = SC_SHOT[kind]
        a, b = dict(D['a']), dict(D['b'])
        flip = 1
        if 'fixed' not in D and not D.get('noflip') and rnd.random() < .5:
            flip = -1
        if 'yaw' in a:
            jit = rnd.uniform(-4, 4)
            for x in (a, b):
                x['yaw'] = x['yaw'] * flip + jit
                x['roll'] = x['roll'] * flip
        pi = 0
        if D.get('fixed') in ('est', 'broll'):
            lst = sp.get(D['fixed']) or []
            pi = int(rnd.integers(0, max(1, len(lst))))
        span = (t1 - t0) if t1 < 1e8 else 4.0
        shots.append({'t0': t0 + lead, 't1': t1 + lead, 'name': kind, 'spot': spot, 'a': a, 'b': b, 'pi': pi,
                      'ease': D.get('ease', 'io'), 'dur': max(.2, D.get('dur', span)), 'dof': D.get('dof', .5), 'tripod': D.get('tripod', 0),
                      'vert': D.get('vert', 0), 'fixed': D.get('fixed')})
    return shots


def build_gestures(opts, sentences, lips, lead):
    if opts['gestures'] != 'on':
        return []
    rnd = np.random.default_rng(int(opts['seed']) + 3)
    ev, last, side = [], -9, 0
    for s in sentences:
        excl = s['text'].endswith('!')
        for tok in s['tokens']:
            if 't0' not in tok or not tok.get('w'):
                continue
            f = int((tok['t0'] + lead) * FPS)
            lv = max((lips[j]['lvl'] for j in range(f, min(len(lips), f + 8))), default=0)
            if lv > .5 and tok['t0'] - last > 1.0:
                d = float(rnd.uniform(.8, 1.4))
                amp = float(rnd.uniform(.55, 1.0))
                both = excl and rnd.random() < .5
                ev.append({'t0': tok['t0'] - .12, 't1': tok['t0'] + d, 'side': 2 if both else side, 'amp': amp,
                           'turn': float(rnd.uniform(-1, 1))})
                side = 1 - side
                last = tok['t0']
    return ev


def build_plan(opts, sentences, audio, sr, workdir, draft=False):
    lead, tail = float(opts['lead']), float(opts['tail'])
    dur = len(audio) / sr
    n = int(math.ceil((dur + lead + tail) * FPS))
    lips = lipsync(audio, sr, n, lead)
    events = build_events(opts, sentences)
    scene = None if opts['scene'] in ('none', '', 'off') else load_scene(opts['scene'])
    shots = build_scene_shots(opts, sentences, dur, lead, scene) if scene else build_shots(opts, sentences, dur, lead)
    gest = build_gestures(opts, sentences, lips, lead) if scene else []
    lt_t0 = None
    if scene and opts['name']:
        first = next((s for s in shots if s['name'] in ('ia', 'ib', 'medium', 'close', 'push') and s['t0'] >= .4), None)
        lt_t0 = (first['t0'] + .35) if first else 1.0
    spans = [(s['t0'], s['t1']) for s in sentences if 't0' in s]
    # fx tags
    fx = []
    for s in sentences:
        for tok in s['tokens']:
            for tg in tok.get('tags', []) + tok.get('post', []):
                kind, name, d = parse_tag(tg)
                if kind == 'fx' and 't0' in tok:
                    at = tok['t0'] if tg in tok.get('tags', []) else tok['t1']
                    fx.append({'t': at + lead, 'name': name, 'dur': d or {'flash': .12, 'glitch': .35, 'zoom': .45, 'shake': .6,
                                                                           'bw': 1.2, 'rgb': .5, 'strobe': .6}[name]})
    if opts['flash'] == 'on':
        for sh in shots[1:]:
            if sh['t0'] > .2:
                fx.append({'t': sh['t0'], 'name': 'flash', 'dur': .1, 'soft': True})
    frames = []
    speak = 0.0
    nod_ph = 0.0
    shake_k = float(opts['shake'])
    for i in range(n):
        tv = i / FPS
        ta = tv - lead
        L = lips[i]
        talking = 1.0 if any(a - .08 <= ta <= b + .08 for a, b in spans) else 0.0
        speak += (talking - speak) * (1 - (1 - .08) ** (60 / FPS))
        # emotions
        m = {}
        tilt = lean = jaw_x = eyer = 0.0
        nodb = 1.0
        for e in events:
            a = ss((ta - e['t0']) / .14) * ss((e['t1'] - ta) / .2)
            if a <= 0:
                continue
            for k, v in e['m'].items():
                m[k] = max(m.get(k, 0), v * a)
            tilt += e['tilt'] * a
            lean += e['lean'] * a
            jaw_x = max(jaw_x, e['jaw'] * a)
            eyer = max(eyer, e['eyeroll'] * a)
            nodb = max(nodb, 1 + (e['nod'] - 1) * a)
        nod_ph += (1 / FPS) * (2.4 + L['jaw'] * 5.5)
        nod = (math.sin(nod_ph) * .6 + math.sin(nod_ph * .41) * .4) * L['jaw'] * .05 * nodb
        # camera
        sh = next((s for s in shots if s['t0'] <= tv < s['t1']), shots[-1])
        k = ease((tv - sh['t0']) / sh['dur'], sh['ease'])
        cam = {p: round(sh['a'][p] + (sh['b'][p] - sh['a'][p]) * k, 4) for p in sh['a']}
        if scene:
            amp = ((.0015 if sh['tripod'] else .006 + .01 * L['lvl'])) * shake_k
            cam.update({'k': sh['name'], 's': sh['spot'], 'pi': sh['pi'], 'dof': sh['dof'] if opts['dof'] == 'on' else 0,
                        'vert': sh['vert'], 'fx0': sh.get('fixed') or ''})
            if sh['vert']:
                cam['d0'] = sh['a']['d']
        else:
            amp = (.015 + .035 * L['lvl']) * min(1, 9 / cam['d']) * shake_k
        fxa = {}
        for f in fx:
            age = tv - f['t']
            if 0 <= age < f['dur']:
                x = age / f['dur']
                if f['name'] == 'flash':
                    fxa['flash'] = max(fxa.get('flash', 0), (.22 if f.get('soft') else .8) * (1 - x))
                elif f['name'] == 'shake':
                    amp += (.02 if scene else .09 * min(1, 9 / cam['d'])) * (1 - x)
                else:
                    fxa[f['name']] = max(fxa.get(f['name'], 0), 1 - x if f['name'] in ('zoom', 'glitch', 'rgb') else 1)
        cam['n1'] = round(math.sin(tv * 11.3) * .6 + math.sin(tv * 17.7) * .4, 4)
        cam['n2'] = round(math.cos(tv * 9.1) * .6 + math.sin(tv * 23.1) * .4, 4)
        cam['amp'] = round(amp, 5)
        frames.append({
            'v': [L[k2] for k2 in ('jaw', 'm0', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7')],
            'sp': round(speak, 3), 'm': {k2: round(v, 3) for k2, v in m.items() if v > .01},
            'h': [round(nod - lean * .6 - eyer * .06, 4), round(tilt + math.sin(tv * .8) * .02 * speak, 4),
                  round(math.sin(tv * .47) * .035 * speak, 4)],
            'jx': round(jaw_x, 3), 'er': round(eyer, 3), 'c': cam, 'fx': fxa, 'ta': round(ta, 4)})
        if scene:
            gl = gr = 0.0
            gt = 0.0
            for g in gest:
                a2 = ss((ta - g['t0']) / .3) * ss((g['t1'] - ta) / .35)
                if a2 <= 0:
                    continue
                if g['side'] in (0, 2):
                    gl = max(gl, a2 * g['amp'])
                if g['side'] in (1, 2):
                    gr = max(gr, a2 * g['amp'])
                gt += g['turn'] * a2
            frames[-1]['g'] = [round(gl, 3), round(gr, 3), round(gt, 3)]
            if lt_t0 is not None and lt_t0 <= tv < lt_t0 + 3.8:
                frames[-1]['lt'] = round((tv - lt_t0) / 3.8, 3)
    words = []
    for s in sentences:
        for tok in s['tokens']:
            if tok.get('w') and 't0' in tok:
                words.append({'w': tok['w'].replace('+', ''), 't0': round(tok['t0'], 3), 't1': round(tok['t1'], 3)})
    W, H = dims(opts, draft)
    plan = {'W': W, 'H': H, 'fps': FPS, 'n': n, 'frames': frames, 'words': words,
            'opts': {k: opts[k] for k in ('bg', 'light', 'subs', 'accent', 'subs_pos', 'subs_words', 'subs_case', 'grade', 'name', 'role',
                                          'outfit', 'letterbox', 'cctv_label', 'style')},
            'scene': opts['scene'] if scene else None,
            'shots': [{'t0': s['t0'], 'name': s['name']} for s in shots]}
    bg = opts['bg']
    if bg.startswith('image:') or os.path.exists(os.path.expanduser(bg)):
        src = os.path.expanduser(bg.replace('image:', ''))
        ext = os.path.splitext(src)[1] or '.jpg'
        shutil.copy(src, os.path.join(workdir, 'bg' + ext))
        plan['opts']['bg'] = 'image:bg' + ext
    json.dump(plan, open(os.path.join(workdir, 'plan.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    return plan


def dims(opts, draft):
    r = 540 if draft else int(opts['res'])
    f = opts['format']
    if f in ('1:1', 'square'):
        return r, r
    if f in ('16:9', 'landscape'):
        return int(round(r * 16 / 9 / 2) * 2), r
    if f in ('4:5',):
        return r, int(round(r * 5 / 4 / 2) * 2)
    return r, int(round(r * 16 / 9 / 2) * 2)


# ───────────────────────── music ─────────────────────────
def make_music(opts, dur, SR=48000):
    m = opts['music']
    N = int(dur * SR)
    if m in ('none', 'off', ''):
        return np.zeros(N)
    if m not in ('beat', 'trap', 'chill', 'dark'):
        path = os.path.expanduser(m.replace('file:', ''))
        tmp = '/tmp/lizie_music.wav'
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-t', str(dur), tmp], check=True)
        a, _ = read_wav(tmp)
        out = np.zeros(N)
        out[:min(N, len(a))] = a[:N]
        return out / max(1e-6, np.abs(out).max())
    rng = np.random.default_rng(3)
    bpm = float(opts['bpm']) if m != 'chill' else 84
    beat = 60 / bpm
    t = np.arange(N) / SR
    mus = np.zeros(N)

    def add(sig, at):
        i = int(at * SR)
        n = min(len(sig), N - i)
        if n > 0 and i >= 0:
            mus[i:i + n] += sig[:n]
    kt = np.arange(int(.35 * SR)) / SR
    kick = np.sin(2 * np.pi * (45 + 90 * np.exp(-kt * 25)) * kt) * np.exp(-kt * (7 if m != 'trap' else 4))
    ht = np.arange(int(.05 * SR)) / SR
    hat = np.diff(np.concatenate([[0], rng.standard_normal(len(ht)) * np.exp(-ht * 90)]))
    st = np.arange(int(.18 * SR)) / SR
    snare = (rng.standard_normal(len(st)) * .6 + np.sin(2 * np.pi * 190 * st)) * np.exp(-st * 22)
    b, k = 0.0, 0
    while b < dur:
        if k % 4 == 0 or k % 8 == 6:
            add(kick, b)
        if k % 4 == 2:
            add(snare * (.55 if m != 'chill' else .3), b)
        add(hat * .35, b)
        add(hat * .2, b + beat / 2)
        if m == 'trap' and k % 2 == 1:
            add(hat * .18, b + beat / 4)
            add(hat * .18, b + beat * 3 / 4)
        b += beat
        k += 1
    notes = [(55, .25), (82.4, .12), (110, .08), (164.8, .05)] if m != 'chill' else [(65.4, .2), (98, .12), (130.8, .1), (196, .06)]
    pad = sum(np.sin(2 * np.pi * f * t + np.sin(t * .3 * i)) * a for i, (f, a) in enumerate(notes))
    pad *= .5 + .5 * np.sin(t * np.pi / beat / 8) ** 2
    mus += pad * (.5 if m != 'dark' else .9)
    return mus / max(1e-6, np.abs(mus).max())


def mix(opts, voice_path, n_frames, workdir):
    from scipy.signal import resample_poly
    SR = 48000
    v, sr = read_wav(voice_path)
    g = math.gcd(SR, sr)
    v = resample_poly(v, SR // g, sr // g)
    dur = n_frames / FPS
    N = int(dur * SR)
    out = np.zeros(N)
    lead = int(float(opts['lead']) * SR)
    n = min(len(v), N - lead)
    out[lead:lead + n] += v[:n]
    mus = make_music(opts, dur, SR)
    env = np.convolve(np.abs(out), np.ones(4800) / 4800, 'same')
    duck = 1 - np.clip(env * 14, 0, .55)
    res = out * .95 + mus * float(opts['music_vol']) * duck
    f = int(.5 * SR)
    res[-f:] *= np.linspace(1, 0, f)
    res[:int(.03 * SR)] *= np.linspace(0, 1, int(.03 * SR))
    res /= max(1, np.abs(res).max() / .97)
    path = os.path.join(workdir, 'mix.wav')
    write_wav(path, res, SR)
    return path


# ───────────────────────── render ─────────────────────────
def serve():
    port = 8799
    try:
        import urllib.request
        urllib.request.urlopen(f'http://127.0.0.1:{port}/kit/engine/render.html', timeout=1)
        return port
    except Exception:
        pass
    subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '--bind', '127.0.0.1'], cwd=CACHE,
                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1.2)
    return port


def render(workdir, frames=None, workers=None):
    port = serve()
    rel = os.path.relpath(workdir, CACHE)
    if rel.startswith('..'):
        link = os.path.join(CACHE, 'jobs', os.path.basename(workdir))
        os.makedirs(os.path.dirname(link), exist_ok=True)
        if not os.path.exists(link):
            os.symlink(workdir, link)
        rel = os.path.relpath(link, CACHE)
    workers = workers or max(1, min(3, os.cpu_count() or 1))
    cmd = ['node', os.path.join(KIT, 'engine', 'run.mjs'), f'http://127.0.0.1:{port}/kit/engine/render.html?job=/{rel}',
           os.path.join(workdir, 'frames'), str(workers)]
    if frames:
        cmd.append(','.join(map(str, frames)))
    env = dict(os.environ)
    try:
        env['NODE_PATH'] = subprocess.run(['npm', 'root', '-g'], capture_output=True, text=True).stdout.strip()
    except Exception:
        pass
    subprocess.run(cmd, check=True, env=env)


def encode(opts, workdir, n, out):
    vf = ['vignette=PI/5'] if opts['grade'] == 'on' else []
    vf += ['fade=t=in:st=0:d=0.12', f'fade=t=out:st={max(0, n / FPS - .45):.2f}:d=0.45', 'format=yuv420p']
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', os.path.join(workdir, 'frames', 'f%05d.jpg'),
                    '-i', os.path.join(workdir, 'mix.wav'), '-vf', ','.join(vf), '-c:v', 'libx264', '-preset', 'slow', '-crf', '20',
                    '-maxrate', '12M', '-bufsize', '24M', '-profile:v', 'high', '-c:a', 'aac', '-b:a', '192k', '-shortest',
                    '-movflags', '+faststart', out], check=True)


def contact(workdir, idx, out):
    from PIL import Image
    ims = [Image.open(os.path.join(workdir, 'frames', f'f{i:05d}.jpg')) for i in idx]
    w = 300
    h = int(ims[0].height * w / ims[0].width)
    cols = 4
    rows = (len(ims) + cols - 1) // cols
    sheet = Image.new('RGB', (w * cols, h * rows))
    for k, im in enumerate(ims):
        sheet.paste(im.resize((w, h)), ((k % cols) * w, (k // cols) * h))
    sheet.save(out, quality=90)


# ───────────────────────── main ─────────────────────────
def make(args):
    setup()
    src = open(args.script, encoding='utf-8').read() if os.path.exists(args.script) else args.script
    opts, sentences = parse_script(src)
    for kv in args.set or []:
        k, v = kv.split('=', 1)
        opts[k.strip().replace('-', '_')] = v.strip()
    if not sentences:
        sys.exit('пустой сценарий')
    out = os.path.abspath(args.out or 'lizie.mp4')
    workdir = os.path.abspath(args.work or os.path.splitext(out)[0] + '_work')
    shutil.rmtree(os.path.join(workdir, 'frames'), ignore_errors=True)
    os.makedirs(os.path.join(workdir, 'frames'), exist_ok=True)
    t0 = time.time()
    log(f'{len(sentences)} фраз, голос: {opts["voice"]}')
    vpath, audio, sr = synth_all(opts, sentences, workdir)
    log(f'аудио {len(audio) / sr:.1f} с')
    plan = build_plan(opts, sentences, audio, sr, workdir, draft=args.draft)
    log(f'план: {plan["n"]} кадров, {plan["W"]}x{plan["H"]}, планы камеры: ' + ' → '.join(s['name'] for s in plan['shots']))
    if args.stills or args.shotcheck:
        if args.shotcheck:
            sh = plan['shots']
            idx = sorted(set(min(plan['n'] - 1, max(0, int(((sh[k]['t0'] + (sh[k + 1]['t0'] if k + 1 < len(sh) else plan['n'] / FPS)) / 2) * FPS)))
                             for k in range(len(sh))))
        else:
            idx = sorted(set(int(x) for x in np.linspace(int(.15 * FPS), plan['n'] - int(.6 * FPS), 8)))
        render(workdir, idx)
        sheet = os.path.splitext(out)[0] + '_stills.jpg'
        contact(workdir, idx, sheet)
        log('контакт-лист:', sheet)
        print(sheet)
        return
    render(workdir, workers=args.workers)
    mix(opts, vpath, plan['n'], workdir)
    encode(opts, workdir, plan['n'], out)
    log(f'готово за {time.time() - t0:.0f} с → {out}')
    print(out)


def main():
    ap = argparse.ArgumentParser(description='LIZIE — talking 3D girl video')
    sub = ap.add_subparsers(dest='cmd', required=True)
    sub.add_parser('setup')
    mk = sub.add_parser('make')
    mk.add_argument('script', help='файл сценария или текст')
    mk.add_argument('-o', '--out')
    mk.add_argument('--work')
    mk.add_argument('--stills', action='store_true', help='только 8 кадров-превью')
    mk.add_argument('--shotcheck', action='store_true', help='по кадру из середины каждого плана')
    mk.add_argument('--draft', action='store_true', help='540p черновик')
    mk.add_argument('--workers', type=int)
    mk.add_argument('--set', action='append', help='переопределить опцию, напр. --set bg=pink')
    a = ap.parse_args()
    if a.cmd == 'setup':
        setup()
    else:
        make(a)


if __name__ == '__main__':
    main()
