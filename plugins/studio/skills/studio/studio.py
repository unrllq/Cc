#!/usr/bin/env python3
"""UNRL STUDIO — инструменты к Адриане, Лизи и роликам: мокап, импорт анимаций, липсинк, лицо, графики, схемы.
  studio.py setup [js blender rhubarb manim mocap motion-canvas | all]
  studio.py make adriana|lizie script.txt -o out.mp4 [--stills] [--lips rhubarb] [--arkit face.csv]
  studio.py doctor · mocap · import-anim · moves · lipsync · manim · mc
"""
import argparse, glob, importlib.util, json, os, shutil, subprocess, sys, time, zipfile

HERE = os.path.dirname(os.path.realpath(__file__))
HOME = os.path.expanduser(os.environ.get('STUDIO_HOME', '~/studio'))
NM = os.path.join(HOME, 'js', 'node_modules')
BPY = os.path.join(HOME, 'venv', 'bin', 'python')
MANIM = os.path.join(HOME, 'manimenv', 'bin', 'manim')
MOCAP = os.path.join(HOME, 'mocapenv', 'bin', 'python')
RHUB_V = '1.14.0'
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
    return {'blender': bool(glob.glob(HOME + '/venv/lib/python*/site-packages/bpy')), 'rhubarb': os.path.exists(RHUB),
            'js': os.path.isdir(NM + '/gsap') and os.path.isdir(NM + '/@gltf-transform/core'), 'manim': os.path.exists(MANIM),
            'mocap': os.path.exists(MOCAP) and os.path.exists(HOME + '/dl/pose.task'), 'motion-canvas': os.path.isdir(HOME + '/mc/node_modules/@motion-canvas/core')}[p]


def setup(what):
    allp = ['js', 'blender', 'rhubarb', 'manim', 'mocap', 'motion-canvas']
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


# ───────── girls ─────────
def make(a):
    """the kit's own HQ render; on top of it: own moves, Rhubarb lips, a captured face"""
    d = kit(a.who)
    if a.who == 'adriana':
        sys.path.insert(0, HERE)
        import extras
        d = extras.with_moves(sys.modules[__name__], d, bool(a.arkit))
    sys.path.insert(0, d)
    spec = importlib.util.spec_from_file_location(a.who, f'{d}/{a.who}.py')
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    if a.lips == 'rhubarb' or a.arkit:
        patch_plan(m, a)
    m.make(argparse.Namespace(script=a.script, out=a.out, work=a.work, stills=a.stills, shotcheck=a.shotcheck, draft=a.draft, workers=None, set=a.set))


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
    x = s.add_parser('setup'); x.add_argument('what', nargs='*', default=['js'])
    s.add_parser('doctor')
    x = s.add_parser('make'); x.add_argument('who', choices=KITS); x.add_argument('script'); x.add_argument('-o', '--out', required=True); x.add_argument('--work')
    x.add_argument('--stills', action='store_true'); x.add_argument('--shotcheck', action='store_true'); x.add_argument('--draft', action='store_true')
    x.add_argument('--set', action='append'); x.add_argument('--lips', choices=['kit', 'rhubarb'], default='kit'); x.add_argument('--arkit', help='csv/json лица: Audio2Face, Live Link Face, MetaHuman')
    x = s.add_parser('lipsync', help='звук → json форм рта'); x.add_argument('audio'); x.add_argument('-o', '--out')
    x = s.add_parser('moves', help='библиотека движений → один GLB для Godot/Blender'); x.add_argument('-o', '--out', required=True); x.add_argument('--only')
    x = s.add_parser('mocap', help='видео с человеком → движение Адрианы'); x.add_argument('video'); x.add_argument('--name', required=True); x.add_argument('--start', type=float, default=0); x.add_argument('--dur', type=float, default=10)
    x = s.add_parser('import-anim', help='FBX/BVH (Mixamo, Rokoko, DeepMotion, Move AI, Cascadeur) → движение Адрианы'); x.add_argument('file'); x.add_argument('--name', required=True)
    x = s.add_parser('manim'); x.add_argument('args', nargs=argparse.REMAINDER)
    x = s.add_parser('mc'); x.add_argument('args', nargs=argparse.REMAINDER)
    if len(sys.argv) > 1 and sys.argv[1] in ('manim', 'mc'):      # everything after goes to the tool untouched
        a = argparse.Namespace(cmd=sys.argv[1], args=sys.argv[2:])
    else:
        a = ap.parse_args()
    if a.cmd == 'setup':
        setup(a.what)
    elif a.cmd == 'doctor':
        for p in ('js', 'blender', 'rhubarb', 'manim', 'mocap', 'motion-canvas'):
            print(('✓' if have(p) else '✗'), p)
    elif a.cmd == 'make':
        a.out = os.path.abspath(a.out)
        make(a)
    elif a.cmd == 'lipsync':
        j = json.dumps(rhubarb(a.audio), ensure_ascii=False, indent=1)
        open(a.out, 'w').write(j) if a.out else print(j)
    else:
        sys.path.insert(0, HERE)
        import extras
        extras.dispatch(a, sys.modules[__name__])


if __name__ == '__main__':
    main()
