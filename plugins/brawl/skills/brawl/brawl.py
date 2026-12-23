#!/usr/bin/env python3
"""
BRAWL — кидаешь 3D-персонажа (GLB/GLTF/FBX/ZIP со скелетом) → он дерётся мувами из anims/ → один HTML-файл с игрой.

  python3 brawl.py setup
  python3 brawl.py build hero.glb -o hero-fight.html [--name "ИМЯ"] [--opp enemy.glb --opp-name "ВРАГ"]
                         [--theme neon|blood|ice|gold] [--title "..."] [--floor-text "..."] [--tint ff4040]
  python3 brawl.py shots hero-fight.html -o sheet.jpg     # контакт-лист кадров из демо-боя (проверка)
  python3 brawl.py map hero.glb                           # только показать, как распознался скелет
"""
import argparse, base64, io, json, os, re, shutil, struct, subprocess, sys, tempfile, time, zipfile

KIT = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.expanduser('~/.cache/brawl')
THREE_DIR = os.path.join(CACHE, 'three')
THREE_CDN = 'https://cdn.jsdelivr.net/npm/three@0.160.0'
PORT = 8833


def log(*a):
    print('[brawl]', *a, flush=True)


def node_env():
    env = dict(os.environ)
    try:
        env['NODE_PATH'] = subprocess.run(['npm', 'root', '-g'], capture_output=True, text=True).stdout.strip()
    except Exception:
        pass
    return env


def setup():
    os.makedirs(CACHE, exist_ok=True)
    lz = os.path.expanduser('~/.cache/lizie/three')
    if not os.path.exists(os.path.join(THREE_DIR, 'build', 'three.module.js')):
        if os.path.exists(os.path.join(lz, 'build', 'three.module.js')) and not os.path.exists(THREE_DIR):
            os.symlink(lz, THREE_DIR)
        else:
            log('скачиваю three.js r160…')
            shutil.rmtree(THREE_DIR, ignore_errors=True)
            subprocess.run(['git', 'clone', '-q', '--depth', '1', '--branch', 'r160', '--filter=blob:none', '--sparse',
                            'https://github.com/mrdoob/three.js', THREE_DIR], check=True)
    real = os.path.realpath(THREE_DIR)
    subprocess.run(['git', '-C', real, 'sparse-checkout', 'add', 'build', 'examples/jsm/loaders', 'examples/jsm/utils',
                    'examples/jsm/libs', 'examples/jsm/curves'], check=True, capture_output=True)
    for name, src in (('kit', KIT), ('anims', os.path.join(KIT, 'anims'))):
        dst = os.path.join(CACHE, name)
        if os.path.islink(dst) and os.path.realpath(dst) == os.path.realpath(src):
            continue
        if os.path.islink(dst) or os.path.exists(dst):
            os.remove(dst) if os.path.islink(dst) else shutil.rmtree(dst)
        os.symlink(src, dst)
    if not (shutil.which('google-chrome') or shutil.which('chromium')):
        sys.exit('нет Chrome/Chromium')
    log('setup ok')


def serve():
    import urllib.request
    try:
        urllib.request.urlopen(f'http://127.0.0.1:{PORT}/kit/engine/bake.html', timeout=1)
        return f'http://127.0.0.1:{PORT}'
    except Exception:
        pass
    subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '--bind', '127.0.0.1'], cwd=CACHE,
                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1.2)
    return f'http://127.0.0.1:{PORT}'


