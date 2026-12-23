#!/usr/bin/env python3
"""UNRL STUDIO — новые движки для Лизи, Адрианы и GoCrazy.
  studio.py setup [blender godot rhubarb js manim mocap motion-canvas | all]
  studio.py make adriana|lizie script.txt -o out.mp4 [--engine blender|godot|three] [--stills] [--quality fast|good|max]
  studio.py doctor · frames · moves · mocap · import-anim · lipsync · alpha · manim · mc · gocrazy
"""
import argparse, glob, importlib.util, json, os, shutil, subprocess, sys, time, zipfile

HERE = os.path.dirname(os.path.realpath(__file__))
HOME = os.path.expanduser(os.environ.get('STUDIO_HOME', '~/studio'))
NM = os.path.join(HOME, 'js', 'node_modules')
BPY = os.path.join(HOME, 'venv', 'bin', 'python')
MANIM = os.path.join(HOME, 'manimenv', 'bin', 'manim')
MOCAP = os.path.join(HOME, 'mocapenv', 'bin', 'python')
GODOT_V, RHUB_V = '4.5-stable', '1.14.0'
GODOT = os.path.join(HOME, 'dl', 'godot', f'Godot_v{GODOT_V}_linux.x86_64')
RHUB = os.path.join(HOME, 'dl', 'rhubarb', f'Rhubarb-Lip-Sync-{RHUB_V}-Linux', 'rhubarb')
KITS = {'adriana': ('~/adriana-kit', 'adriana'), 'lizie': ('~/lizie-kit', 'lizie')}


def log(*a):
    print('[studio]', *a, flush=True)


def run(cmd, quiet=None, **kw):
    """quiet: keep only lines with one of these marks (the tail is shown if the command fails)"""
    env = {**os.environ, 'STUDIO_NODE_MODULES': NM, 'PYTHONWARNINGS': 'ignore', **kw.pop('env', {})}
    if quiet is None:
        return subprocess.run(cmd, check=True, env=env, **kw)
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors='replace', env=env, **kw)
    tail = []
    for line in p.stdout:
        tail = (tail + [line])[-25:]
        if any(q in line for q in quiet):
            print(line, end='', flush=True)
    if p.wait():
        sys.exit(f'[studio] упало: {os.path.basename(cmd[0])}\n' + ''.join(tail))


# ───────── setup ─────────
def fetch(url, dst):
    os.makedirs(dst, exist_ok=True)
    z = os.path.join(dst, 'dl.zip')
    run(['curl', '-fsSL', '--retry', '3', '-o', z, url])
    with zipfile.ZipFile(z) as f:
        f.extractall(dst)
    os.remove(z)


def kit(who):
    d = os.path.expanduser(KITS[who][0])
    if not os.path.isdir(d):
        run(['git', 'clone', '-q', '--depth', '1', '--branch', who, 'https://github.com/unrllq/cc', d])
    return d


def venv(d, *pkgs, py=None):
    if not os.path.exists(os.path.join(d, 'bin', 'python')):
        run(['uv', 'venv', '-q', '-p', py, d] if py and shutil.which('uv') else [sys.executable, '-m', 'venv', d])
    if py and shutil.which('uv'):
        run(['uv', 'pip', 'install', '-q', '-p', os.path.join(d, 'bin', 'python'), *pkgs])
    else:
        run([os.path.join(d, 'bin', 'python'), '-m', 'pip', 'install', '-q', *pkgs])


def apt(*p):
    if shutil.which('apt-get') and os.geteuid() == 0:
        subprocess.run('apt-get update -qq; DEBIAN_FRONTEND=noninteractive apt-get install -y -qq ' + ' '.join(p) + ' >/dev/null 2>&1', shell=True)


def have(p):
    return {'blender': bool(glob.glob(HOME + '/venv/lib/python*/site-packages/bpy')), 'godot': os.path.exists(GODOT), 'rhubarb': os.path.exists(RHUB),
            'js': os.path.isdir(NM + '/gsap') and os.path.isdir(NM + '/@gltf-transform/core'), 'manim': os.path.exists(MANIM),
            'mocap': os.path.exists(MOCAP) and os.path.exists(HOME + '/dl/pose.task'), 'motion-canvas': os.path.isdir(HOME + '/mc/node_modules/@motion-canvas/core')}[p]


