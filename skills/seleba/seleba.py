#!/usr/bin/env python3
"""
SELEBA — тема → сценарий → озвучка → 3D моушн-графика + ведущая → MP4 16:9 для YouTube.

  python3 seleba.py render JOB/plan.json [-o out.mp4]   # полный ролик
  python3 seleba.py stills JOB/plan.json                # контакт-лист: по кадру на каждый бит (проверка до рендера)
  python3 seleba.py voice  JOB/plan.json                # только озвучка + тайминги (JOB/voice.wav)
  python3 seleba.py clips                               # список клипов ведущей
  python3 seleba.py setup                               # проверить зависимости, скачать офлайн-голос

Формат plan.json — см. references/plan_format.md.
"""
import argparse, hashlib, json, math, os, re, shutil, socket, subprocess, sys, tarfile, threading, time, wave
import numpy as np

KIT = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.expanduser('~/.cache/seleba')
SR = 48000
FPS = 24


def log(*a):
    print('[seleba]', *a, flush=True)


# ───────────────────────── text helpers ─────────────────────────
VOW = 'аеёиоуыэюяaeiouy'


def syl(w):
    return max(1, sum(ch in VOW for ch in w.lower()))


def clean_tts(t):
    t = t.replace('+', '')                      # ударения Piper
    t = re.sub(r'\[[^\]]*\]', '', t)            # [пометки режиссёра]
    return re.sub(r'\s+', ' ', t).strip()


def word_times(text, t0, t1):
    ws = clean_tts(text).split()
    if not ws:
        return []
    sy = [syl(w) + (1.5 if re.search(r'[,.!?…:;—]$', w) else 0) for w in ws]
    tot = sum(sy)
    out, t = [], t0
    for w, s in zip(ws, sy):
        out.append([re.sub(r'[^\wа-яё]', '', w.lower()), round(t, 3)])
        t += (t1 - t0) * s / tot
    return out


# ───────────────────────── wav io ─────────────────────────
def read_audio(path):
    """any audio → mono float32 @ SR via ffmpeg"""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768


def write_wav(path, a, sr=SR, ch=1):
    with wave.open(path, 'wb') as w:
        w.setnchannels(ch)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes((np.clip(a, -1, 1) * 32767).astype(np.int16).tobytes())


def trim(a, thr=0.02):
    env = np.abs(a)
    idx = np.where(env > thr * max(1e-6, env.max()))[0]
    if not len(idx):
        return a
    return a[max(0, idx[0] - int(.02 * SR)):min(len(a), idx[-1] + int(.06 * SR))]


# ───────────────────────── TTS engines ─────────────────────────
def tts_google(text, o):
    """Google Cloud Text-to-Speech. Key: env GOOGLE_TTS_API_KEY (or GOOGLE_API_KEY), or injected by the network proxy."""
    import urllib.request
    key = os.environ.get('GOOGLE_TTS_API_KEY') or os.environ.get('GOOGLE_API_KEY') or 'proxy-injected'
    voice = o.get('voice_name') or 'ru-RU-Wavenet-A'
    body = {'input': {'text': text}, 'voice': {'languageCode': o.get('lang_code', 'ru-RU'), 'name': voice},
            'audioConfig': {'audioEncoding': 'LINEAR16', 'sampleRateHertz': 24000, 'speakingRate': float(o.get('speed', 1.08)),
                            'pitch': float(o.get('pitch', 0))}}
    req = urllib.request.Request('https://texttospeech.googleapis.com/v1/text:synthesize', data=json.dumps(body).encode(),
                                 headers={'Content-Type': 'application/json', 'x-goog-api-key': key})
    with urllib.request.urlopen(req, timeout=60) as r:
        import base64
        data = base64.b64decode(json.loads(r.read())['audioContent'])
    tmp = os.path.join(CACHE, 'g.wav')
    open(tmp, 'wb').write(data)
    return read_audio(tmp)


