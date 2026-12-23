#!/usr/bin/env python3
"""Contact sheet: python3 sheet.py FRAMES_DIR out.jpg [step=24] [cols=10]  — look at it before delivering."""
import sys, glob
from PIL import Image
fs = sorted(glob.glob(sys.argv[1] + '/*.jpg'))[::int(sys.argv[3]) if len(sys.argv) > 3 else 24]
cols = int(sys.argv[4]) if len(sys.argv) > 4 else 10; w, h = 162, 288
ims = [Image.open(f).resize((w, h)) for f in fs]; rows = (len(ims)+cols-1)//cols
s = Image.new('RGB', (cols*w, rows*h)); [s.paste(im, ((i % cols)*w, (i//cols)*h)) for i, im in enumerate(ims)]
s.save(sys.argv[2], quality=82); print(len(ims), 'frames →', sys.argv[2])
