"""Captioned storyboard sheet from stills.
python3 scripts/storyboard.py out/OneShot "Title" "cap 1" "cap 2" ...  -> out/storyboard.jpg
Captions map to the stills in frame order; missing captions are left blank."""
import glob, sys
from PIL import Image, ImageDraw, ImageFont
d_in, title, caps = sys.argv[1], sys.argv[2], sys.argv[3:]
files = sorted(glob.glob(d_in + "/*.jpg"))
first = Image.open(files[0]); ar = first.height / first.width
tw = 300; th = int(tw * ar); cols = min(7, len(files)); rows = -(-len(files) // cols); pad, capH = 14, 54
W = cols * tw + (cols + 1) * pad; H = 90 + rows * (th + capH) + (rows + 1) * pad
def font(w, s):
    for p in (f"/usr/share/fonts/opentype/inter/Inter-{w}.otf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"):
        try: return ImageFont.truetype(p, s)
        except OSError: pass
    return ImageFont.load_default()
sheet = Image.new("RGB", (W, H), (12, 12, 14)); d = ImageDraw.Draw(sheet)
d.text((pad, 24), title, font=font("Bold", 34), fill="white")
for i, f in enumerate(files):
    x = pad + (i % cols) * (tw + pad); y = 90 + pad + (i // cols) * (th + capH + pad)
    sheet.paste(Image.open(f).convert("RGB").resize((tw, th)), (x, y))
    d.text((x, y + th + 10), f"{i+1:02d}  " + (caps[i] if i < len(caps) else ""), font=font("Medium", 17), fill=(220, 220, 220))
sheet.save("out/storyboard.jpg", quality=90); print("out/storyboard.jpg")