def tts_gtts(text, o):
    from gtts import gTTS
    tmp = os.path.join(CACHE, 'g.mp3')
    gTTS(text, lang=o.get('lang', 'ru'), tld=o.get('tld', 'com')).save(tmp)
    a = read_audio(tmp)
    sp = float(o.get('speed', 1.15))  # gTTS говорит медленно — ускоряем без смены тона
    if abs(sp - 1) > .01:
        tmp2 = os.path.join(CACHE, 'g2.wav')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-filter:a', f'atempo={sp}', tmp2], check=True)
        a = read_audio(tmp2)
    return a


PIPER_URL = 'https://github.com/rhasspy/piper/releases/download/v0.0.2/voice-ru-irinia-medium.tar.gz'
_PIPER = None


def piper_path():
    for p in (os.path.join(CACHE, 'voice', 'ru-irinia-medium.onnx'), os.path.expanduser('~/.cache/lizie/voice/ru-irinia-medium.onnx')):
        if os.path.exists(p):
            return p
    os.makedirs(os.path.join(CACHE, 'voice'), exist_ok=True)
    log('скачиваю офлайн-голос Piper (ru irina, ~58 МБ)…')
    tgz = os.path.join(CACHE, 'voice.tgz')
    subprocess.run(['curl', '-sL', '-m', '300', '-o', tgz, PIPER_URL], check=True)
    with tarfile.open(tgz) as t:
        t.extractall(os.path.join(CACHE, 'voice'), filter='data')
    return os.path.join(CACHE, 'voice', 'ru-irinia-medium.onnx')


def tts_piper(text, o):
    global _PIPER
    sys.path.insert(0, os.path.join(KIT, 'engine'))
    from ru_g2p import g2p
    import onnxruntime as ort
    if _PIPER is None:
        p = piper_path()
        cfg = json.load(open(p + '.json'))
        so = ort.SessionOptions()
        so.log_severity_level = 3
        _PIPER = (ort.InferenceSession(p, so, providers=['CPUExecutionProvider']), cfg)
    sess, cfg = _PIPER
    I = cfg['phoneme_id_map']
    ph, _ = g2p(text)
    seq = list(I['^']) + list(I['_'])
    for p in ph:
        if p in I:
            seq += I[p] + I['_']
    seq += I['$']
    x = np.array([seq], dtype=np.int64)
    np.random.seed(7)
    a = sess.run(None, {'input': x, 'input_lengths': np.array([x.shape[1]], dtype=np.int64),
                        'scales': np.array([.6, 1 / float(o.get('speed', 1.05)), .8], dtype=np.float32)})[0].squeeze()
    sr0 = cfg['audio']['sample_rate']
    n = int(len(a) * SR / sr0)
    return np.interp(np.linspace(0, len(a) - 1, n), np.arange(len(a)), a).astype(np.float32)


ENGINES = {'google': tts_google, 'gtts': tts_gtts, 'piper': tts_piper}


def synth(text, o, engine):
    os.makedirs(os.path.join(CACHE, 'tts'), exist_ok=True)
    key = hashlib.md5(json.dumps([text, engine, o.get('voice_name'), o.get('speed')], ensure_ascii=False).encode()).hexdigest()
    cp = os.path.join(CACHE, 'tts', key + '.npy')
    if os.path.exists(cp):
        return np.load(cp)
    a = ENGINES[engine](clean_tts(text) if engine != 'piper' else text, o)
    a = trim(a)
    np.save(cp, a)
    return a


def pick_engine(o):
    want = o.get('engine', 'auto')
    order = [want] if want != 'auto' else ['google', 'gtts', 'piper']
    for e in order:
        try:
            synth('Проверка голоса.', o, e)
            log('голос:', e)
            return e
        except Exception as ex:  # noqa
            log(f'голос {e} недоступен: {str(ex)[:120]}')
    sys.exit('нет доступного движка озвучки')


