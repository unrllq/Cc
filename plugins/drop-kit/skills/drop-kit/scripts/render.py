#!/usr/bin/env python3
"""Render a DROP KIT film page to JPEG frames with headless Chromium (WebGL via SwiftShader).

Launch film (window.renderAt):   python3 render.py film.html OUT [--range A:B] [--frames 10,40,90] [--tco N]
Review edit (window.render):     python3 render.py review.html OUT --clips DIR/c1 DIR/c2 [--range A:B]
  --clips sets CFG.total and CFG.joins from the folder frame counts and feeds each clip frame as background.
Skips frames that already exist (delete them to re-render a part). Long jobs: run in chunks of ~300 frames
(--range) so each call finishes inside the tool timeout. ~0.6 s/frame on 1 CPU.
"""
import sys, os, glob, time, json
from playwright.sync_api import sync_playwright
a = sys.argv[1:]; page, out = a[0], a[1]; os.makedirs(out, exist_ok=True)
def opt(k, d=None): return a[a.index(k)+1] if k in a else d
clips = []
if '--clips' in a:
    j = a.index('--clips') + 1
    while j < len(a) and not a[j].startswith('--'): clips.append(a[j]); j += 1
src = []
for c in clips: src += sorted(glob.glob(os.path.join(c, '*.jpg')))
counts = [len(glob.glob(os.path.join(c, '*.jpg'))) for c in clips]
with sync_playwright() as p:
    exe = next((x for x in (os.environ.get('CHROME', ''), '/opt/pw-browsers/chromium', '/usr/bin/chromium', '/usr/bin/google-chrome') if x and os.path.exists(x)), None)   # installed browser, nothing is downloaded
    b = p.chromium.launch(executable_path=exe, args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--allow-file-access-from-files'])
    pg = b.new_page(viewport={'width': 1080, 'height': 1920})
    pg.on('pageerror', lambda e: print('pageerror:', e))
    init = f"window.TCO={int(opt('--tco', 0))};"
    if clips: init += f"window.CFG=Object.assign(window.CFG||{{}},{{total:{sum(counts)},joins:{json.dumps([sum(counts[:k]) for k in range(1, len(counts))])}}});"
    pg.add_init_script(init)
    pg.goto('file://' + os.path.abspath(page))
    pg.wait_for_function('window.READY===true||window.ERR', timeout=180000)
    err = pg.evaluate('window.ERR||null')
    if err: sys.exit('page error: ' + err)
    total = pg.evaluate('window.TOTAL')
    if '--frames' in a: fl = [int(x) for x in opt('--frames').split(',')]
    else:
        r = opt('--range', f'0:{total}').split(':'); fl = range(int(r[0]), min(int(r[1]), total))
    t0 = time.time(); n = 0
    for f in fl:
        path = os.path.join(out, f'{f:05d}.jpg')
        if os.path.exists(path) and '--frames' not in a: continue
        if clips: pg.evaluate(f"render({f},'file://{os.path.abspath(src[min(f, len(src)-1)])}')")
        else: pg.evaluate(f'renderAt({f})')
        pg.screenshot(path=path, type='jpeg', quality=92); n += 1
        if n % 48 == 1: print(f'frame {f}  {time.time()-t0:.0f}s', flush=True)
    b.close()
print(f'done: {n} frames, total timeline {total}')
