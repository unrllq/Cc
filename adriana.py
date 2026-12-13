#!/usr/bin/env python3
"""
ADRIANA — сценарий → говорящая 3D-девушка (тело, танцы, мимика, липсинк) → готовый MP4.

  python3 adriana.py setup                               # 1 раз на машину: голос Адрианы (OmniVoice, ~2 мин + модель 2.4 ГБ)
  python3 adriana.py make script.txt -o out.mp4          # полный рендер 1080x1920
  python3 adriana.py make script.txt -o out.mp4 --stills # 8 кадров-превью за ~30 с
  python3 adriana.py make script.txt --draft             # черновик 540p
  python3 adriana.py list                                # все теги: эмоции, движения, лицевые анимации, планы

Синтаксис сценария — README.md.
"""
import argparse, json, math, os, re, shutil, subprocess, sys, tarfile, time, wave
import numpy as np

KIT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(KIT, 'engine'))
from ru_g2p import g2p  # noqa: E402

CACHE = os.path.expanduser('~/.cache/adriana')
VOICE_URL = 'https://github.com/rhasspy/piper/releases/download/v0.0.2/voice-ru-irinia-medium.tar.gz'
VOICE_DIRS = [os.path.join(CACHE, 'voice'), os.path.expanduser('~/.cache/lizie/voice')]  # reuse Lizie's voice if present
FPS = 30
OV = os.path.expanduser('~/ov')                       # venv OmniVoice (голос Адрианы)
OV_PY = os.path.join(OV, 'bin', 'python')
VOICE_KIT = os.path.join(KIT, 'voice')                # voice/<имя>.wav + voices.json + clone.py


def cloned_voices():
    try:
        return json.load(open(os.path.join(VOICE_KIT, 'voices.json'), encoding='utf-8'))
    except OSError:
        return {}


def ensure_omnivoice():
    if os.path.exists(OV_PY) and subprocess.run([OV_PY, '-c', 'import omnivoice'], capture_output=True).returncode == 0:
        return
    log('ставлю OmniVoice (голос Адрианы, ~2 мин; модель 2.4 ГБ скачается при первой озвучке)…')
    if not os.path.exists(OV_PY):
        subprocess.run([sys.executable, '-m', 'venv', OV], check=True)
    pip = [OV_PY, '-m', 'pip', 'install', '-q']
    subprocess.run(pip + ['torch', 'torchaudio', '--index-url', 'https://download.pytorch.org/whl/cpu'], check=True)
    subprocess.run(pip + ['omnivoice==0.2.1', 'soundfile', 'librosa'], check=True)


def log(*a):
    print('[adriana]', *a, flush=True)


def voice_path():
    for d in VOICE_DIRS:
        p = os.path.join(d, 'ru-irinia-medium.onnx')
        if os.path.exists(p) and os.path.exists(p + '.json'):
            return p
    return os.path.join(VOICE_DIRS[0], 'ru-irinia-medium.onnx')


# ───────────────────────── setup ─────────────────────────
def setup(need_voice=True, voice='adriana'):
    os.makedirs(CACHE, exist_ok=True)
    if voice in cloned_voices():
        ensure_omnivoice()
    if need_voice and not os.path.exists(voice_path()):
        log('скачиваю голос Piper (ru irina, ~58 МБ)…')
        tgz = os.path.join(CACHE, 'voice.tgz')
        subprocess.run(['curl', '-sL', '-m', '300', '-o', tgz, VOICE_URL], check=True)
        os.makedirs(VOICE_DIRS[0], exist_ok=True)
        with tarfile.open(tgz) as t:
            t.extractall(VOICE_DIRS[0], filter='data')
        os.remove(tgz)
    dst = os.path.join(CACHE, 'kit')
    if os.path.islink(dst) and os.path.realpath(dst) != os.path.realpath(KIT):
        os.remove(dst)
    if not os.path.exists(dst):
        os.symlink(KIT, dst)
    chrome = shutil.which('google-chrome') or shutil.which('chromium') or shutil.which('chromium-browser') or os.path.exists('/opt/pw-browsers')
    if not chrome:
        sys.exit('нет Chrome/Chromium для рендера')
    mods = ['scipy', 'PIL'] + (['onnxruntime'] if need_voice else [])
    for mod in mods:
        try:
            __import__(mod)
        except ImportError:
            sys.exit(f'нет python-модуля {mod}: pip install {"pillow" if mod == "PIL" else mod} --break-system-packages')
    if not shutil.which('ffmpeg'):
        sys.exit('нет ffmpeg')
    log('setup ok')