# ───────────────────────── own voiceover alignment ─────────────────────────
def align_file(audio, beats):
    """split a user's voiceover into beats: sentences are matched to pauses by dynamic programming
    (each sentence's length should fit its syllables at the speaker's own rate; longer pauses are preferred as boundaries)"""
    k = int(.01 * SR)
    env = np.sqrt(np.convolve(audio ** 2, np.ones(k) / k, 'same'))[::k]
    thr = max(np.percentile(env, 30) * 1.8, env.max() * .04)
    sil = env < thr
    pauses = []
    i = 0
    while i < len(sil):
        if sil[i]:
            j = i
            while j < len(sil) and sil[j]:
                j += 1
            if j - i >= 10 and i > 0 and j < len(sil):
                pauses.append((i * .01, j * .01))
            i = j
        else:
            i += 1
    voiced = np.where(~sil)[0]
    t_start, t_end = voiced[0] * .01, voiced[-1] * .01
    # sentences, remembering which beat each belongs to
    sents = []
    for bi, b in enumerate(beats):
        parts = [x for x in re.split(r'(?<=[.!?…])\s+', clean_tts(b.get('say', ''))) if x.strip()] or ['a']
        for x in parts:
            sents.append((bi, sum(syl(w) for w in x.split()) or 1))
    ns, npz = len(sents), len(pauses)
    if npz < ns - 1:
        log('  мало пауз в озвучке — режу пропорционально слогам')
        syls = [s for _, s in sents]
        cum = np.cumsum(syls) / sum(syls)
        bnd = [(t_start + c * (t_end - t_start),) * 2 for c in cum[:-1]]
    else:
        rate = sum(s for _, s in sents) / max(1, (t_end - t_start) - sum(min(.4, b - a) for a, b in pauses))
        starts = [t_start] + [b for _, b in pauses]          # possible sentence starts (after pause idx-1)
        ends = [a for a, _ in pauses] + [t_end]                # possible sentence ends (at pause idx)
        plen = [b - a for a, b in pauses] + [0]
        INF = 1e18
        # D[q][p]: best cost with sentences 0..q-1 placed and sentence q-1 ending at pause p-1 (p=0 → nothing placed)
        D = np.full((ns + 1, npz + 2), INF)
        D[0][0] = 0
        back = np.zeros((ns + 1, npz + 2), int)
        W = 40
        for q in range(1, ns + 1):
            exp = sents[q - 1][1] / rate
            last = q == ns
            prange = [npz + 1] if last else range(q, npz + 1)
            for pe in prange:                                  # sentence ends at ends[pe-1]
                lo = max(0, pe - W)
                best, arg = INF, 0
                for ps in range(lo, pe):                       # previous sentence ended at pause ps-1 → starts at starts[ps]
                    if D[q - 1][ps] >= INF:
                        continue
                    d = ends[pe - 1] - starts[ps]
                    if d <= .05:
                        continue
                    c = D[q - 1][ps] + np.log(d / exp) ** 2 - (0 if last else min(1.2, plen[pe - 1]) * .8)
                    if c < best:
                        best, arg = c, ps
                D[q][pe], back[q][pe] = best, arg
        bnd = []
        q, pe = ns, npz + 1
        while q > 1:
            ps = back[q][pe]
            bnd.append(pauses[ps - 1])
            q, pe = q - 1, ps
        bnd = bnd[::-1]
    # beat spans = from start of its first sentence to end of its last sentence
    edges_s = [t_start] + [b for a, b in bnd]
    edges_e = [a for a, b in bnd] + [t_end]
    out = []
    for bi in range(len(beats)):
        idx = [n for n, (b2, _) in enumerate(sents) if b2 == bi]
        out.append((edges_s[idx[0]], edges_e[idx[-1]]))
    return out


