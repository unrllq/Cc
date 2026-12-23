"""moves / mocap / import-anim / manim / mc / gocrazy — commands behind studio.py"""
import glob, json, os, shutil, subprocess, sys
HERE = os.path.dirname(os.path.realpath(__file__))
MOVES = os.path.expanduser(os.environ.get('STUDIO_MOVES', os.path.join(HERE, 'moves')))


def merged_body(S, kitdir):
    """kit's body.json + own moves from moves/*.json → a temp pack, the kit itself stays untouched"""
    b = json.load(open(kitdir + '/assets/body.json'))
    for f in sorted(glob.glob(MOVES + '/*.json')):
        b['clips'][os.path.basename(f)[:-5]] = json.load(open(f))
    p = S.HOME + '/body.json'
    json.dump(b, open(p, 'w'), separators=(',', ':'))
    return p, b


def rig(S):
    S.setup(['js'])
    d = S.kit('adriana')
    sk = S.HOME + '/skeleton.json'
    if not os.path.exists(sk):
        S.run(['node', HERE + '/engine/skeleton.mjs', d + '/assets/adriana.glb', sk])
    import retarget
    return retarget, retarget.Rig(sk, json.load(open(d + '/assets/body.json')))


def save(S, name, clip):
    if not name.replace('_', '').isalnum() or not name.isascii():
        sys.exit('имя движения: латиница, цифры, _')
    os.makedirs(MOVES, exist_ok=True)
    p = f'{MOVES}/{name}.json'
    json.dump(clip, open(p, 'w'), separators=(',', ':'))
    S.log(f'движение «{name}»: {clip["n"]} кадров, {clip["dur"]:.1f} с → {p}. В сценарии: [{name}]')


def dispatch(a, S):
    if a.cmd == 'moves':
        S.setup(['js'])
        d = S.kit('adriana')
        p, _ = merged_body(S, d)
        S.run(['node', HERE + '/engine/moves.mjs', d + '/assets/adriana.glb', p, os.path.abspath(a.out)] + ([a.only] if a.only else []))
    elif a.cmd == 'import-anim':
        S.setup(['blender'])
        R, r = rig(S)
        j = S.HOME + '/anim.json'
        S.run([S.BPY, HERE + '/blender/anim2json.py', os.path.abspath(a.file), j], quiet=['[blender]'])
        save(S, a.name, R.from_skeleton(r, json.load(open(j))))
    elif a.cmd == 'mocap':
        S.setup(['mocap'])
        R, r = rig(S)
        j = S.HOME + '/track.json'
        S.run([S.MOCAP, HERE + '/mocap/track.py', os.path.abspath(a.video), S.HOME + '/dl/pose.task', j, str(a.start), str(a.dur)], quiet=['[mocap]'])
        save(S, a.name, R.from_landmarks(r, json.load(open(j))))
    elif a.cmd == 'manim':
        S.setup(['manim'])
        S.run([S.MANIM] + a.args, env={'PYTHONPATH': HERE + '/manim'})
    elif a.cmd == 'mc':
        S.setup(['motion-canvas'])
        S.run(['node', HERE + '/motion-canvas/render.mjs', S.HOME + '/mc'] + a.args)
    elif a.cmd == 'gocrazy':
        gocrazy(a, S)


def gocrazy(a, S):
    """GoCrazy with the extra modules: a working copy in ~/studio/gocrazy, the installed skill is not modified"""
    S.setup(['js'])
    src = os.path.expanduser('~/gocrazy-src/skills/gocrazy')               # the branch is newer than the packaged skill
    if not os.path.exists(src + '/render.cjs'):
        S.run(['git', 'clone', '-q', '--depth', '1', '-b', 'gocrazy', 'https://github.com/unrllq/cc', os.path.expanduser('~/gocrazy-src')])
    dst = S.HOME + '/gocrazy'
    shutil.copytree(src, dst, dirs_exist_ok=True, ignore=shutil.ignore_patterns('*.mp4', '__pycache__'))
    for f in glob.glob(src + '/assets/host/*.mp4'):
        t = dst + '/assets/host/' + os.path.basename(f)
        if not os.path.exists(t):
            os.symlink(f, t)
    v = dst + '/runtime/vendor'
    os.makedirs(v, exist_ok=True)
    for f in ('gsap', 'SplitText', 'MorphSVGPlugin', 'DrawSVGPlugin', 'ScrambleTextPlugin', 'CustomEase', 'Flip'):
        shutil.copy(f'{S.NM}/gsap/dist/{f}.min.js', v)
    shutil.copy(S.NM + '/lottie-web/build/player/lottie.min.js', v)
    shutil.copy(S.NM + '/@rive-app/canvas/rive.js', v)
    shutil.copy(S.NM + '/@rive-app/canvas/rive.wasm', v)
    shutil.copy(HERE + '/gocrazy/modules_gsap.js', dst + '/runtime/modules_gsap.js')
    h = dst + '/runtime/index.html'
    s = open(h, encoding='utf-8').read()
    if 'modules_gsap.js' not in s:
        tags = ''.join(f'<script src="vendor/{f}"></script>\n' for f in sorted(os.listdir(v)) if f.endswith('.js') and f != 'gsap.min.js')
        tags = '<script src="vendor/gsap.min.js"></script>\n' + tags + '<script src="modules_gsap.js"></script>\n'
        i = s.index('props3d.js')
        i = s.index('</script>', i) + len('</script>')
        s = s[:i] + '\n' + tags + s[i:]
        open(h, 'w', encoding='utf-8').write(s)
    r = dst + '/render.cjs'
    s = open(r, encoding='utf-8').read()
    if '/* studio */' not in s:                                       # lottie / rive `src` = a file in JOB
        s = s.replace("const uses3d", "for (const it of tl.items) if (/^(lottie|rive)$/.test(it.type) && it.src) it.url = '/__fs' + path.resolve(job, it.src); /* studio */\nconst uses3d", 1)
        open(r, 'w', encoding='utf-8').write(s)
    S.run([sys.executable, dst + '/gocrazy.py'] + a.args)
