"""moves / mocap / import-anim / manim / mc — commands behind studio.py"""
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


def with_moves(S, kitdir, face=False):
    """own moves present → a mirror of the kit (links) with the merged body.json; the kit itself stays untouched"""
    if not glob.glob(MOVES + '/*.json') and not face:
        return kitdir
    d = S.HOME + '/adriana-moves'
    shutil.rmtree(d, ignore_errors=True)
    os.makedirs(d + '/assets')
    for f in os.listdir(kitdir):
        if f not in ('assets', '.git', '__pycache__'):
            (shutil.copy if f.endswith('.py') else os.symlink)(f'{kitdir}/{f}', f'{d}/{f}')
    for f in os.listdir(kitdir + '/assets'):
        if f != 'body.json':
            os.symlink(f'{kitdir}/assets/{f}', f'{d}/assets/{f}')
    shutil.copy(merged_body(S, kitdir)[0], d + '/assets/body.json')
    os.remove(d + '/engine')
    shutil.copytree(kitdir + '/engine', d + '/engine')
    h = d + '/engine/render.html'
    s = open(h, encoding='utf-8').read()
    if face and 'lookAt:camera.position,' not in s:
        sys.exit('[studio] движок Адрианы изменился: некуда подключить --arkit')
    open(h, 'w', encoding='utf-8').write(s.replace('lookAt:camera.position,', 'lookAt:camera.position,arkit:F.ak,', 1))
    return d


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