# ───────────────────────── script parsing ─────────────────────────
DEFAULTS = {
    'format': '9:16', 'res': '1080', 'bg': 'purple', 'light': 'neon', 'music': 'beat', 'music_vol': '0.16',
    'bpm': '96', 'subs': 'on', 'accent': '#c6ff3d', 'subs_pos': '0.78', 'subs_words': '3', 'subs_case': 'upper',
    'camera': 'dynamic', 'flash': 'on', 'shake': '1', 'speed': '1.0', 'voice': 'adriana', 'lang': 'ru', 'ending': 'wink',
    'idle': 'idle', 'lips': 'text', 'gestures': 'off', 'talk_face': 'on', 'side': '-1', 'look': 'hq', 'ss': '1.5', 'jiggle': '1',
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
        self.cfg = json.load(open(voice_path() + '.json'))
        self.ids = self.cfg['phoneme_id_map']
        self.sr = self.cfg['audio']['sample_rate']
        so = ort.SessionOptions()
        so.log_severity_level = 3
        self.sess = ort.InferenceSession(voice_path(), so, providers=['CPUExecutionProvider'])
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
    if opts['voice'] in cloned_voices():
        opts['voice'] = omnivoice_audio(opts, sentences)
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


def omnivoice_audio(opts, sentences):
    """Озвучка постоянным клон-голосом (voice/<имя>.wav) через OmniVoice. Кэш по тексту — перерендер не переозвучивает."""
    import hashlib
    lines = []
    for s in sentences:
        if s['text'].strip():
            lines.append(s['text'])
            if s['para_end']:
                lines.append('')
    text = '\n'.join(lines).strip()
    speed = float(opts['speed'])
    key = hashlib.sha1(json.dumps([text, opts['voice'], opts['lang'], speed, opts.get('voice_seed', '1234')]).encode()).hexdigest()[:16]
    d = os.path.join(CACHE, 'tts'); os.makedirs(d, exist_ok=True)
    out = os.path.join(d, f'{opts["voice"]}_{key}.wav')
    if os.path.exists(out):
        log(f'голос {opts["voice"]}: из кэша')
        return out
    ensure_omnivoice()
    txt = os.path.join(d, f'{key}.txt')
    open(txt, 'w', encoding='utf-8').write(text)
    cmd = [OV_PY, '-I', os.path.join(VOICE_KIT, 'clone.py'), '--voice', opts['voice'], '--text-file', txt,
           '--lang', opts['lang'], '--seed', str(opts.get('voice_seed', '1234')), '--pause', opts['pause'], '--out', out]
    if abs(speed - 1.0) > 1e-3:
        cmd += ['--speed', str(speed)]
    log(f'озвучиваю голосом {opts["voice"]} (OmniVoice, ~8 с на 1 с речи)…')
    subprocess.run(cmd, check=True, env={**os.environ, 'HF_HUB_DISABLE_XET': '1'})
    return out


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


# ───────────────────────── text visemes (shape + closures) ─────────────────────────
# viseme → channels (jaw, m0 Open, m1 Explosive(M/B/P), m2 Dental_Lip(F/V), m3 Tight_O, m4 Tight, m5 Wide, m6 Affricate, m7 Lip_Open)
VIS = {
    'A': {'jaw': .95, 'm0': .75}, 'E': {'jaw': .55, 'm5': .5, 'm0': .3}, 'I': {'jaw': .3, 'm5': .85},
    'O': {'jaw': .6, 'm3': .85, 'm0': .15}, 'U': {'jaw': .3, 'm3': .65, 'm4': .6},
    'M': {'jaw': 0, 'm1': 1}, 'F': {'jaw': .12, 'm2': 1}, 'SH': {'jaw': .2, 'm6': .95, 'm4': .25},
    'S': {'jaw': .15, 'm5': .45, 'm6': .35}, 'T': {'jaw': .25, 'm7': .65}, 'K': {'jaw': .4, 'm7': .45, 'm0': .2},
    'L': {'jaw': .3, 'm7': .5, 'm0': .15}, 'R': {'jaw': .3, 'm7': .55},
}
VCH = {}
for chars, v in (('аaяàáâ', 'A'), ('еэeéèêäё', 'E'), ('иыiyíїі', 'I'), ('оoóôö', 'O'), ('уюuúüùw', 'U'), ('мбпmbp', 'M'), ('фвfv', 'F'),
                 ('шщжчjß', 'SH'), ('сзцsczx', 'S'), ('тднtdn', 'T'), ('кгхkgqh', 'K'), ('лl', 'L'), ('рr', 'R')):
    for c in chars:
        VCH[c] = v
VOWELS = set('аяеэиыоуюёaeiouyäöü')


def word_visemes(w):
    w = w.lower().replace('+', '')
    w = re.sub(r'(?<=[а-яё])(ого|его)$', lambda m: m.group(0)[0] + 'во', w) if len(w) > 3 else w
    w = w.replace('ться', 'ца').replace('тся', 'ца')
    out = []
    for i, c in enumerate(w):
        v = VCH.get(c)
        if not v:
            continue
        if c in 'яюеё' and (i == 0 or w[i - 1] in VOWELS or w[i - 1] in 'ьъ'):
            out.append(('I', .35))
        out.append((v, 1.6 if c in VOWELS else 1.0))
    return out


def text_track(sentences, n, lead):
    """per-frame viseme shape from the words' own letters, timed inside each word"""
    keys = ['jaw', 'm0', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7']
    tr = [None] * n
    for s in sentences:
        for tok in s['tokens']:
            if 't0' not in tok or not tok.get('w'):
                continue
            vs = word_visemes(tok['w'])
            if not vs:
                continue
            tot = sum(d for _, d in vs)
            t0, t1 = tok['t0'] + lead, tok['t1'] + lead
            segs, t = [], t0
            for v, d in vs:
                dd = (t1 - t0) * d / tot
                segs.append((t, t + dd, v))
                t += dd
            for f in range(max(0, int(t0 * FPS) - 1), min(n, int(t1 * FPS) + 2)):
                tv = f / FPS
                o = {k: 0.0 for k in keys}
                for a, b, v in segs:  # triangular-ish coarticulation window
                    c = (a + b) / 2
                    hw = max(.045, (b - a) * .75)
                    wgt = max(0.0, 1 - abs(tv - c) / (hw + .03))
                    if wgt <= 0:
                        continue
                    for k, x in VIS[v].items():
                        o[k] = max(o[k], x * wgt)
                    if v in ('M', 'F'):
                        o['close'] = max(o.get('close', 0), wgt)
                tr[f] = o if tr[f] is None else {k: max(tr[f].get(k, 0), o.get(k, 0)) for k in set(tr[f]) | set(o)}
    return tr


def fuse_lips(lips, tr):
    """audio gives timing/energy, text gives mouth shapes and M/B/P/F/V closures"""
    keys = ['jaw', 'm0', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7']
    out = []
    S = {k: 0.0 for k in keys}
    for L, T in zip(lips, tr):
        g = min(1.0, L['lvl'] * 3.0)
        o = {}
        if T is None:
            o = {k: L[k] for k in keys}
        else:
            cl = T.get('close', 0)
            o['jaw'] = (L['jaw'] * .45 + T['jaw'] * .75 * max(g, .25)) * (1 - cl * .85)
            o['m0'] = (L['m0'] * .4 + T['m0'] * .8 * max(g, .25)) * (1 - cl * .9)
            o['m1'] = T['m1']
            o['m2'] = T['m2']
            for k in ('m3', 'm4', 'm5', 'm6', 'm7'):
                o[k] = L[k] * .35 + T[k] * .85 * max(g, .35)
        for k in keys:  # fast attack, quick release, closures snap
            a = .65 if o[k] > S[k] else .45
            if k in ('m1', 'm2'):
                a = .8
            a = 1 - (1 - a) ** (60 / FPS)
            S[k] += (o[k] - S[k]) * a
        d = {k: round(S[k], 4) for k in keys}
        d['lvl'] = L['lvl']
        out.append(d)
    return out


# ───────────────────────── character catalog ─────────────────────────
PACK_BODY = json.load(open(os.path.join(KIT, 'assets', 'body.json')))
PACK_FACE = json.load(open(os.path.join(KIT, 'assets', 'face.json')))
CLIPS = {k: {'dur': v['dur']} for k, v in PACK_BODY['clips'].items()}
FACES = {k: {'dur': (v['n'] - 1) / v['fps'], 'label': v['label']} for k, v in PACK_FACE['clips'].items()}
EMO = PACK_FACE['emo']
MOVES = {
    'idle': 'Standing_Idle_03', 'thankful': 'Thankful', 'think': 'Thoughtful_Head_Shake', 'salute': 'Salute', 'dance': 'Dancing',
    'hiphop': 'Hip_Hop_Dancing', 'magic': 'Standing_2H_Magic_Attack_01', 'jog': 'Jogging', 'guard': 'Defender', 'step': 'Jog_Forward',
    'jab': 'Jab_Cross_2', 'kick': 'Mma_Kick_2', 'scissor': 'Scissor_Kick_3', 'superhit': 'Baseball_Hit', 'swing': 'Standing_Melee_Attack_Horizontal',
    'chop': 'Standing_Melee_Attack_Downward', 'slash': 'Stable_Sword_Inward_Slash', 'combo': 'Standing_Torch_Melee_Attack_01',
    'stab': 'Standing_Torch_Melee_Attack_Stab', 'block': 'Center_Block_2', 'hit': 'Kidney_Hit', 'sidehit': 'Big_Side_Hit',
    'bighit': 'Big_Kidney_Hit', 'uppercut': 'Receiving_An_Uppercut_2', 'trip': 'Soccer_Trip', 'ko': 'Dying', 'ko2': 'Dying_2',
    'танец': 'Dancing', 'хипхоп': 'Hip_Hop_Dancing', 'салют': 'Salute', 'спасибо': 'Thankful', 'думает': 'Thoughtful_Head_Shake',
}
LOOP_MOVES = {'Standing_Idle_03', 'Dancing', 'Hip_Hop_Dancing', 'Jogging', 'Defender'}
GESTURES = ['Thankful', 'Thoughtful_Head_Shake']  # calm talking moves that keep the face in frame
EMO_ALIASES = {'ухмылка': 'smirk', 'улыбка': 'smile', 'оскал': 'grin', 'смех': 'laugh', 'подмиг': 'wink', 'брови': 'brows', 'удивление': 'surprise',
               'шок': 'shock', 'скепсис': 'skeptic', 'хмурая': 'frown', 'злая': 'angry', 'грусть': 'sad', 'страх': 'fear', 'фу': 'disgust',
               'обида': 'pout', 'глаза': 'eyeroll', 'прищур': 'squint', 'поцелуй': 'kiss', 'флирт': 'flirt', 'кивок': 'nod',
               'surprised': 'surprise', 'happy': 'smile', 'mad': 'angry', 'scared': 'fear'}
CAMS = ['xclose', 'close', 'face', 'medium', 'waist', 'wide', 'full', 'orbit', 'low', 'high', 'dutch', 'crash', 'push', 'pull', 'whip',
        'pullout', 'profile', 'vertigo']
FX = ['flash', 'glitch', 'zoom', 'shake', 'bw', 'rgb', 'strobe']


def resolve_move(name):
    if name in CLIPS:
        return name
    k = name.lower()
    if k in MOVES:
        return MOVES[k]
    for c in CLIPS:
        if c.lower() == k or c.lower().replace('_', '') == k.replace('_', '').replace('-', ''):
            return c
    return None


_WARNED=set()
def parse_tag(tag):
    """'smirk:2' -> ('emo','smirk',2.0); 'move:dance:4' -> ('move','Dancing',4); 'face:crazy' -> ('face','crazy',None)"""
    t = tag.strip().lower()
    m = re.match(r'^(cam|fx|move|body|face|idle)\s*:\s*([\w\-а-яё]+)(?::([\d.]+))?$', t)
    if m:
        kind = 'move' if m.group(1) == 'body' else m.group(1)
        name, dur = m.group(2), float(m.group(3)) if m.group(3) else None
        if kind in ('move', 'idle'):
            name = resolve_move(name)
            if not name:
                log(f'  ! нет движения: {tag}')
                return None, t, None
        if kind == 'face' and name not in FACES:
            log(f'  ! нет лицевой анимации: {tag}')
            return None, t, None
        return kind, name, dur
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
    mv = resolve_move(name)
    if mv:
        return 'move', mv, dur
    if name in FACES:
        return 'face', name, dur
    if tag not in _WARNED: _WARNED.add(tag); log(f'  ! неизвестный тег: [{tag}] (см. README → теги)')
    return None, name, dur


def tok_tags(s):
    """yield (tok, tag, at_time) for every tag of a sentence"""
    for tok in s['tokens']:
        if 't0' not in tok:
            continue
        for tg in tok.get('tags', []):
            yield tok, tg, tok['t0']
        for tg in tok.get('post', []):
            yield tok, tg, tok['t1']


def build_events(opts, sentences):
    ev = []

    def add(t0, t1, name, scale=1.0):
        ev.append({'t0': t0, 't1': t1, 'name': name, 'k': scale})
    auto = opts['auto_emotions'] == 'on'
    for si, s in enumerate(sentences):
        if 't0' not in s:
            continue
        explicit = False
        for tok, tg, at in tok_tags(s):
            kind, name, dur = parse_tag(tg)
            if kind != 'emo':
                continue
            explicit = True
            d = dur or EMO[name].get('dur') or max(1.2, min(2.6, s['t1'] - at + .3))
            add(at - .05, at + d, name)
        if not auto or explicit:
            continue
        txt = s['text'].lower()
        if si == 0:
            add(s['t0'], s['t1'] + .2, 'smirk', .6)
        if txt.endswith('?'):
            add(s['t0'], s['t1'] + .25, 'brows', .85)
        elif txt.endswith('!'):
            add(s['t0'], s['t1'] + .2, 'smile', .7)
        for tok in s['tokens']:
            if 't0' not in tok:
                continue
            w = re.sub(r'[^а-яёa-z]', '', tok['w'].lower().replace('+', ''))
            if w in ('нет', 'никогда', 'ноль', 'нифига', 'нихуя', 'no', 'nope'):
                add(tok['t0'] - .05, tok['t1'] + .35, 'frown', .9)
            elif w in ('да', 'конечно', 'именно', 'yes'):
                add(tok['t0'] - .05, tok['t1'] + .3, 'nod', 1)
            elif w in ('вау', 'ого', 'офигеть', 'охуеть', 'серьёзно', 'серьезно', 'wow'):
                add(tok['t0'] - .05, tok['t1'] + .5, 'surprise', .9)
            elif w in ('ха', 'хаха', 'ахаха', 'смешно', 'lol'):
                add(tok['t0'] - .05, tok['t1'] + .6, 'laugh', .8)
        if si == len(sentences) - 1:
            add(s['t0'], s['t1'] + .7, 'smile', .9)
    last = [s for s in sentences if 't1' in s]
    if last and opts['ending'] in ('wink', 'wink-r', 'kiss'):
        t = last[-1]['t1']
        add(t + .05, t + (.4 if opts['ending'] != 'kiss' else 1.0), opts['ending'])
    return ev


def build_body(opts, sentences, total, lead):
    """body timeline → list of segments {name, t0 (video time), t1, loop, start (clip time at t0)}"""
    idle = resolve_move(opts['idle']) or 'Standing_Idle_03'
    rnd = np.random.default_rng(int(opts['seed']) + 11)
    segs = [{'name': idle, 't0': -10, 'clip0': -10 + 3.0, 'idle': True}]

    def push(name, at, dur=None, until=None):
        loop = name in LOOP_MOVES
        d = dur if dur else ((max(2.0, until - at) if until else None) if loop else CLIPS[name]['dur'])
        segs.append({'name': name, 't0': at, 'clip0': 0.0, 'idle': False})
        if d is not None:
            segs.append({'name': idle, 't0': at + d - .35, 'clip0': None, 'idle': True})
    explicit = False
    for s in sentences:
        for tok, tg, at in tok_tags(s):
            kind, name, dur = parse_tag(tg)
            if kind == 'move':
                explicit = True
                push(name, at + lead - .1, dur, s['t1'] + lead + .15)
            elif kind == 'idle':
                idle = name
                segs.append({'name': idle, 't0': at + lead - .1, 'clip0': None, 'idle': True})
    if opts['gestures'] == 'on' and not explicit:
        last = -9
        for s in sentences:
            if 't0' not in s or s['t1'] - s['t0'] < 1.6 or s['t0'] - last < 5:
                continue
            if rnd.random() < .45:
                g = GESTURES[int(rnd.integers(0, len(GESTURES)))]
                push(g, s['t0'] + lead + .1)
                last = s['t0']
    segs.sort(key=lambda x: x['t0'])
    for x in segs:
        if x['clip0'] is None:
            x['clip0'] = x['t0'] + 3.0  # idle keeps its own global clock → seamless returns
    return segs


def body_at(segs, tv, fade=.4):
    k = max(i for i, s in enumerate(segs) if s['t0'] <= tv)
    cur = segs[k]
    out = []
    ct = cur['clip0'] + (tv - cur['t0'])
    if k > 0 and tv - cur['t0'] < fade:
        p = segs[k - 1]
        w = ss((tv - cur['t0']) / fade)
        pt = p['clip0'] + (tv - p['t0'])
        if p['name'] not in LOOP_MOVES:
            pt = min(pt, CLIPS[p['name']]['dur'])
        out.append([p['name'], round(pt, 4), round(1 - w, 3)])
        out.append([cur['name'], round(ct, 4), round(w, 3)])
    else:
        out.append([cur['name'], round(ct, 4), 1])
    return out


def build_face(opts, sentences, lead):
    """face clip layers: [{name, t0, t1, k, head}] (video time)"""
    lay = []
    for s in sentences:
        for tok, tg, at in tok_tags(s):
            kind, name, dur = parse_tag(tg)
            if kind == 'face':
                lay.append({'name': name, 't0': at + lead - .1, 't1': at + lead - .1 + (dur or FACES[name]['dur']), 'k': 1.0, 'head': 1.0})
    if opts['talk_face'] == 'on':  # a recorded “talking” performance under the voice: brows, eyes, head life
        spans = [(s['t0'] + lead, s['t1'] + lead) for s in sentences if 't0' in s]
        if spans:
            lay.append({'name': 'talk', 't0': spans[0][0] - .3, 't1': spans[-1][1] + .3, 'k': .55, 'head': .55, 'loop': True})
    return lay


# ───────────────────────── camera ─────────────────────────
# metres around the (smoothed) head: d distance, yaw deg, h cam height over target, ty target below eyes, w min visible width, fov, roll
S = {
    'xclose': {'d': .42, 'yaw': 6, 'h': .02, 'ty': -.03, 'w': .22, 'fov': 28, 'roll': -1},
    'close': {'d': .62, 'yaw': 14, 'h': .03, 'ty': -.06, 'w': .3, 'fov': 28, 'roll': 1},
    'face': {'d': .85, 'yaw': -10, 'h': .05, 'ty': -.1, 'w': .42, 'fov': 28, 'roll': 0},
    'medium': {'d': 1.45, 'yaw': 12, 'h': .06, 'ty': -.3, 'w': .62, 'fov': 30, 'roll': 0},
    'waist': {'d': 1.9, 'yaw': -14, 'h': .05, 'ty': -.42, 'w': .8, 'fov': 30, 'roll': 0},
    'wide': {'d': 2.9, 'yaw': -16, 'h': 0, 'ty': -.62, 'w': 1.15, 'fov': 30, 'roll': 0},
    'full': {'d': 4.1, 'yaw': 10, 'h': -.15, 'ty': -.75, 'w': 1.5, 'fov': 30, 'roll': 0},
}


def sh(base, **kw):
    d = dict(S[base])
    d.update(kw)
    return d


SHOT = {  # name: (a, b)
    'xclose': (sh('xclose'), sh('xclose', d=.38, yaw=3)),
    'close': (sh('close'), sh('close', d=.56, yaw=20, roll=3)),
    'face': (sh('face'), sh('face', d=.75, yaw=-5)),
    'medium': (sh('medium'), sh('medium', d=1.3, yaw=6)),
    'waist': (sh('waist'), sh('waist', d=1.7, yaw=-6)),
    'wide': (sh('wide'), sh('wide', d=2.5, yaw=-6)),
    'full': (sh('full'), sh('full', d=3.7, yaw=2)),
    'orbit': (sh('medium', yaw=38, h=.25), sh('face', yaw=-22)),
    'low': (sh('medium', yaw=24, h=-.7, ty=-.32, roll=-5, fov=34), sh('medium', d=1.35, yaw=18, h=-.65, ty=-.3, roll=-6, fov=34)),
    'high': (sh('medium', yaw=-12, h=.7, ty=-.2), sh('medium', d=1.25, yaw=-5, h=.6, ty=-.18)),
    'dutch': (sh('face', d=1.0, yaw=-24, roll=10), sh('face', d=1.1, yaw=-28, roll=12)),
    'crash': (sh('face', yaw=0), sh('xclose', yaw=0)),
    'push': (sh('medium', yaw=-10), sh('close', yaw=0)),
    'pull': (sh('close', yaw=10), sh('medium', yaw=4)),
    'whip': (sh('face', yaw=-45, roll=-4), sh('face', yaw=10, roll=2)),
    'profile': (sh('close', d=.75, yaw=55), sh('close', d=.7, yaw=48)),
    'pullout': (sh('face', yaw=0), sh('wide', yaw=-16, roll=-3)),
    'vertigo': (sh('close', d=.6, fov=40, w=0), sh('close', d=1.6, fov=16, w=0)),
}
EASE = {'crash': 'out', 'whip': 'out'}
DYN_CYCLE = ['face', 'medium', 'close', 'orbit', 'push', 'low', 'xclose', 'dutch', 'waist', 'face', 'high', 'close', 'push', 'whip']
CALM_CYCLE = ['face', 'push', 'medium', 'close', 'waist', 'face']
BODY_SHOTS = ['full', 'wide', 'waist', 'full', 'orbit_wide']
SHOT['orbit_wide'] = (sh('wide', yaw=40, h=.2), sh('wide', yaw=-30, h=.1))


def build_shots(opts, sentences, total_t, lead, body):
    rnd = np.random.default_rng(int(opts['seed']))
    mode = opts['camera']
    if mode == 'static':
        a, b = sh('medium', yaw=0), sh('face', yaw=0)
        return [{'t0': -1, 't1': 1e9, 'name': 'push', 'a': a, 'b': b, 'ease': 'io', 'dur': total_t + lead}]
    if mode == 'oneshot':
        mode = 'dynamic'
    cycle = DYN_CYCLE if mode == 'dynamic' else CALM_CYCLE
    maxlen = 3.4 if mode == 'dynamic' else 6.5
    cuts = []  # (video time, forced)
    for s in sentences:
        if 't0' not in s:
            continue
        cuts.append((s['t0'] + lead - .06, None))
        if s['t1'] - s['t0'] > maxlen and mode == 'dynamic':
            toks = [t for t in s['tokens'] if 't0' in t]
            mid = (s['t0'] + s['t1']) / 2
            best = min(toks, key=lambda t: abs(t['t1'] - mid) - (0.6 if re.search(r'[,—:]$', t['w']) else 0))
            if best['t1'] < s['t1'] - .6:
                cuts.append((best['t1'] + lead + .02, None))
        for tok, tg, at in tok_tags(s):
            kind, name, dur = parse_tag(tg)
            if kind == 'cam':
                cuts = [c for c in cuts if abs(c[0] - (at + lead)) > .35 or c[1]]
                cuts.append((at + lead - .04, name))
    # big body moves get their own wide shot
    for seg in body:
        if not seg['idle'] and seg['t0'] > 0 and seg['name'] not in GESTURES:
            if not any(abs(c[0] - seg['t0']) < .5 and c[1] for c in cuts):
                cuts = [c for c in cuts if abs(c[0] - seg['t0']) > .5 or c[1]]
                cuts.append((seg['t0'], '@body'))
    cuts.sort(key=lambda c: c[0])
    if cuts and cuts[0][0] < lead + .3:
        cuts[0] = (-1, cuts[0][1])
    else:
        cuts.insert(0, (-1, None))
    clean = []
    for c in cuts:
        if clean and c[0] - clean[-1][0] < .45:
            if c[1] and not clean[-1][1]:
                clean[-1] = (clean[-1][0], c[1])
            continue
        clean.append(c)
    cuts = clean

    def moving(t0, t1):  # is a big body move playing inside this span?
        for k, seg in enumerate(body):
            e = body[k + 1]['t0'] if k + 1 < len(body) else 1e9
            if not seg['idle'] and seg['name'] not in GESTURES and seg['t0'] < t1 and e > t0:
                return True
        return False
    shots = []
    ci = int(rnd.integers(0, 3))
    bi = 0
    last = None
    for k, (t0, forced) in enumerate(cuts):
        t1 = cuts[k + 1][0] if k + 1 < len(cuts) else 1e9
        if forced and forced != '@body':
            name = forced
        elif forced == '@body' or moving(t0 + .1, min(t1, t0 + 2)):
            name = BODY_SHOTS[bi % len(BODY_SHOTS)]
            bi += 1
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
        # her hair falls over one side of the face: keep the camera on the open side (@side: 1 / -1 / both)
        side = opts['side']
        flip = (-1 if rnd.random() < .5 else 1) if side == 'both' else (1 if side != '-1' else -1)
        if name in ('crash', 'push', 'pullout', 'vertigo'):
            flip = 1
        jit = rnd.uniform(-5, 5)
        for d in (a, b):
            d['yaw'] = d['yaw'] * flip + jit
            d['roll'] = d['roll'] * flip
        dur = (t1 - t0) if t1 < 1e8 else 4.5
        if name == 'crash':
            dur = .28
        shots.append({'t0': t0, 't1': t1, 'name': name, 'a': a, 'b': b, 'ease': EASE.get(name, 'io'), 'dur': max(.2, dur)})
    if mode == 'calm':
        for s_ in shots:
            s_['a']['roll'] *= .3
            s_['b']['roll'] *= .3
    return shots


CAM_KEYS = ('d', 'yaw', 'h', 'ty', 'w', 'fov', 'roll')


def oneshot_glide(frames, shots, body, opts):
    """One continuous take: the cut-by-cut camera becomes the target of a critically damped spring,
    so every cut turns into a fluid dolly / zoom / orbit. On top: a beat pulse (push-in on the kick)
    and a full orbit around her during dances."""
    bpm = float(opts['bpm']) if opts['music'] != 'chill' else 84
    beat = 60 / bpm
    loops = []
    for k, seg in enumerate(body):
        if not seg['idle'] and seg['name'] in LOOP_MOVES:
            e = body[k + 1]['t0'] if k + 1 < len(body) else seg['t0'] + 4
            loops.append((seg['t0'], e))
    x = dict(frames[0]['c'])
    v = {p: 0.0 for p in CAM_KEYS}
    dt = 1 / FPS
    turn = 1
    for i, F in enumerate(frames):
        tv = i / FPS
        tgt = F['c']
        shot = next((s_ for s_ in shots if s_['t0'] <= tv < s_['t1']), shots[-1])
        w = 9.0 if shot['name'] in ('crash', 'whip') else 4.2
        for p in CAM_KEYS:
            a = w * w * (tgt[p] - x[p]) - 2 * w * v[p]
            v[p] += a * dt
            x[p] += v[p] * dt
        c = {p: x[p] for p in CAM_KEYS}
        # drift: she is never framed dead still
        c['yaw'] += 9 * math.sin(tv * .31) + 4 * math.sin(tv * .73)
        c['h'] += .06 * math.sin(tv * .23)
        # orbit around her while she dances
        for k, (t0, t1) in enumerate(loops):
            if t0 - .2 <= tv <= t1 + 1.2:
                ph = ss((tv - t0) / max(.8, t1 - t0 + .8))
                c['yaw'] += 360 * ph * (1 if k % 2 == 0 else -1)
                c['h'] += .25 * math.sin(math.pi * ph)
        # beat: a short push-in and a roll kick on each kick drum
        bt = tv % (beat * 8)
        pulse = 0.0
        for kb in (0, 4, 6):
            age = bt - kb * beat
            if 0 <= age < .35:
                pulse = max(pulse, math.exp(-age * 9))
        c['d'] *= 1 - .045 * pulse
        c['roll'] += 1.6 * pulse * (1 if (int(tv / beat) // 2) % 2 else -1)
        c['d'] *= 1.12  # a little air: she moves inside a frame that never cuts
        c['w'] *= 1.12
        for p in CAM_KEYS:
            F['c'][p] = round(c[p], 4)
        F['c']['amp'] = round(F['c']['amp'] * .5, 5)


def ease(x, kind):
    x = min(1, max(0, x))
    if kind == 'out':
        return 1 - (1 - x) ** 3
    return 4 * x ** 3 if x < .5 else 1 - (-2 * x + 2) ** 3 / 2


def ss(x):
    x = min(1, max(0, x))
    return x * x * (3 - 2 * x)


# ───────────────────────── plan ─────────────────────────
def build_plan(opts, sentences, audio, sr, workdir, draft=False):
    lead, tail = float(opts['lead']), float(opts['tail'])
    dur = len(audio) / sr
    n = int(math.ceil((dur + lead + tail) * FPS))
    lips = lipsync(audio, sr, n, lead)
    events = build_events(opts, sentences)
    body = build_body(opts, sentences, dur, lead)
    # stretch the tail if the last move would be cut
    last_move = [s for s in body if not s['idle']]
    if last_move:
        lm = last_move[-1]
        end = lm['t0'] + (CLIPS[lm['name']]['dur'] if lm['name'] not in LOOP_MOVES else 0) + .5
        n = max(n, int(math.ceil(end * FPS)))
    lips += [dict(lips[-1], jaw=0, m0=0, m3=0, m4=0, m5=0, m6=0, m7=0, lvl=0)] * (n - len(lips))
    if opts['lips'] == 'text':
        lips = fuse_lips(lips, text_track(sentences, n, lead))
    faces = build_face(opts, sentences, lead)
    shots = build_shots(opts, sentences, dur, lead, body)
    spans = [(s['t0'], s['t1']) for s in sentences if 't0' in s]
    fx = []
    for s in sentences:
        for tok, tg, at in tok_tags(s):
            kind, name, d = parse_tag(tg)
            if kind == 'fx':
                fx.append({'t': at + lead, 'name': name, 'dur': d or {'flash': .12, 'glitch': .35, 'zoom': .45, 'shake': .6,
                                                                     'bw': 1.2, 'rgb': .5, 'strobe': .6}[name]})
    if opts['flash'] == 'on' and opts['camera'] != 'oneshot':
        for shot in shots[1:]:
            if shot['t0'] > .2:
                fx.append({'t': shot['t0'], 'name': 'flash', 'dur': .1, 'soft': True})
    # blinks + saccades (deterministic)
    rnd = np.random.default_rng(int(opts['seed']) + 5)
    blinks, t = [], .8
    while t < n / FPS:
        blinks.append(t)
        t += float(rnd.uniform(1.6, 4.8)) - (1.2 if rnd.random() < .18 else 0)
    sacs, t = [], 0
    while t < n / FPS:
        sacs.append((t, float(rnd.uniform(-.06, .06)), float(rnd.uniform(-.03, .03))))
        t += float(rnd.uniform(.5, 2.4))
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
        emo = []
        winking = False
        for e in events:
            a = ss((ta - e['t0']) / .14) * ss((e['t1'] - ta) / .2)
            if a > 0:
                emo.append([e['name'], round(a * e['k'], 3), round(ta - e['t0'], 3)])
                winking |= e['name'] in ('wink', 'wink-r', 'blink')
        nod_ph += (1 / FPS) * (2.4 + L['jaw'] * 5.5)
        nod = (math.sin(nod_ph) * .6 + math.sin(nod_ph * .41) * .4) * L['jaw'] * .05
        bl = 0.0
        if not winking:
            for b0 in blinks:
                ph = (tv - b0) / .17
                if 0 <= ph < 1:
                    bl = ss(ph / .45) if ph < .45 else ss(1 - (ph - .45) / .55)
        sc = [0, 0]
        for st, y, p in sacs:
            if st <= tv:
                sc = [round(y, 3), round(p, 3)]
        flay = []
        for f in faces:
            if f['t0'] - .4 <= tv <= f['t1'] + .4:
                a = ss((tv - f['t0'] + .3) / .35) * ss((f['t1'] - tv + .3) / .4)
                if a > 0:
                    ft = tv - f['t0']
                    if f.get('loop'):
                        ft %= FACES[f['name']]['dur']
                    flay.append([f['name'], round(max(0, ft), 3), round(a * f['k'], 3), round(a * f['head'], 3)])
        shot = next((s_ for s_ in shots if s_['t0'] <= tv < s_['t1']), shots[-1])
        k = ease((tv - shot['t0']) / shot['dur'], shot['ease'])
        cam = {p: round(shot['a'][p] + (shot['b'][p] - shot['a'][p]) * k, 4) for p in shot['a']}
        amp = (.004 + .008 * L['lvl']) * shake_k
        fxa = {}
        for f in fx:
            age = tv - f['t']
            if 0 <= age < f['dur']:
                x = age / f['dur']
                if f['name'] == 'flash':
                    fxa['flash'] = max(fxa.get('flash', 0), (.22 if f.get('soft') else .8) * (1 - x))
                elif f['name'] == 'shake':
                    amp += .03 * (1 - x)
                else:
                    fxa[f['name']] = max(fxa.get(f['name'], 0), 1 - x if f['name'] in ('zoom', 'glitch', 'rgb') else 1)
        cam['n1'] = round(math.sin(tv * 11.3) * .6 + math.sin(tv * 17.7) * .4, 4)
        cam['n2'] = round(math.cos(tv * 9.1) * .6 + math.sin(tv * 23.1) * .4, 4)
        cam['amp'] = round(amp, 5)
        frames.append({
            'b': body_at(body, tv), 'f': flay, 'e': emo,
            'v': [round(L[k2], 4) for j, k2 in enumerate(('jaw', 'm0', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7'))],
            'sp': round(speak, 3), 'bl': round(bl, 3), 'sc': sc,
            'h': [round(nod, 4), round(math.sin(tv * .47) * .03 * speak, 4), round(math.sin(tv * .8) * .02 * speak, 4)],
            'c': cam, 'fx': fxa, 'ta': round(ta, 4)})
    if opts['camera'] == 'oneshot':
        oneshot_glide(frames, shots, body, opts)
    words = []
    for s in sentences:
        for tok in s['tokens']:
            if tok.get('w') and 't0' in tok:
                words.append({'w': tok['w'].replace('+', ''), 't0': round(tok['t0'], 3), 't1': round(tok['t1'], 3)})
    W, H = dims(opts, draft)
    plan = {'W': W, 'H': H, 'fps': FPS, 'n': n, 'frames': frames, 'words': words,
            'opts': {k: v for k, v in opts.items() if isinstance(v, (str, int, float))},
            'shots': [{'t0': s_['t0'], 'name': s_['name']} for s_ in shots],
            'moves': [{'t0': round(s_['t0'], 2), 'name': s_['name']} for s_ in body if s_['t0'] >= 0]}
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
        tmp = os.path.join(CACHE, 'music_tmp.wav')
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
    port = 8798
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
    src = open(args.script, encoding='utf-8').read() if os.path.exists(args.script) else args.script
    opts, sentences = parse_script(src)
    for kv in args.set or []:
        k, v = kv.split('=', 1)
        opts[k.strip().replace('-', '_')] = v.strip()
    setup(need_voice=opts['voice'] == 'piper', voice=opts['voice'])
    if not sentences:
        sys.exit('пустой сценарий')
    out = os.path.abspath(args.out or 'adriana.mp4')
    workdir = os.path.abspath(args.work or os.path.splitext(out)[0] + '_work')
    shutil.rmtree(os.path.join(workdir, 'frames'), ignore_errors=True)
    os.makedirs(os.path.join(workdir, 'frames'), exist_ok=True)
    t0 = time.time()
    log(f'{len(sentences)} фраз, голос: {opts["voice"]}')
    vpath, audio, sr = synth_all(opts, sentences, workdir)
    log(f'аудио {len(audio) / sr:.1f} с')
    if args.draft:
        opts['ss'] = '1'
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
    ap = argparse.ArgumentParser(description='ADRIANA — talking 3D girl video')
    sub = ap.add_subparsers(dest='cmd', required=True)
    sub.add_parser('setup')
    sub.add_parser('list', help='все теги')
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
        setup(need_voice=False, voice="adriana")
    elif a.cmd == 'list':
        print('ЭМОЦИИ  [имя] или [имя:сек]:', ' '.join(EMO))
        print('ДВИЖЕНИЯ [move:имя] (или просто [dance]):', ' '.join(k for k in MOVES if k.isascii()))
        print('  клипы целиком:', ' '.join(CLIPS))
        print('ЛИЦО [face:имя]:', ' '.join(f'{k}({v["label"]})' for k, v in FACES.items()))
        print('КАМЕРА [cam:имя]:', ' '.join(CAMS))
        print('ЭФФЕКТЫ:', ' '.join(FX))
    else:
        make(a)


if __name__ == '__main__':
    main()