# ───────────────────────── voice for the whole plan ─────────────────────────
def build_voice(plan, job):
    vo = plan.get('voice', {})
    beats = plan['beats']
    lead = .45
    if str(vo.get('engine', '')).startswith('file:'):
        path = os.path.join(job, vo['engine'][5:])
        a = read_audio(path)
        a = a / max(1e-6, np.abs(a).max()) * .9
        spans = align_file(a, [b for b in beats if b.get('say')])
        it = iter(spans)
        t = lead
        for b in beats:
            if b.get('say'):
                s0, s1 = next(it)
                b['t0'], b['t1'] = s0 + lead, s1 + lead
            else:
                b['t0'] = b['t1'] = t
            t = b['t1']
        audio = np.concatenate([np.zeros(int(lead * SR), np.float32), a])
    else:
        eng = pick_engine(vo)
        chunks = [np.zeros(int(lead * SR), np.float32)]
        t = lead
        for i, b in enumerate(beats):
            say = b.get('say', '').strip()
            if say:
                a = synth(say, vo, eng)
                b['t0'], b['t1'] = t, t + len(a) / SR
                chunks.append(a)
                t += len(a) / SR
                log(f'  голос {i + 1}/{len(beats)}: {say[:70]}')
            else:
                d = float(b.get('dur', 2.0))
                b['t0'], b['t1'] = t, t + d
                chunks.append(np.zeros(int(d * SR), np.float32))
                t += d
            gap = float(b.get('gap', vo.get('gap', .22)))
            chunks.append(np.zeros(int(gap * SR), np.float32))
            t += gap
        audio = np.concatenate(chunks)
        audio = audio / max(1e-6, np.abs(audio).max()) * .9
    # scene windows
    for i, b in enumerate(beats):
        b['i'] = i
        b['s'] = 0.0 if i == 0 else round(b['t0'] - .12, 3)
        b['words'] = word_times(b.get('say', ''), b['t0'], b['t1'])
    for i, b in enumerate(beats):
        b['e'] = beats[i + 1]['s'] if i + 1 < len(beats) else b['t1'] + float(b.get('hold', 1.2))
        if i + 1 < len(beats) and b['e'] - b['s'] < .6:
            log(f'  ⚠ бит {i} короткий ({b["e"] - b["s"]:.2f} c) — добавь текст или "dur"')
    total = beats[-1]['e']
    write_wav(os.path.join(job, 'voice.wav'), audio)
    return total


# ───────────────────────── media ─────────────────────────
def collect_refs(x, out):
    if isinstance(x, str):
        if x.startswith('clip:') or x.startswith('img:'):
            out.add(x)
    elif isinstance(x, list):
        for v in x:
            collect_refs(v, out)
    elif isinstance(x, dict):
        for v in x.values():
            collect_refs(v, out)
    return out


def probe(path):
    r = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'json', path],
                                  capture_output=True, text=True).stdout)['streams'][0]
    return r['width'], r['height']