# ───────────── model preparation ─────────────
def compress_images_glb(src, dst, maxsz=2048):
    from PIL import Image
    b = open(src, 'rb').read()
    jl = struct.unpack('<I', b[12:16])[0]
    j = json.loads(b[20:20 + jl])
    o = 20 + jl
    bl = struct.unpack('<I', b[o:o + 4])[0]
    binc = b[o + 8:o + 8 + bl]
    return _write_glb(j, lambda bv: binc[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']], None, dst, maxsz)


def _img_bytes(data, maxsz):
    from PIL import Image
    try:
        img = Image.open(io.BytesIO(data))
        img.load()
    except Exception:
        return data, None
    alpha = img.mode in ('RGBA', 'LA', 'P') and img.convert('RGBA').getchannel('A').getextrema()[0] < 250
    w, h = img.size
    s = min(1, maxsz / max(w, h))
    if s < 1:
        img = img.resize((max(1, int(w * s)), max(1, int(h * s))), Image.LANCZOS)
    out = io.BytesIO()
    if alpha:
        img.convert('RGBA').save(out, 'PNG', optimize=True)
        mt = 'image/png'
    else:
        img.convert('RGB').save(out, 'JPEG', quality=86)
        mt = 'image/jpeg'
    d = out.getvalue()
    return (d, mt) if len(d) < len(data) else (data, None)


def _write_glb(j, get_bv_bytes, base_dir, dst, maxsz):
    """rebuild GLB: all bufferViews from get_bv_bytes, external image uris embedded & compressed"""
    blob = bytearray()
    new_bv = []
    img_bv = {im['bufferView'] for im in j.get('images', []) if 'bufferView' in im}
    replaced = {}
    for i, bv in enumerate(j.get('bufferViews', [])):
        d = get_bv_bytes(bv)
        if i in img_bv:
            d2, mt = _img_bytes(d, maxsz)
            if mt:
                replaced[i] = mt
            d = d2
        while len(blob) % 4:
            blob.append(0)
        nb = {k: v for k, v in bv.items() if k not in ('buffer', 'byteOffset', 'byteLength')}
        nb.update({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(d)})
        new_bv.append(nb)
        blob.extend(d)
    for im in j.get('images', []):
        if 'bufferView' in im and im['bufferView'] in replaced:
            im['mimeType'] = replaced[im['bufferView']]
        if 'uri' in im:
            uri = im.pop('uri')
            if uri.startswith('data:'):
                d = base64.b64decode(uri.split(',', 1)[1])
            else:
                from urllib.parse import unquote
                d = open(os.path.join(base_dir, unquote(uri)), 'rb').read()
            d, mt = _img_bytes(d, maxsz)
            if not mt:
                mt = 'image/png' if d[:4] == b'\x89PNG' else 'image/jpeg'
            while len(blob) % 4:
                blob.append(0)
            new_bv.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(d)})
            blob.extend(d)
            im['bufferView'] = len(new_bv) - 1
            im['mimeType'] = mt
    j['bufferViews'] = new_bv
    while len(blob) % 4:
        blob.append(0)
    j['buffers'] = [{'byteLength': len(blob)}]
    js = json.dumps(j, separators=(',', ':')).encode()
    while len(js) % 4:
        js += b' '
    g = struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(blob)) + struct.pack('<I4s', len(js), b'JSON') + js + \
        struct.pack('<I4s', len(blob), b'BIN\x00') + bytes(blob)
    open(dst, 'wb').write(g)
    return dst


