#!/usr/bin/env python3
"""Fill a DROP KIT template: fonts, core JS, mesh, media → one self-contained HTML.

  python3 build.py TEMPLATE OUT [--mesh preview.json] [--cfg cfg.json] [KEY=path ...]

Placeholders handled automatically:
  __F_ANTON__ __F_MONO__ __F_SERIF__  ← assets/fonts (base64)
  __CORE__                            ← assets/film_core.js (raw text)
  __MESH__                            ← --mesh JSON (raw text)
Any other __KEY__ is filled by KEY=path: .json/.js/.txt inserted as text, everything else base64.
--cfg cfg.json  → injected as `window.CFG = {...}` before the template's own CFG defaults (yours win).
Fails loudly if a placeholder is left over.
"""
import sys, os, re, base64, json
HERE = os.path.dirname(os.path.abspath(__file__)); ASSETS = os.path.join(HERE, '..', 'assets')
def b64(p): return base64.b64encode(open(p, 'rb').read()).decode()
args = sys.argv[1:]
if len(args) < 2: sys.exit(__doc__)
tpl, out = args[0], args[1]
opts = {}; kv = {}
i = 2
while i < len(args):
    a = args[i]
    if a in ('--mesh', '--cfg'): opts[a] = args[i+1]; i += 2; continue
    if '=' in a: k, v = a.split('=', 1); kv[k.strip('_')] = v
    i += 1
s = open(tpl).read()
fonts = {'F_ANTON': 'Anton-Regular.ttf', 'F_MONO': 'AnonymousPro-Bold.ttf', 'F_SERIF': 'CrimsonText-SemiBoldItalic.ttf'}
for k, f in fonts.items():
    s = s.replace(f'__{k}__', b64(os.path.join(ASSETS, 'fonts', f)))
if '__CORE__' in s: s = s.replace('__CORE__', open(os.path.join(ASSETS, 'film_core.js')).read())
if '--mesh' in opts: s = s.replace('__MESH__', open(opts['--mesh']).read())
for k, p in kv.items():
    val = open(p).read() if os.path.splitext(p)[1].lower() in ('.json', '.js', '.txt') else b64(p)
    s = s.replace(f'__{k}__', val)
if '--cfg' in opts:
    cfg = json.load(open(opts['--cfg']))
    s = s.replace('<script>\n/* ============ CFG', '<script>window.CFG=' + json.dumps(cfg, ensure_ascii=False) + ';</script>\n<script>\n/* ============ CFG', 1)
left = sorted(set(re.findall(r'__[A-Z][A-Z0-9_]+__', s)))
if left: sys.exit('unfilled placeholders: ' + ', '.join(left))
open(out, 'w').write(s)
print(f'{out}  {os.path.getsize(out)/1e6:.2f} MB')