def prepare_media(plan, job):
    refs = collect_refs(plan['beats'], set())
    for d in ('clip:host_lambo_b', 'clip:host_lambo_c', 'clip:host_lambo_d', 'clip:host_lambo_e', 'clip:host_toilet_a', 'clip:host_toilet_b',
              'clip:host_crowd_kiss', 'clip:host_lambo_monkey'):
        refs.add(d)  # used as defaults by several scenes
    media = {}
    for ref in sorted(refs):
        kind, name = ref.split(':', 1)
        if kind == 'clip':
            src = None
            for c in (os.path.join(job, 'media', name), os.path.join(job, 'media', name + '.mp4'), os.path.join(job, 'media', name + '.mov'),
                      os.path.join(KIT, 'assets', 'clips', name + '.mp4')):
                if os.path.exists(c):
                    src = c
                    break
            if not src:
                sys.exit(f'нет клипа {ref}: положи файл в {job}/media/ или выбери из `seleba.py clips`')
            w, h = probe(src)
            safe = re.sub(r'[^\w-]', '_', name)
            fdir = os.path.join(job, 'fr', safe)
            if not os.path.exists(os.path.join(fdir, '0001.jpg')):
                os.makedirs(fdir, exist_ok=True)
                sc = 'scale=1280:-2' if w >= h else 'scale=-2:1280'
                subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-vf', f'fps={FPS},{sc}:flags=lanczos', '-q:v', '3', os.path.join(fdir, '%04d.jpg')], check=True)
            n = len([f for f in os.listdir(fdir) if f.endswith('.jpg')])
            media[ref] = {'type': 'clip', 'dir': f'../fr/{safe}', 'n': n, 'w': w, 'h': h}
        else:
            src = name if os.path.isabs(name) else os.path.join(job, 'media', name)
            if not os.path.exists(src):
                src = os.path.join(KIT, 'assets', 'images', name)
            if not os.path.exists(src):
                sys.exit(f'нет картинки {ref}')
            os.makedirs(os.path.join(job, 'img'), exist_ok=True)
            safe = re.sub(r'[^\w.-]', '_', os.path.basename(name))
            dst = os.path.join(job, 'img', safe)
            if not os.path.exists(dst):
                shutil.copy(src, dst)
            from PIL import Image
            with Image.open(dst) as im:
                w, h = im.size
            media[ref] = {'type': 'img', 'url': f'../img/{safe}', 'w': w, 'h': h}
    return media


# ───────────────────────── page + renderer ─────────────────────────
def prep_job(plan_path, voice=True):
    job = os.path.dirname(os.path.abspath(plan_path))
    plan = json.load(open(plan_path))
    for name, dst in (('engine', os.path.join(KIT, 'engine')), ('assets', os.path.join(KIT, 'assets'))):
        p = os.path.join(job, name)
        if not os.path.exists(p):
            os.symlink(dst, p)
    total = build_voice(plan, job)
    plan['media'] = prepare_media(plan, job)
    plan['fps'] = FPS
    plan['total'] = total
    open(os.path.join(job, 'plan.js'), 'w').write('window.PLAN=' + json.dumps(plan, ensure_ascii=False) + ';\n')
    json.dump(plan, open(os.path.join(job, 'plan.timed.json'), 'w'), ensure_ascii=False, indent=1)
    log(f'бит: {len(plan["beats"])}, длительность {total:.1f} c')
    return job, plan


def free_port():
    s = socket.socket()
    s.bind(('127.0.0.1', 0))
    p = s.getsockname()[1]
    s.close()
    return p