def gltf_to_glb(path, dst, maxsz=2048):
    j = json.load(open(path))
    base = os.path.dirname(path)
    bufs = []
    from urllib.parse import unquote
    for b in j.get('buffers', []):
        u = b.get('uri', '')
        bufs.append(base64.b64decode(u.split(',', 1)[1]) if u.startswith('data:') else open(os.path.join(base, unquote(u)), 'rb').read())
    return _write_glb(j, lambda bv: bufs[bv.get('buffer', 0)][bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']], base, dst, maxsz)


def prepare_model(src, workdir, tag):
    src = os.path.abspath(os.path.expanduser(src))
    if src.lower().endswith('.zip'):
        d = os.path.join(workdir, tag + '_zip')
        shutil.rmtree(d, ignore_errors=True)
        with zipfile.ZipFile(src) as z:
            for m in z.namelist():
                if m.startswith('/') or '..' in m.split('/'):
                    continue
                z.extract(m, d)
        cands = []
        for r, _, fs in os.walk(d):
            for f in fs:
                if f.lower().endswith(('.glb', '.gltf', '.fbx')) and '__MACOSX' not in r:
                    cands.append(os.path.join(r, f))
        if not cands:
            sys.exit('в zip нет .glb/.gltf/.fbx')
        cands.sort(key=lambda p: ({'.glb': 0, '.gltf': 1, '.fbx': 2}[os.path.splitext(p)[1].lower()], -os.path.getsize(p)))
        src = cands[0]
        log('из архива взят', os.path.relpath(src, d))
    ext = os.path.splitext(src)[1].lower()
    if ext == '.gltf':
        out = os.path.join(workdir, tag + '.glb')
        gltf_to_glb(src, out)
        return out, 'glb'
    if ext == '.glb':
        out = os.path.join(workdir, tag + '.glb')
        if os.path.getsize(src) > 8e6:
            compress_images_glb(src, out)
            log(f'текстуры сжаты: {os.path.getsize(src) / 1e6:.1f} → {os.path.getsize(out) / 1e6:.1f} МБ')
        else:
            shutil.copy(src, out)
        return out, 'glb'
    if ext == '.fbx':
        out = os.path.join(workdir, tag + '.fbx')
        shutil.copy(src, out)
        return out, 'fbx'
    sys.exit('нужен .glb / .gltf / .fbx / .zip')


def bake(model_path, out_json, map_only=False):
    base = serve()
    rel = '/' + os.path.relpath(model_path, CACHE)
    cmd = ['node', os.path.join(KIT, 'engine', 'bake.mjs'), base, rel, out_json] + (['map'] if map_only else [])
    r = subprocess.run(cmd, env=node_env(), capture_output=True, text=True)
    outp = r.stdout + r.stderr
    mp = re.search(r'\[brawl\] MAP (.*)', outp)
    if mp:
        info = json.loads(mp.group(1))
        log('скелет распознан:', ', '.join(f'{k}→{v}' for k, v in info['mapping'].items()))
        if info['unmapped']:
            log('не найдены (останутся в покое):', ', '.join(info['unmapped']))
    if r.returncode != 0 or 'ERROR' in outp:
        sys.exit('ошибка ретаргета:\n' + outp[-2000:])
    return out_json


def build(a):
    setup()
    workdir = tempfile.mkdtemp(prefix='brawl_', dir=os.path.join(CACHE))
    m1, e1 = prepare_model(a.model, workdir, 'p1')
    log('ретаргет мувов на', os.path.basename(a.model))
    pk1 = bake(m1, os.path.join(workdir, 'p1.pack.json'))
    opp = 'null'
    if a.opp:
        m2, e2 = prepare_model(a.opp, workdir, 'p2')
        log('ретаргет мувов на соперника', os.path.basename(a.opp))
        pk2 = bake(m2, os.path.join(workdir, 'p2.pack.json'))
        opp = json.dumps({'name': a.opp_name or 'ENEMY', 'ext': e2, 'b64': base64.b64encode(open(m2, 'rb').read()).decode(),
                          'pack': json.load(open(pk2))}, separators=(',', ':'))
    name = a.name or re.sub(r'[_\-]+', ' ', os.path.splitext(os.path.basename(a.model))[0]).upper()[:18]
    title = a.title or name
    cfg = {'theme': a.theme, 'floorText': (a.floor_text or name)[:12], 'oppName': a.opp_name or 'CPU', 'roundTime': a.round_time,
           'tint': int(a.tint.lstrip('#'), 16) if a.tint else 0x3d7bff, 'dmgMul': a.dmg}
    html = open(os.path.join(KIT, 'engine', 'game.html'), encoding='utf-8').read()
    words = title.split()
    th = (' '.join(words[:-1]) + ' <span>' + words[-1] + '</span>') if len(words) > 1 else '<span>' + title + '</span>'
    rep = {'__THREE__': a.three or THREE_CDN, '__TITLE_HTML__': th, '__TITLE__': title, '__SUBTITLE__': a.subtitle or 'FIGHT MODE',
           '__NAME__': name.replace('"', ''), '__EXT__': e1, '__CFG__': json.dumps(cfg), '__OPP__': opp,
           '__PACK__': open(pk1).read(), '__MODEL__': base64.b64encode(open(m1, 'rb').read()).decode()}
    for k in ['__THREE__', '__TITLE_HTML__', '__TITLE__', '__SUBTITLE__', '__NAME__', '__EXT__', '__CFG__', '__OPP__', '__PACK__', '__MODEL__']:
        html = html.replace(k, rep[k])
    out = os.path.abspath(a.out or os.path.splitext(os.path.basename(a.model))[0] + '-fight.html')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, 'w', encoding='utf-8').write(html)
    log(f'готово: {out} ({os.path.getsize(out) / 1e6:.1f} МБ)')
    print(out)
    return out


def shots(a):
    """render a contact sheet of a CPU-vs-CPU demo using local three (for verification)"""
    setup()
    base = serve()
    src = os.path.abspath(a.html)
    html = open(src, encoding='utf-8').read().replace(THREE_CDN, '/three')
    job = os.path.join(CACHE, 'jobs', 'shots')
    os.makedirs(job, exist_ok=True)
    open(os.path.join(job, 'g.html'), 'w', encoding='utf-8').write(html)
    out = os.path.abspath(a.out or os.path.splitext(src)[0] + '_shots.jpg')
    r = subprocess.run(['node', os.path.join(KIT, 'engine', 'shots.mjs'), base + '/jobs/shots/g.html', out, str(a.n), a.size],
                       env=node_env(), capture_output=True, text=True)
    print(r.stdout[-3000:], r.stderr[-2000:])
    if r.returncode:
        sys.exit(1)
    from PIL import Image
    d = out[:-4] + '_frames'
    fs = sorted(os.listdir(d))
    ims = [Image.open(os.path.join(d, f)) for f in fs]
    w = 360
    h = int(ims[0].height * w / ims[0].width)
    cols = 4
    sheet = Image.new('RGB', (w * cols, h * ((len(ims) + cols - 1) // cols)))
    for k, im in enumerate(ims):
        sheet.paste(im.resize((w, h)), ((k % cols) * w, (k // cols) * h))
    sheet.save(out, quality=85)
    print(out)


def video(a):
    setup()
    base = serve()
    src = os.path.abspath(a.html)
    html = open(src, encoding='utf-8').read().replace(THREE_CDN, '/three')
    job = os.path.join(CACHE, 'jobs', 'video')
    shutil.rmtree(job, ignore_errors=True)
    os.makedirs(job)
    open(os.path.join(job, 'g.html'), 'w', encoding='utf-8').write(html)
    frames = os.path.join(job, 'frames')
    subprocess.run(['node', os.path.join(KIT, 'engine', 'video.mjs'), base + '/jobs/video/g.html', frames, str(a.seconds), a.size, 'demo'],
                   env=node_env(), check=True)
    out = os.path.abspath(a.out or os.path.splitext(src)[0] + '.mp4')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '30', '-i', os.path.join(frames, 'f%05d.jpg'),
                    '-vf', 'format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-movflags', '+faststart', out], check=True)
    log('видео:', out)
    print(out)


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest='cmd', required=True)
    sub.add_parser('setup')
    b = sub.add_parser('build')
    b.add_argument('model')
    b.add_argument('-o', '--out')
    b.add_argument('--name')
    b.add_argument('--opp')
    b.add_argument('--opp-name')
    b.add_argument('--theme', default='neon', choices=['neon', 'blood', 'ice', 'gold'])
    b.add_argument('--title')
    b.add_argument('--subtitle')
    b.add_argument('--floor-text')
    b.add_argument('--tint')
    b.add_argument('--round-time', type=int, default=60)
    b.add_argument('--dmg', type=float, default=1.0)
    b.add_argument('--three', help='base URL of three.js (default jsdelivr r160)')
    s = sub.add_parser('shots')
    s.add_argument('html')
    s.add_argument('-o', '--out')
    s.add_argument('-n', type=int, default=12)
    s.add_argument('--size', default='720x1280')
    v = sub.add_parser('video')
    v.add_argument('html')
    v.add_argument('-o', '--out')
    v.add_argument('--seconds', type=float, default=25)
    v.add_argument('--size', default='1080x1920')
    m = sub.add_parser('map')
    m.add_argument('model')
    a = ap.parse_args()
    if a.cmd == 'setup':
        setup()
    elif a.cmd == 'build':
        build(a)
    elif a.cmd == 'shots':
        shots(a)
    elif a.cmd == 'video':
        video(a)
    elif a.cmd == 'map':
        setup()
        w = tempfile.mkdtemp(prefix='brawl_', dir=CACHE)
        p, _ = prepare_model(a.model, w, 'p1')
        bake(p, os.path.join(w, 'x.json'), map_only=True)


if __name__ == '__main__':
    main()