def setup(what):
    allp = ['js', 'blender', 'godot', 'rhubarb', 'manim', 'mocap', 'motion-canvas']
    for p in allp if 'all' in what else what:
        if p not in allp:
            sys.exit(f'не знаю «{p}», есть: ' + ' '.join(allp))
        if have(p):
            continue
        log('ставлю', p)
        t = time.time()
        if p == 'js':
            os.makedirs(HOME + '/js', exist_ok=True)
            shutil.copy(HERE + '/engine/package.json', HOME + '/js/package.json')
            run(['npm', 'i', '--no-fund', '--no-audit', '--silent'], cwd=HOME + '/js')
        elif p == 'blender':
            if not sys.version_info[:2] == (3, 13) and not shutil.which('uv'):
                sys.exit('для модуля Blender нужен Python 3.13 (или uv)')
            venv(HOME + '/venv', 'bpy==5.3.1', 'numpy', py=None if sys.version_info[:2] == (3, 13) else '3.13')
        elif p == 'godot':
            apt('libegl1', 'libgl1-mesa-dri', 'mesa-vulkan-drivers', 'xvfb')
            fetch(f'https://github.com/godotengine/godot/releases/download/{GODOT_V}/Godot_v{GODOT_V}_linux.x86_64.zip', HOME + '/dl/godot')
            os.chmod(GODOT, 0o755)
        elif p == 'rhubarb':
            fetch(f'https://github.com/DanielSWolf/rhubarb-lip-sync/releases/download/v{RHUB_V}/Rhubarb-Lip-Sync-{RHUB_V}-Linux.zip', HOME + '/dl/rhubarb')
            os.chmod(RHUB, 0o755)
        elif p == 'manim':
            apt('libcairo2-dev', 'libpango1.0-dev', 'pkg-config', 'python3-dev', 'python3.12-dev')
            venv(HOME + '/manimenv', 'manim', py='3.12')
        elif p == 'mocap':
            apt('libgles2', 'libegl1')
            venv(HOME + '/mocapenv', 'mediapipe', 'numpy', py='3.12')
            os.makedirs(HOME + '/dl', exist_ok=True)
            run(['curl', '-fsSL', '-o', HOME + '/dl/pose.task', 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/latest/pose_landmarker_heavy.task'])
        elif p == 'motion-canvas':
            shutil.copytree(HERE + '/motion-canvas', HOME + '/mc', dirs_exist_ok=True)
            run(['npm', 'i', '--no-fund', '--no-audit', '--silent'], cwd=HOME + '/mc')
        log(f'{p}: готово за {time.time() - t:.0f} с')


def gpu():
    return sys.platform != 'linux' or bool(glob.glob('/dev/nvidia0') + glob.glob('/dev/dri/renderD*'))


# ───────── girls ─────────
QUALITY = {'fast': (8, .5), 'good': (12, .667), 'max': (48, 1.0)}      # samples, scale of the 3D layer (subtitles are always full-res)


def make(a):
    d = kit(a.who)
    sys.path.insert(0, d)
    spec = importlib.util.spec_from_file_location(a.who, f'{d}/{a.who}.py')
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    if a.who == 'adriana':
        load_moves(m)
    if a.engine != 'three':
        setup(['js', a.engine])
        m.render = lambda work, frames=None, workers=None: render(m, d, a, work, frames)
    if a.lips == 'rhubarb' or a.arkit:
        patch_plan(m, a)
    m.make(argparse.Namespace(script=a.script, out=a.out, work=a.work, stills=a.stills, shotcheck=a.shotcheck, draft=a.draft, workers=None, set=a.set))


def render(m, d, a, work, frames):
    plan = json.load(open(work + '/plan.json'))
    if plan.get('scene'):
        sys.exit('[studio] локации Лизи (@scene) пока умеет только старый движок: --engine three')
    os.makedirs(m.CACHE + '/jobs', exist_ok=True)
    link = f'{m.CACHE}/jobs/{os.path.basename(work)}'
    if os.path.islink(link):
        os.remove(link)
    os.symlink(work, link)
    fl = ','.join(map(str, frames)) if frames else '-'
    br = ['node', HERE + '/engine/bridge.mjs']
    job = 'jobs/' + os.path.basename(work)
    s, k = QUALITY[a.quality]
    stamp = json.dumps([fl, a.engine, a.quality, a.stage, m_hash(work + '/plan.json')])
    if not (os.path.exists(work + '/raw.stamp') and open(work + '/raw.stamp').read() == stamp):      # same job → resume, new job → clean start
        shutil.rmtree(work + '/raw', ignore_errors=True)
        open(work + '/raw.stamp', 'w').write(stamp)
    run(br + ['bake', d, m.CACHE, job, work, fl])
    if a.engine == 'blender':
        cmd = [BPY, HERE + '/blender/render.py', work, '--samples', str(a.samples or s), '--scale', str(a.scale or k), '--stage', a.stage, '--engine', 'eevee' if a.eevee else 'cycles']
        cmd += ['--blend', a.blend] if a.blend else []
        cmd += ['--fbx', a.fbx] if a.fbx else []
        run(cmd, quiet=['[blender]', 'Error'])
    else:
        cmd = [GODOT, '--path', HERE + '/godot', '--rendering-method', 'forward_plus' if gpu() else 'gl_compatibility', '--audio-driver', 'Dummy', '--', work, str(a.scale or 1.0)]
        run((['xvfb-run', '-a'] if not os.environ.get('DISPLAY') and sys.platform == 'linux' else []) + cmd, quiet=['[godot]', 'ERROR'])
    n = len(glob.glob(work + '/raw/f?????.png'))
    want = len(frames) if frames else plan['n']
    if n < want:
        sys.exit(f'[studio] отрендерено {n} из {want} кадров')
    run(br + ['post', d, m.CACHE, job, work, fl, '3'])


def m_hash(p):
    import hashlib
    return hashlib.md5(open(p, 'rb').read()).hexdigest()


def load_moves(m):
    """own moves from `mocap` / `import-anim`: names for the script tags, data for the bridge"""
    sys.path.insert(0, HERE)
    import extras
    p, b = extras.merged_body(sys.modules[__name__], m.KIT)
    m.CLIPS.update({k: {'dur': v['dur']} for k, v in b['clips'].items()})
    os.environ['STUDIO_BODY'] = p


# ───────── lips / face data ─────────
RH = {'X': {}, 'A': {'m1': 1}, 'B': {'jaw': .15, 'm5': .5, 'm6': .4}, 'C': {'jaw': .5, 'm0': .4, 'm5': .25}, 'D': {'jaw': .95, 'm0': .75},
      'E': {'jaw': .5, 'm3': .5, 'm0': .15}, 'F': {'jaw': .25, 'm3': .7, 'm4': .5}, 'G': {'jaw': .12, 'm2': 1}, 'H': {'jaw': .35, 'm7': .6}}
CH = ('jaw', 'm0', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7')


def rhubarb(audio):
    setup(['rhubarb'])
    wav = os.path.join(HOME, 'lips.wav')
    run(['ffmpeg', '-y', '-loglevel', 'error', '-i', audio, '-ac', '1', '-ar', '16000', wav])
    r = subprocess.run([RHUB, '-q', '-r', 'phonetic', '-f', 'json', '--extendedShapes', 'GHX', wav], capture_output=True, text=True, check=True)
    return json.loads(r.stdout)['mouthCues']


def lip_tracks(cues, n, fps, lead):
    out = []
    for i in range(n):
        v = dict.fromkeys(CH, 0.0)
        for j in range(-2, 3):                                  # small window = co-articulation
            t = i / fps - lead + j * .018
            c = next((c for c in cues if c['start'] <= t < c['end']), None)
            for k, x in RH[c['value'] if c else 'X'].items():
                v[k] += x / 5
        out.append([round(v[k], 4) for k in CH])
    return out


def read_arkit(path):
    """Live Link Face / MetaHuman / Audio2Face csv or json → [{shape: weight}], fps"""
    if path.endswith('.json'):
        j = json.load(open(path))
        names, rows, fps = j['facsNames'], j['weightMat'], j.get('exportFps', 30)
    else:
        import csv
        r = list(csv.reader(open(path, encoding='utf-8-sig')))
        names, rows, fps = r[0], [[float(x) if x.replace('.', '', 1).replace('-', '').replace('e', '').isdigit() else 0 for x in q] for q in r[1:] if q], 60
        if 'timeCode' in names:
            ti = names.index('timeCode')
            tt = [float(q[ti]) for q in r[1:] if q]
            fps = (len(tt) - 1) / max(1e-6, tt[-1] - tt[0])
        if 'Timecode' in names:                                    # HH:MM:SS:FF.sub → the biggest frame number gives the rate
            ff = [int(float(q[0].split(':')[3])) for q in r[1:] if q and q[0].count(':') == 3]
            fps = next((x for x in (24, 25, 30, 60) if ff and max(ff) < x), 60)
    fix = lambda s: s.split('.')[-1][:1].lower() + s.split('.')[-1][1:]
    return [{fix(n): float(v) for n, v in zip(names, row) if abs(float(v)) > .004} for row in rows], float(fps)


def patch_plan(m, a):
    orig, state = m.build_plan, {}

    def bp(opts, sentences, audio, sr, workdir, draft=False):
        plan = orig(opts, sentences, audio, sr, workdir, draft=draft)
        lead = float(opts['lead'])
        if a.lips == 'rhubarb':
            wav = workdir + '/lips_in.wav'
            m.write_wav(wav, audio, sr)
            for F, v in zip(plan['frames'], lip_tracks(rhubarb(wav), plan['n'], plan['fps'], lead)):
                F['v'] = v
        if a.arkit:
            if a.who != 'adriana':
                sys.exit('[studio] --arkit работает с Адрианой: у Лизи нет карты ARKit')
            rows, fps = read_arkit(a.arkit)
            for i, F in enumerate(plan['frames']):
                k = int(round((i / plan['fps'] - lead) * fps))
                if 0 <= k < len(rows):
                    F['ak'], F['sp'], F['v'] = rows[k], 0, [0] * 9
        json.dump(plan, open(workdir + '/plan.json', 'w'), ensure_ascii=False, separators=(',', ':'))
        return plan
    m.build_plan = bp


# ───────── cli ─────────
def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    s = ap.add_subparsers(dest='cmd', required=True)
    x = s.add_parser('setup'); x.add_argument('what', nargs='*', default=['js', 'blender', 'godot', 'rhubarb'])
    s.add_parser('doctor')
    x = s.add_parser('make'); x.add_argument('who', choices=KITS); x.add_argument('script'); x.add_argument('-o', '--out', required=True); x.add_argument('--work')
    x.add_argument('--engine', choices=['blender', 'godot', 'three'], default='blender'); x.add_argument('--quality', choices=QUALITY, default='good')
    x.add_argument('--stage', choices=['auto', 'none', 'studio', 'neon'], default='auto'); x.add_argument('--samples', type=int); x.add_argument('--scale', type=float)
    x.add_argument('--eevee', action='store_true', help='быстрый рендер Blender, только с видеокартой')
    x.add_argument('--stills', action='store_true'); x.add_argument('--shotcheck', action='store_true'); x.add_argument('--draft', action='store_true')
    x.add_argument('--set', action='append'); x.add_argument('--lips', choices=['kit', 'rhubarb'], default='kit'); x.add_argument('--arkit', help='csv/json лица: Audio2Face, Live Link Face, MetaHuman')
    x.add_argument('--blend', help='сохранить проект .blend'); x.add_argument('--fbx', help='сохранить FBX для Unreal / Cascadeur')
    x = s.add_parser('lipsync', help='звук → json форм рта'); x.add_argument('audio'); x.add_argument('-o', '--out')
    x = s.add_parser('alpha', help='кадры готового рендера → ProRes 4444 с прозрачностью для After Effects'); x.add_argument('work'); x.add_argument('-o', '--out', required=True)
    x = s.add_parser('moves', help='библиотека движений → один GLB для Godot/Blender'); x.add_argument('-o', '--out', required=True); x.add_argument('--only')
    x = s.add_parser('mocap', help='видео с человеком → движение Адрианы'); x.add_argument('video'); x.add_argument('--name', required=True); x.add_argument('--start', type=float, default=0); x.add_argument('--dur', type=float, default=10)
    x = s.add_parser('import-anim', help='FBX/BVH (Mixamo, Rokoko, DeepMotion, Move AI, Cascadeur) → движение Адрианы'); x.add_argument('file'); x.add_argument('--name', required=True)
    x = s.add_parser('manim'); x.add_argument('args', nargs=argparse.REMAINDER)
    x = s.add_parser('mc'); x.add_argument('args', nargs=argparse.REMAINDER)
    x = s.add_parser('gocrazy'); x.add_argument('args', nargs=argparse.REMAINDER)
    if len(sys.argv) > 1 and sys.argv[1] in ('manim', 'mc', 'gocrazy'):      # everything after goes to the tool untouched
        a = argparse.Namespace(cmd=sys.argv[1], args=sys.argv[2:])
    else:
        a = ap.parse_args()
    if a.cmd == 'setup':
        setup(a.what)
    elif a.cmd == 'doctor':
        for p in ('js', 'blender', 'godot', 'rhubarb', 'manim', 'mocap', 'motion-canvas'):
            print(('✓' if have(p) else '✗'), p)
    elif a.cmd == 'make':
        a.out = os.path.abspath(a.out)
        make(a)
    elif a.cmd == 'lipsync':
        j = json.dumps(rhubarb(a.audio), ensure_ascii=False, indent=1)
        open(a.out, 'w').write(j) if a.out else print(j)
    elif a.cmd == 'alpha':
        run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '30', '-i', a.work + '/raw/f%05d.png', '-c:v', 'prores_ks', '-profile:v', '4', '-pix_fmt', 'yuva444p10le', a.out])
    else:
        sys.path.insert(0, HERE)
        import extras
        extras.dispatch(a, sys.modules[__name__])


if __name__ == '__main__':
    main()
