import sys, os, numpy as np
from PIL import Image, ImageFilter
A='/root/adriana/growth_green_work/frames'; G='/root/gfx'; O='/root/gfx/out'
os.makedirs(O,exist_ok=True)
def comp(i):
    n=f'{i:05d}'; ap=f'{A}/f{n}.jpg'
    bg=np.asarray(Image.open(f'{G}/bg/{n}.jpg').convert('RGB'),np.float32)
    fg=np.asarray(Image.open(f'{G}/fg/{n}.png').convert('RGBA'),np.float32)
    if os.path.exists(ap):
        ad=np.asarray(Image.open(ap).convert('RGB'),np.float32)
        r,g,b=ad[...,0],ad[...,1],ad[...,2]; mx=np.maximum(r,b); d=g-mx
        a=np.clip(1-(d-12)/40,0,1)
        a=np.asarray(Image.fromarray((a*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2)),np.float32)/255
        ad[...,1]=np.where(d>0,mx+np.minimum(d,0)*0,g)  # despill
        ad[...,1]=np.minimum(ad[...,1],np.where(d>0,mx,255))
        base=bg*(1-a[...,None])+ad*a[...,None]
    else: base=bg
    fa=fg[...,3:4]/255
    out=base*(1-fa)+fg[...,:3]*fa
    Image.fromarray(np.clip(out,0,255).astype(np.uint8)).save(f'{O}/{n}.jpg',quality=92)
if __name__=='__main__':
    if len(sys.argv)>1 and ',' in sys.argv[1]: L=[int(x) for x in sys.argv[1].split(',')]
    else:
        w,nw=int(sys.argv[1]),int(sys.argv[2]); L=[i for i in range(int(sys.argv[3])) if i%nw==w]
    for i in L: comp(i)
    print('ok')