def serve(job):
    port = free_port()
    p = subprocess.Popen([sys.executable, '-m', 'http.server', str(port), '--bind', '127.0.0.1'], cwd=job,
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(.8)
    return p, port


def render_frames(job, port, frames, out, workers):
    os.makedirs(out, exist_ok=True)
    todo = [f for f in frames if not os.path.exists(os.path.join(out, f'{f:05d}.jpg'))]
    if not todo:
        return
    parts = [todo[i::workers] for i in range(workers)]
    procs = []
    for i, part in enumerate(parts):
        if not part:
            continue
        lf = os.path.join(job, f'render_{i}.txt')
        open(lf, 'w').write(','.join(map(str, part)))
        procs.append(subprocess.Popen(['node', os.path.join(KIT, 'engine', 'run.cjs'), f'http://127.0.0.1:{port}/engine/index.html', lf, out]))
    t0 = time.time()
    while any(p.poll() is None for p in procs):
        time.sleep(10)
        done = len(todo) - len([f for f in todo if not os.path.exists(os.path.join(out, f'{f:05d}.jpg'))])
        el = time.time() - t0
        log(f'  кадры {done}/{len(todo)}  ~{(len(todo) - done) * el / max(1, done) / 60:.1f} мин осталось')
    bad = [p.returncode for p in procs if p.returncode]
    missing = [f for f in todo if not os.path.exists(os.path.join(out, f'{f:05d}.jpg'))]
    if missing:
        log(f'  {len(missing)} кадров не отрисовались (коды {bad}) — дорисовываю')
        render_frames(job, port, missing, out, max(1, workers // 2))


# ───────────────────────── audio: music + sfx + voice ─────────────────────────
rng = np.random.default_rng(1)


def t_(d):
    return np.arange(int(d * SR)) / SR


def env(d, a=.005, r=None):
    t = t_(d)
    return np.minimum(1, t / a) * np.exp(-t / (r or d / 4))


def noise(d):
    return rng.uniform(-1, 1, int(d * SR))


def lp(x, k=8):
    c = np.cumsum(np.insert(x, 0, 0))
    return np.concatenate([(c[k:] - c[:-k]) / k, np.zeros(k - 1)])


def sine(f, d):
    t = t_(d)
    f = np.full(t.shape, f) if np.ndim(f) == 0 else f[:len(t)]
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def place(buf, s, t, g=1):
    o = int(t * SR)
    if o >= len(buf) or o < 0:
        return
    L = min(len(s), len(buf) - o)
    buf[o:o + L] += s[:L] * g


SFX = {}


def sfx_bank():
    d = .45
    SFX['hit'] = sine(np.linspace(110, 38, int(d * SR)), d) * env(d, .002, .12) + lp(noise(d), 3) * env(d, .001, .03) * .5
    d = .5
    SFX['whoosh'] = lp(noise(d), 20) * np.sin(np.pi * np.linspace(0, 1, int(d * SR))) ** 2 * .9
    d = .12
    SFX['pop'] = sine(np.linspace(300, 900, int(d * SR)), d) * env(d, .002, .04) * .6
    d = .35
    SFX['glitch'] = np.sign(noise(d)) * (rng.uniform(size=int(d * SR)) > .6) * env(d, .001, .12) * .35
    d = .6
    SFX['ding'] = (sine(1318, d) * .5 + sine(1760, d) * .35) * env(d, .002, .18) * .45
    d = 2.0
    SFX['riser'] = lp(noise(d), 6) * np.linspace(0, 1, int(d * SR)) ** 3 * .6
    d = 1.4
    SFX['bass'] = sine(np.linspace(70, 30, int(d * SR)), d) * env(d, .003, .45) * 1.1
    d = .8
    y = np.zeros(int(d * SR))
    for k in range(3):
        s = sine(2600 + k * 300, .25) * env(.25, .001, .06) * .35
        y[int(k * .09 * SR):int(k * .09 * SR) + len(s)] += s
    SFX['cash'] = y
    d = 1.0
    y = np.zeros(int(d * SR))
    for k in range(14):
        o = int(k * .07 * SR)
        s = lp(noise(.03), 2) * env(.03, .0005, .008) * .6
        y[o:o + len(s)] += s[:len(y) - o]
    SFX['type'] = y


SCENE_SFX = {'decrypt': 'type', 'tabs': 'pop', 'nodes': 'pop', 'scan': 'glitch', 'terrain': 'whoosh', 'iso': 'ding', 'orbit': 'whoosh', 'nosignal': 'bass', 'glitch': 'hit', 'end': 'bass'}


def music_bed(style, n, t_end):
    mus = np.zeros(n)
    if style == 'none':
        return mus
    K = sine(np.linspace(150, 45, int(.35 * SR)), .35) * env(.35, .002, .09)
    Hh = lp(noise(.05), 1) * env(.05, .001, .012) * .25
    bpm = {'upbeat': 118, 'dark': 96, 'industrial': 100, 'trap': 140}.get(style, 118)
    b = 60 / bpm
    t, k = 0.0, 0
    bassline = [55, 55, 65.4, 49]
    while t < t_end:
        if style == 'trap':
            if k % 4 in (0, 3) or (k % 8 == 6):
                place(mus, K, t, .9)
            for q in range(2):
                place(mus, Hh, t + q * b / 2, .8)
            place(mus, sine(np.linspace(55, 50, int(b * SR)), b) * env(b, .005, .35) * .35, t) if k % 4 == 0 else None
        elif style == 'dark':
            place(mus, K, t, .9)
            place(mus, sine(41.2, b) * np.sin(np.pi * np.linspace(0, 1, int(b * SR))) * .22, t)
            place(mus, Hh, t + b * .75, .6)
        elif style == 'industrial':
            place(mus, K, t, 1)
            place(mus, np.tanh(5 * sine(43.65 * (1 if (k // 8) % 2 == 0 else 1.19), b * .95)) * env(b * .95, .005, .25) * .22, t)
            if k % 2:
                place(mus, lp(noise(.18), 2) * env(.18, .001, .05) * .4, t)
        else:
            place(mus, K, t, .8)
            place(mus, Hh, t + b / 2, 1)
            if k % 2:
                place(mus, lp(noise(.1), 2) * env(.1, .001, .03) * .35, t)
            place(mus, np.tanh(2 * sine(bassline[(k // 4) % 4], b * .9)) * env(b * .9, .005, .15) * .25, t + b / 2)
        t += b
        k += 1
    e = int(t_end * SR)
    mus[e:e + SR] *= np.linspace(1, 0, len(mus[e:e + SR]))
    mus[e + SR:] = 0
    return mus


def mix_audio(plan, job):
    sfx_bank()
    total = plan['total']
    n = int(total * SR) + SR
    vo = read_audio(os.path.join(job, 'voice.wav'))
    voB = np.zeros(n)
    voB[:min(n, len(vo))] = vo[:n]
    fx = np.zeros(n)
    for b in plan['beats'][1:]:
        place(fx, SFX['whoosh'], b['s'] - .25, .8)
        place(fx, SFX['hit'], b['s'] + .03, .7)
        sf = b.get('sfx') or SCENE_SFX.get(b.get('scene'))
        if sf and sf in SFX:
            place(fx, SFX[sf], b['t0'] + .05, .7)
    music = plan.get('music', 'upbeat')
    mus = music_bed(music, n, plan['beats'][-1]['s'] + .3 if len(plan['beats']) > 1 else total)
    k = int(.05 * SR)
    a = np.abs(voB)
    c = np.cumsum(np.insert(a, 0, 0))
    ev = np.concatenate([(c[k:] - c[:-k]) / k, np.zeros(k - 1)])
    duck = 1 - .5 * np.clip(ev / .05, 0, 1)
    m = voB + mus * .3 * duck + fx * .42
    ax = np.abs(m)
    m = np.where(ax > .9, np.sign(m) * (.9 + .1 * np.tanh((ax - .9) / .1)), m)[:int(total * SR)]
    path = os.path.join(job, 'all.wav')
    write_wav(path, np.repeat(m[:, None], 2, 1).reshape(-1), ch=2)
    # loudness to ~ -14 LUFS for YouTube
    out = os.path.join(job, 'all_norm.wav')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', path, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', str(SR), out], check=True)
    return out


def encode(job, frames_dir, audio, out, total, max_mb=95):
    vk = int(min(6000, (max_mb * 8 * 1000 / total) - 170))
    log(f'кодирую {vk} kbps (2 прохода, ≤{max_mb} МБ)')
    base = ['ffmpeg', '-v', 'error', '-y', '-framerate', str(FPS), '-i', os.path.join(frames_dir, '%05d.jpg')]
    subprocess.run(base + ['-c:v', 'libx264', '-preset', 'medium', '-b:v', f'{vk}k', '-pass', '1', '-passlogfile', os.path.join(job, 'pass'),
                           '-pix_fmt', 'yuv420p', '-an', '-f', 'mp4', '/dev/null'], check=True)
    subprocess.run(base + ['-i', audio, '-c:v', 'libx264', '-preset', 'medium', '-b:v', f'{vk}k', '-maxrate', f'{int(vk * 1.6)}k', '-bufsize', f'{vk * 2}k',
                           '-pass', '2', '-passlogfile', os.path.join(job, 'pass'), '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k',
                           '-shortest', '-movflags', '+faststart', out], check=True)
    log(f'готово: {out} ({os.path.getsize(out) / 1e6:.1f} МБ)')


# ───────────────────────── commands ─────────────────────────
def cmd_render(a):
    job, plan = prep_job(a.plan)
    frames = list(range(int(math.ceil(plan['total'] * FPS))))
    srv, port = serve(job)
    try:
        out_dir = os.path.join(job, 'frames')
        if a.fresh and os.path.exists(out_dir):
            shutil.rmtree(out_dir)
        render_frames(job, port, frames, out_dir, a.workers)
    finally:
        srv.terminate()
    audio = mix_audio(plan, job)
    out = a.out or os.path.join(job, re.sub(r'\W+', '_', plan.get('title', 'seleba')).strip('_') + '.mp4')
    encode(job, os.path.join(job, 'frames'), audio, out, plan['total'], a.max_mb)


def cmd_stills(a):
    job, plan = prep_job(a.plan)
    fr = []
    for b in plan['beats']:
        t = b['t0'] + (b['t1'] - b['t0']) * .7 if b['t1'] > b['t0'] else (b['s'] + b['e']) / 2
        fr.append(int(min(t, b['e'] - .3) * FPS))
    srv, port = serve(job)
    out = os.path.join(job, 'stills')
    shutil.rmtree(out, ignore_errors=True)
    try:
        render_frames(job, port, fr, out, min(a.workers, 4))
    finally:
        srv.terminate()
    cols = 4
    lst = sorted(os.listdir(out))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-pattern_type', 'glob', '-i', os.path.join(out, '*.jpg'), '-vf',
                    f'scale=480:-1,tile={cols}x{math.ceil(len(lst) / cols)}:padding=6', os.path.join(job, 'stills.jpg')], check=True)
    log('контакт-лист:', os.path.join(job, 'stills.jpg'))


def cmd_voice(a):
    prep_job(a.plan)


def cmd_clips(a):
    d = json.load(open(os.path.join(KIT, 'assets', 'clips.json')))
    for k, v in d.items():
        print(f'clip:{k:22s} {v["fmt"]:5s} {v["place"]} — {v["does"]} [{v["mood"]}]')


def cmd_setup(a):
    os.makedirs(CACHE, exist_ok=True)
    for mod in ('numpy', 'onnxruntime', 'PIL'):
        try:
            __import__(mod)
        except ImportError:
            subprocess.run([sys.executable, '-m', 'pip', 'install', '-q', '--break-system-packages', {'PIL': 'pillow'}.get(mod, mod)])
    try:
        import gtts  # noqa
    except ImportError:
        subprocess.run([sys.executable, '-m', 'pip', 'install', '-q', '--break-system-packages', 'gTTS'])
    r = subprocess.run(['node', '-e', "require('playwright');console.log('ok')"], capture_output=True, text=True)
    log('playwright:', r.stdout.strip() or r.stderr.strip()[:200])
    piper_path()
    log('setup ok')


def main():
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest='cmd', required=True)
    for name in ('render', 'stills', 'voice'):
        p = sp.add_parser(name)
        p.add_argument('plan')
        p.add_argument('-o', '--out')
        p.add_argument('--workers', type=int, default=max(2, (os.cpu_count() or 4)))
        p.add_argument('--fresh', action='store_true', help='перерисовать все кадры')
        p.add_argument('--max-mb', type=float, default=92)
    sp.add_parser('clips')
    sp.add_parser('setup')
    a = ap.parse_args()
    {'render': cmd_render, 'stills': cmd_stills, 'voice': cmd_voice, 'clips': cmd_clips, 'setup': cmd_setup}[a.cmd](a)


if __name__ == '__main__':
    main()
