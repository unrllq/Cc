#!/usr/bin/env python3
"""Compress media for the landing (keeps the single HTML ≈ 8 MB).

  python3 pack_media.py OUTDIR --review review.mp4 --loops a.mp4:4:5 b.mov:2:5 c.mp4:9:3 --people p1.png p2.png ...
→ OUTDIR/review.mp4 (540×960, crf 31), poster.jpg, loop1..3.mp4 (432×768 muted, start:dur), ppl.json
ppl.json = {"av":[13 base64 120px face crops], "card":[6 base64 420×525 feed cards]}.
Face crops: auto-centred square from the upper third of each photo — CHECK ppl_sheet.jpg and fix crops by hand
(--crops crops.json: {"av":[[img_idx,cx,cy,size],…],"card":[[img_idx,x,y,w],…]}) when a face is cut.
"""
import sys, os, subprocess, base64, io, json
from PIL import Image
a = sys.argv[1:]; out = a[0]; os.makedirs(out, exist_ok=True)
def group(k):
    if k not in a: return []
    j = a.index(k)+1; r = []
    while j < len(a) and not a[j].startswith('--'): r.append(a[j]); j += 1
    return r
ff = lambda *x: subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', *x], check=True)
rv = group('--review')
if rv:
    ff('-i', rv[0], '-vf', 'scale=540:960', '-c:v', 'libx264', '-preset', 'slow', '-crf', '31', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '64k', '-ac', '1', '-movflags', '+faststart', f'{out}/review.mp4')
    ff('-ss', '6', '-i', rv[0], '-frames:v', '1', '-vf', 'scale=540:960', '-q:v', '6', f'{out}/poster.jpg')
for i, spec in enumerate(group('--loops'), 1):
    p, ss, t = (spec.split(':') + ['0', '5'])[:3]
    ff('-ss', ss, '-t', t, '-i', p, '-an', '-vf', 'scale=432:768:force_original_aspect_ratio=increase,crop=432:768', '-c:v', 'libx264', '-preset', 'slow', '-crf', '30', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', f'{out}/loop{i}.mp4')
ppl = group('--people')
if ppl:
    ims = [Image.open(p).convert('RGB') for p in ppl]
    crops = json.load(open(group('--crops')[0])) if group('--crops') else None
    def b64(im, q): buf = io.BytesIO(); im.save(buf, 'JPEG', quality=q, optimize=True); return base64.b64encode(buf.getvalue()).decode()
    av, card = [], []
    avs = crops['av'] if crops else [[i % len(ims), None, None, None] for i in range(13)]
    for n, cx, cy, s in avs:
        im = ims[n]; W, H = im.size; s = s or int(min(W, H)*.38); cx = cx or W//2; cy = cy or int(H*.3)
        av.append(b64(im.crop((cx-s//2, cy-s//2, cx+s//2, cy+s//2)).resize((120, 120), Image.LANCZOS), 82))
    cds = crops['card'] if crops else [[i % len(ims), 0, None, None] for i in range(6)]
    for n, x, y, w in cds:
        im = ims[n]; W, H = im.size; w = w or W; h = min(int(w*1.25), H); w = int(h/1.25); y = y if y is not None else max(0, (H-h)//4)
        card.append(b64(im.crop((x, y, x+w, y+h)).resize((420, 525), Image.LANCZOS), 74))
    json.dump({'av': av, 'card': card}, open(f'{out}/ppl.json', 'w'))
    sheet = Image.new('RGB', (120*13, 120+325))
    for i, s in enumerate(av): sheet.paste(Image.open(io.BytesIO(base64.b64decode(s))), (i*120, 0))
    for i, s in enumerate(card): sheet.paste(Image.open(io.BytesIO(base64.b64decode(s))).resize((260, 325)), (i*260, 120))
    sheet.save(f'{out}/ppl_sheet.jpg')
print('packed →', out)
